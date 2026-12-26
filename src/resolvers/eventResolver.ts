import { Arg, Authorized, Mutation, Query, Resolver } from 'type-graphql';
import { db } from '../db';
import { Event } from '../entities/Event';
import {
    CreateEventInput,
    DeleteEventsInput,
    UpdateEventInput,
    EventFilterInput,
    EventSortInput,
    PaginationInput,
    EventSortField,
} from '../inputs/eventInputs';
import { EventCategory } from '../entities/EventCategory';
import { EventsResponse } from '../responses/EventResponse';

@Resolver()
export class EventResolver {
    @Query(() => [Event])
    async events() {
        return db.manager.find(Event, {
            relations: { category: { events: true } },
            order: { startDate: 'ASC', startTime: 'ASC' },
        });
    }

    @Query(() => EventsResponse)
    async searchEvents(
        @Arg('filter', { nullable: true }) filter?: EventFilterInput,
        @Arg('sort', { nullable: true }) sort?: EventSortInput,
        @Arg('pagination', { nullable: true }) pagination?: PaginationInput,
    ) {
        const { dateFrom, dateTo } = filter ?? {};
        [dateFrom, dateTo].forEach((date) => {
            if (date == null) return;
            const parsed = new Date(`${date}T00:00:00.000Z`);
            if (
                !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
                Number.isNaN(parsed.getTime()) ||
                parsed.toISOString().slice(0, 10) !== date
            ) {
                throw new Error('Дата фильтра должна быть корректной датой в формате YYYY-MM-DD');
            }
        });
        if (dateFrom && dateTo && dateFrom > dateTo) {
            throw new Error('Начальная дата не может быть позже конечной');
        }

        const query = db.getRepository(Event).createQueryBuilder('event');

        query.leftJoinAndSelect('event.category', 'category');

        if (dateFrom) {
            query.andWhere('event.startDate >= :dateFrom', { dateFrom });
        }
        if (dateTo) {
            query.andWhere('event.startDate < DATE_ADD(:dateTo, INTERVAL 1 DAY)', { dateTo });
        }

        if (filter?.search) {
            query.andWhere('(event.name LIKE :search OR event.place LIKE :search)', {
                search: `%${filter.search}%`,
            });
        }

        if (filter?.categoryIds?.length) {
            query.andWhere('event.categoryId IN (:...categoryIds)', { categoryIds: filter.categoryIds });
        } else if (filter?.categoryId) {
            query.andWhere('event.categoryId = :categoryId', { categoryId: filter.categoryId });
        }

        if (sort) {
            switch (sort.field) {
                case EventSortField.NAME:
                    query.orderBy('event.name', sort.direction);
                    break;
                case EventSortField.START_DATE:
                    query.orderBy('event.startDate', sort.direction);
                    query.addOrderBy('event.startTime', sort.direction);
                    break;
                case EventSortField.CATEGORY:
                    query.orderBy('category.name', sort.direction);
                    break;
                case EventSortField.PLACE:
                    query.orderBy('event.place', sort.direction);
                    break;
                case EventSortField.CREATED_AT:
                    query.orderBy('event.createdAt', sort.direction);
                    break;
                default:
                    query.orderBy('event.createdAt', sort.direction);
            }
        } else {
            query.orderBy('event.startDate', 'ASC');
            query.addOrderBy('event.startTime', 'ASC');
        }

        query.addOrderBy('event.id', 'ASC');

        const take = pagination?.take || 10;
        const skip = pagination?.skip || 0;

        query.skip(skip).take(take);

        const [events, total] = await query.getManyAndCount();

        return {
            events,
            total,
            totalPages: Math.ceil(total / take),
        };
    }

    @Authorized()
    @Mutation(() => Event)
    async createEvent(@Arg('input') input: CreateEventInput) {
        const { name, startDate, endDate, startTime, endTime, place, lent, url, categoryId } = input;
        const category = await db.manager.findOne(EventCategory, { where: { id: categoryId } });

        if (!category) {
            throw new Error(`Категория с таким ID ${categoryId} не найдена`);
        }

        const newEvent = db.manager.create(Event, {
            name,
            startDate,
            endDate,
            startTime,
            endTime,
            place,
            lent,
            url,
            categoryId,
            category,
        });

        await db.manager.save(Event, newEvent);

        return newEvent;
    }

    @Authorized()
    @Mutation(() => Event)
    async updateEvent(@Arg('input') input: UpdateEventInput) {
        const { id, categoryId, ...data } = input;
        const event = await db.manager.findOne(Event, { where: { id } });

        if (!event) {
            throw new Error(`Событие с таким ID ${id} не найдено`);
        }

        const category = await db.manager.findOne(EventCategory, { where: { id: categoryId } });

        if (!category) {
            throw new Error(`Категория с таким ID ${categoryId} не найдена`);
        }

        db.manager.merge(Event, event, { ...data, categoryId, category });

        await db.manager.save(Event, event);

        return event;
    }

    @Authorized()
    @Mutation(() => [String])
    async deleteEvents(@Arg('input') input: DeleteEventsInput) {
        const { ids } = input;
        await db.manager.softDelete(Event, ids);

        return ids;
    }
}
