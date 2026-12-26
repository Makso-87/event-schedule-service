#!/usr/bin/env bash
set -euo pipefail
for name in SSH_HOST SSH_USERNAME SSH_PRIVATE_KEY SSH_KNOWN_HOSTS DEPLOY_PATH SERVICE IMAGE_REF; do
  if [ -z "$(printenv "$name")" ]; then
    echo "Missing deployment setting: $name" >&2
    exit 2
  fi
done
if [[ ! "$DEPLOY_PATH" =~ ^/[a-zA-Z0-9_./-]+$ || "$DEPLOY_PATH" == / ]]; then
  echo "DEPLOY_PATH must be an absolute path without spaces or shell characters" >&2
  exit 2
fi
if [[ ! "$SERVICE" =~ ^(calendar-service|calendar|calendar-admin)$ ||
      ! "$IMAGE_REF" =~ ^ghcr.io/[a-z0-9._/-]+@sha256:[a-f0-9]{64}$ ]]; then
  echo "Invalid service or image reference" >&2
  exit 2
fi
ssh_port=$(printenv SSH_PORT || true)
if [ -z "$ssh_port" ]; then ssh_port=22; fi
if [[ ! "$ssh_port" =~ ^[0-9]+$ ]]; then echo "Invalid SSH_PORT" >&2; exit 2; fi
if [[ ! "$SSH_USERNAME" =~ ^[a-zA-Z_][a-zA-Z0-9_-]*$ ||
      ! "$SSH_HOST" =~ ^[a-zA-Z0-9_.:-]+$ ]]; then
  echo "Invalid SSH user or host" >&2
  exit 2
fi

umask 077
ssh_dir=$(mktemp -d)
trap 'rm -rf -- "$ssh_dir"' EXIT
printf '%s\n' "$SSH_PRIVATE_KEY" > "$ssh_dir/key"
printf '%s\n' "$SSH_KNOWN_HOSTS" > "$ssh_dir/known_hosts"
script_dir=$(cd -- "$(dirname -- "$0")" && pwd)

ssh -p "$ssh_port" -i "$ssh_dir/key" \
  -o BatchMode=yes -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes \
  -o UserKnownHostsFile="$ssh_dir/known_hosts" \
  "$SSH_USERNAME@$SSH_HOST" \
  "bash -s -- '$DEPLOY_PATH' '$SERVICE' '$IMAGE_REF'" < "$script_dir/deploy.sh"
