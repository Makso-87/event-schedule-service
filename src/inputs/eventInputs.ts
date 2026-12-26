import { Field, InputType, Int, registerEnumType } from 'type-graphql';

export enum SortDirection {
    ASC = 'ASC',
    DESC = 'DESC',
}

registerEnumType(SortDirection, {
    name: 'SortDirection',
    description: 'Направление сортировки',
});

export enum EventSortField {
    NAME = 'name',
    CATEGORY = 'category',
    PLACE = 'place',
    START_DATE = 'startDate',
    CREATED_AT = 'createdAt',
}

registerEnumType(EventSortField, {
    name: 'EventSortField',
    description: 'Поле для сортировки событий',
});

@InputType()
export class EventFilterInput {
    @Field({ nullable: true })
    search?: string;

    @Field({ nullable: true })
    categoryId?: string;

    @Field(() => [String], { nullable: true })
    categoryIds?: string[];

    @Field({ nullable: true })
    dateFrom?: string;

    @Field({ nullable: true })
    dateTo?: string;
}

@InputType()
export class EventSortInput {
    @Field(() => EventSortField)
    field: EventSortField;

    @Field(() => SortDirection, { defaultValue: SortDirection.ASC })
    direction: SortDirection;
}

@InputType()
export class PaginationInput {
    @Field(() => Int, { defaultValue: 0 })
    skip: number;

    @Field(() => Int, { defaultValue: 10 })
    take: number;
}

@InputType()
export class CreateEventInput {
    @Field()
    name: string;

    @Field()
    startDate: Date;

    @Field({ nullable: true })
    endDate?: Date;

    @Field({ nullable: true })
    startTime?: string;

    @Field({ nullable: true })
    endTime?: string;

    @Field()
    place: string;

    @Field({ nullable: true })
    url?: string;

    @Field()
    categoryId: string;

    @Field({ nullable: true })
    lent?: string;
}

@InputType()
export class UpdateEventInput {
    @Field()
    id: string;

    @Field({ nullable: true })
    name?: string;

    @Field({ nullable: true })
    startDate?: Date;

    @Field({ nullable: true })
    endDate?: Date;

    @Field({ nullable: true })
    startTime?: string;

    @Field({ nullable: true })
    endTime?: string;

    @Field({ nullable: true })
    place?: string;

    @Field({ nullable: true })
    url?: string;

    @Field({ nullable: true })
    categoryId?: string;

    @Field({ nullable: true })
    lent?: string;
}

@InputType()
export class DeleteEventsInput {
    @Field(() => [String])
    ids: string[];
}
