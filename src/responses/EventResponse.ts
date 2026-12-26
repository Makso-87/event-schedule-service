import { Field, Int, ObjectType } from 'type-graphql';
import { Event } from '../entities/Event';

@ObjectType()
export class EventsResponse {
    @Field(() => [Event])
    events: Event[];

    @Field(() => Int)
    total: number;

    @Field(() => Int)
    totalPages: number;
}