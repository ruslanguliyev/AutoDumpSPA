import { Field, ID, InputType, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class ChatMessageObject {
  @Field(() => ID)
  id: string;

  @Field()
  conversationId: string;

  @Field()
  senderId: string;

  /** True when the viewer wrote it. */
  @Field()
  mine: boolean;

  @Field()
  body: string;

  @Field()
  createdAt: Date;

  /** The other side has opened the chat since this was sent. */
  @Field()
  read: boolean;
}

@ObjectType()
export class ConversationObject {
  @Field(() => ID)
  id: string;

  @Field()
  listingId: string;

  @Field()
  listingTitle: string;

  /** SALE or RENT; parts and services are SALE too. */
  @Field()
  listingPurpose: string;

  /** BUYER when the viewer started the chat, SELLER when it is about the viewer's listing. */
  @Field()
  role: string;

  /** The other side's display name (seller name for the buyer, full name for the seller). */
  @Field()
  otherName: string;

  @Field(() => ChatMessageObject, { nullable: true })
  lastMessage: ChatMessageObject | null;

  @Field()
  lastMessageAt: Date;

  @Field(() => Int)
  unreadCount: number;
}

@InputType()
export class StartConversationInput {
  @Field()
  listingId: string;

  /** The first message. */
  @Field()
  body: string;
}

@InputType()
export class SendChatMessageInput {
  @Field()
  conversationId: string;

  @Field()
  body: string;
}
