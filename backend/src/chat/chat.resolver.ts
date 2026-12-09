import { UseGuards } from '@nestjs/common';
import { Args, Int, Mutation, Query, Resolver } from '@nestjs/graphql';

import { CurrentUser } from '../common/decorators/current-user.decorator';
import { GqlAuthGuard } from '../common/guards/gql-auth.guard';
import { ChatService } from './chat.service';
import { ChatMessageObject, ConversationObject, SendChatMessageInput, StartConversationInput } from './chat.types';

type Viewer = { id: string };

/** Buyer-seller chat about a listing. Signed-in users only. */
@Resolver()
@UseGuards(GqlAuthGuard)
export class ChatResolver {
  constructor(private readonly chat: ChatService) {}

  @Query(() => [ConversationObject])
  myConversations(@CurrentUser() user: Viewer): Promise<ConversationObject[]> {
    return this.chat.list(user.id);
  }

  @Query(() => ConversationObject)
  conversation(@CurrentUser() user: Viewer, @Args('id') id: string): Promise<ConversationObject> {
    return this.chat.conversationFor(id, user.id);
  }

  @Query(() => [ChatMessageObject])
  conversationMessages(
    @CurrentUser() user: Viewer,
    @Args('conversationId') conversationId: string,
    @Args('before', { nullable: true }) before?: string,
    @Args('limit', { type: () => Int, defaultValue: 50 }) limit?: number,
  ): Promise<ChatMessageObject[]> {
    return this.chat.messages(user.id, conversationId, before, limit);
  }

  @Query(() => Int)
  chatUnreadCount(@CurrentUser() user: Viewer): Promise<number> {
    return this.chat.unreadTotal(user.id);
  }

  @Mutation(() => ConversationObject)
  startConversation(@CurrentUser() user: Viewer, @Args('input') input: StartConversationInput): Promise<ConversationObject> {
    return this.chat.start(user.id, input.listingId, input.body);
  }

  @Mutation(() => ChatMessageObject)
  sendChatMessage(@CurrentUser() user: Viewer, @Args('input') input: SendChatMessageInput): Promise<ChatMessageObject> {
    return this.chat.send(user.id, input.conversationId, input.body);
  }

  @Mutation(() => Boolean)
  markConversationRead(@CurrentUser() user: Viewer, @Args('conversationId') conversationId: string): Promise<boolean> {
    return this.chat.markRead(user.id, conversationId);
  }
}
