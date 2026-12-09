import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ChatMessage, Conversation, ListingStatus, Prisma } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { ChatGateway } from './chat.gateway';
import {
  chatRole,
  cleanChatBody,
  HISTORY_PAGE_MAX,
  MESSAGES_PER_MINUTE,
  NEW_CHATS_PER_HOUR,
} from './chat.rules';
import type { ChatMessageObject, ConversationObject } from './chat.types';

const CONVERSATION_INCLUDE = {
  listing: { select: { title: true, purpose: true, seller: { select: { name: true } } } },
  buyer: { select: { fullName: true } },
} satisfies Prisma.ConversationInclude;

type ConversationRow = Conversation & Prisma.ConversationGetPayload<{ include: typeof CONVERSATION_INCLUDE }>;

@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: ChatGateway,
  ) {}

  /** Opens the chat about a listing (or reuses the one this buyer already has) and sends the first message. */
  async start(userId: string, listingId: string, rawBody: string): Promise<ConversationObject> {
    const body = cleanChatBody(rawBody);
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      select: { id: true, status: true, seller: { select: { userId: true } } },
    });
    if (!listing || listing.status !== ListingStatus.ACTIVE) throw new NotFoundException('Listing not found');
    if (listing.seller.userId === userId) throw new ForbiddenException('You cannot message your own listing');

    let conversation = await this.prisma.conversation.findUnique({
      where: { listingId_buyerId: { listingId, buyerId: userId } },
    });
    if (!conversation) {
      const opened = await this.prisma.conversation.count({
        where: { buyerId: userId, createdAt: { gte: new Date(Date.now() - 3_600_000) } },
      });
      if (opened >= NEW_CHATS_PER_HOUR) throw new BadRequestException('Too many new chats, please try again later');
      conversation = await this.prisma.conversation.upsert({
        where: { listingId_buyerId: { listingId, buyerId: userId } },
        create: { listingId, buyerId: userId, sellerUserId: listing.seller.userId },
        update: {},
      });
    }
    await this.post(conversation, userId, body);
    return this.conversationFor(conversation.id, userId);
  }

  async send(userId: string, conversationId: string, rawBody: string): Promise<ChatMessageObject> {
    const body = cleanChatBody(rawBody);
    const conversation = await this.participantConversation(conversationId, userId);
    const message = await this.post(conversation, userId, body);
    return this.toMessage(message, userId, null);
  }

  /** The viewer's chats, newest activity first. */
  async list(userId: string, limit = 50): Promise<ConversationObject[]> {
    const rows = await this.prisma.conversation.findMany({
      where: { OR: [{ buyerId: userId }, { sellerUserId: userId }] },
      include: CONVERSATION_INCLUDE,
      orderBy: { lastMessageAt: 'desc' },
      take: Math.min(Math.max(limit, 1), 100),
    });
    return Promise.all(rows.map((row) => this.toConversation(row, userId)));
  }

  async conversationFor(conversationId: string, userId: string): Promise<ConversationObject> {
    const row = await this.prisma.conversation.findUnique({ where: { id: conversationId }, include: CONVERSATION_INCLUDE });
    if (!row || !chatRole(row, userId)) throw new NotFoundException('Conversation not found');
    return this.toConversation(row, userId);
  }

  /** History, oldest first. `before` is a message id: pass the oldest one you have to load earlier messages. */
  async messages(userId: string, conversationId: string, before?: string | null, limit = 50): Promise<ChatMessageObject[]> {
    const conversation = await this.participantConversation(conversationId, userId);
    let cursorDate: Date | undefined;
    if (before) {
      const anchor = await this.prisma.chatMessage.findFirst({ where: { id: before, conversationId } });
      if (!anchor) throw new NotFoundException('Message not found');
      cursorDate = anchor.createdAt;
    }
    const rows = await this.prisma.chatMessage.findMany({
      where: { conversationId, ...(cursorDate ? { createdAt: { lt: cursorDate } } : {}) },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: Math.min(Math.max(limit, 1), HISTORY_PAGE_MAX),
    });
    const otherReadAt = this.otherReadAt(conversation, userId);
    return rows.reverse().map((row) => this.toMessage(row, userId, otherReadAt));
  }

  /** Marks everything up to now as read by the viewer and tells the other side. */
  async markRead(userId: string, conversationId: string): Promise<boolean> {
    const conversation = await this.participantConversation(conversationId, userId);
    const role = chatRole(conversation, userId);
    const readAt = new Date();
    await this.prisma.conversation.update({
      where: { id: conversation.id },
      data: role === 'BUYER' ? { buyerReadAt: readAt } : { sellerReadAt: readAt },
    });
    this.gateway.emitToUsers([conversation.buyerId, conversation.sellerUserId], 'chatRead', {
      conversationId: conversation.id,
      readerId: userId,
      readAt,
    });
    return true;
  }

  /** Messages from others the viewer has not seen yet, across all chats (for the header badge). */
  async unreadTotal(userId: string): Promise<number> {
    const chats = await this.prisma.conversation.findMany({
      where: { OR: [{ buyerId: userId }, { sellerUserId: userId }] },
      select: { id: true, buyerId: true, sellerUserId: true, buyerReadAt: true, sellerReadAt: true },
    });
    const counts = await Promise.all(chats.map((chat) => this.unreadIn(chat, userId)));
    return counts.reduce((sum, count) => sum + count, 0);
  }

  private async post(conversation: Conversation, userId: string, body: string): Promise<ChatMessage> {
    const recent = await this.prisma.chatMessage.count({
      where: { senderId: userId, createdAt: { gte: new Date(Date.now() - 60_000) } },
    });
    if (recent >= MESSAGES_PER_MINUTE) throw new BadRequestException('Too many messages, please slow down');

    const role = chatRole(conversation, userId);
    const message = await this.prisma.$transaction(async (tx) => {
      const created = await tx.chatMessage.create({ data: { conversationId: conversation.id, senderId: userId, body } });
      await tx.conversation.update({
        where: { id: conversation.id },
        // Writing a message means the sender has seen everything before it.
        data: {
          lastMessageAt: created.createdAt,
          ...(role === 'BUYER' ? { buyerReadAt: created.createdAt } : { sellerReadAt: created.createdAt }),
        },
      });
      return created;
    });
    this.gateway.emitToUsers([conversation.buyerId, conversation.sellerUserId], 'chatMessage', {
      conversationId: conversation.id,
      message: { id: message.id, senderId: message.senderId, body: message.body, createdAt: message.createdAt },
    });
    return message;
  }

  private async participantConversation(conversationId: string, userId: string): Promise<Conversation> {
    const conversation = await this.prisma.conversation.findUnique({ where: { id: conversationId } });
    // A stranger gets the same answer as a missing chat, so ids cannot be probed.
    if (!conversation || !chatRole(conversation, userId)) throw new NotFoundException('Conversation not found');
    return conversation;
  }

  private otherReadAt(conversation: Conversation, userId: string): Date | null {
    return chatRole(conversation, userId) === 'BUYER' ? conversation.sellerReadAt : conversation.buyerReadAt;
  }

  private unreadIn(
    chat: Pick<Conversation, 'id' | 'buyerId' | 'sellerUserId' | 'buyerReadAt' | 'sellerReadAt'>,
    userId: string,
  ): Promise<number> {
    const myReadAt = chatRole(chat, userId) === 'BUYER' ? chat.buyerReadAt : chat.sellerReadAt;
    return this.prisma.chatMessage.count({
      where: {
        conversationId: chat.id,
        senderId: { not: userId },
        ...(myReadAt ? { createdAt: { gt: myReadAt } } : {}),
      },
    });
  }

  private toMessage(row: ChatMessage, userId: string, otherReadAt: Date | null): ChatMessageObject {
    const mine = row.senderId === userId;
    return {
      id: row.id,
      conversationId: row.conversationId,
      senderId: row.senderId,
      mine,
      body: row.body,
      createdAt: row.createdAt,
      read: mine ? Boolean(otherReadAt && otherReadAt >= row.createdAt) : true,
    };
  }

  private async toConversation(row: ConversationRow, userId: string): Promise<ConversationObject> {
    const role = chatRole(row, userId)!;
    const [last, unreadCount] = await Promise.all([
      this.prisma.chatMessage.findFirst({
        where: { conversationId: row.id },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
      this.unreadIn(row, userId),
    ]);
    return {
      id: row.id,
      listingId: row.listingId,
      listingTitle: row.listing.title,
      listingPurpose: row.listing.purpose,
      role,
      otherName: role === 'BUYER' ? row.listing.seller.name : row.buyer.fullName,
      lastMessage: last ? this.toMessage(last, userId, this.otherReadAt(row, userId)) : null,
      lastMessageAt: row.lastMessageAt,
      unreadCount,
    };
  }
}
