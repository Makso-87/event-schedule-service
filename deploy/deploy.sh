#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -ne 3 ]; then
  echo "Usage: deploy.sh ABSOLUTE_DEPLOY_PATH SERVICE ghcr.io/owner/image@sha256:digest" >&2
  exit 2
fi
deploy_dir=$1
service=$2
image_ref=$3

case "$service" in
  calendar-service) image_key=CALENDAR_SERVICE_IMAGE ;;
  calendar) image_key=CALENDAR_CLIENT_IMAGE ;;
  calendar-admin) image_key=CALENDAR_ADMIN_IMAGE ;;
  *) echo "Unsupported service" >&2; exit 2 ;;
esac
if [[ ! "$image_ref" =~ ^ghcr.io/[a-z0-9._/-]+@sha256:[a-f0-9]{64}$ ]]; then
  echo "An immutable GHCR digest is required" >&2
  exit 2
fi
if [[ "$deploy_dir" != /* || "$deploy_dir" == / || ! -d "$deploy_dir" ]]; then
  echo "Deployment directory must already exist and be an absolute path" >&2
  exit 2
fi
cd -- "$deploy_dir"
umask 077
exec 9>.deploy.lock
flock -w 300 9
test -f docker-compose.yml
test -f .images.env
unset CALENDAR_SERVICE_IMAGE CALENDAR_CLIENT_IMAGE CALENDAR_ADMIN_IMAGE

compose_with() {
  local image_file=$1
  shift
  docker compose --project-name projects --env-file "$image_file" -f docker-compose.yml "$@"
}
reload_proxy() {
  local image_file=$1
  local running
  running=$(docker inspect --format '{{.State.Running}}' nginx-proxy 2>/dev/null || true)
  if [ "$running" != true ]; then
    echo "Nginx must be running before automatic deployments" >&2
    return 1
  fi
  compose_with "$image_file" exec -T nginx nginx -t || return 1
  compose_with "$image_file" exec -T nginx nginx -s reload || return 1
}

stamp=$(date -u +%Y%m%dT%H%M%S.%N)
mkdir -p .deployments
before="$deploy_dir/.deployments/$stamp-$service.before.env"
cp .images.env "$before"
previous_running=$(docker inspect --format '{{.Config.Image}}' "$service" 2>/dev/null || true)
previous_configured=$(awk -F= -v key="$image_key" '$1 == key { sub(/\r$/, "", $0); print substr($0, index($0, "=") + 1) }' .images.env)
if [ -n "$previous_running" ] && [ "$previous_running" != "$previous_configured" ]; then
  echo "Running image differs from .images.env for $service; reconcile versions before deploying" >&2
  exit 1
fi

candidate=$(mktemp "$deploy_dir/.images.env.next.XXXXXX")
trap 'rm -f -- "$candidate"' EXIT
awk -v key="$image_key" -v image="$image_ref" '
  { sub(/\r$/, "") }
  $0 ~ "^" key "=" { if (!written) { print key "=" image; written=1 }; next }
  { print }
  END { if (!written) print key "=" image }
' .images.env > "$candidate"

compose_with "$candidate" config --quiet
compose_with "$candidate" pull "$service"

if compose_with "$candidate" up -d --no-deps --no-build --pull never --wait --wait-timeout 120 "$service" &&
   reload_proxy "$candidate"; then
  mv "$candidate" .images.env
  cp "$before" .images.env.previous
  cp .images.env ".deployments/$stamp-$service.after.env"
  echo "DEPLOYED $service $image_ref"
else
  echo "Deployment failed for $service; persistent image references were not changed" >&2
  if [ -n "$previous_running" ]; then
    if compose_with "$before" up -d --no-deps --no-build --pull never --wait --wait-timeout 120 "$service" &&
       reload_proxy "$before"; then
      echo "ROLLED BACK $service to $previous_running" >&2
    else
      echo "ROLLBACK FAILED: inspect containers and restore using $before" >&2
    fi
  else
    echo "No previous running container exists; inspect the failed first deployment" >&2
  fi
  exit 1
fi
