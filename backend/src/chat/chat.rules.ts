import { BadRequestException } from '@nestjs/common';

export const CHAT_MESSAGE_MAX = 2000;
/** New chats one account may open per hour; stops mass messaging of sellers. */
export const NEW_CHATS_PER_HOUR = 20;
/** Messages one account may send per minute across all chats. */
export const MESSAGES_PER_MINUTE = 30;
export const HISTORY_PAGE_MAX = 100;

/** Trims, keeps line breaks (at most two in a row) and enforces the length limit. */
export function cleanChatBody(raw: string | null | undefined): string {
  const body = String(raw ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!body) throw new BadRequestException('Message is empty');
  if (body.length > CHAT_MESSAGE_MAX) {
    throw new BadRequestException(`Message must be at most ${CHAT_MESSAGE_MAX} characters`);
  }
  return body;
}

/** Which side of the chat a user is on, or null when they are not part of it. */
export function chatRole(
  conversation: { buyerId: string; sellerUserId: string },
  userId: string,
): 'BUYER' | 'SELLER' | null {
  if (conversation.buyerId === userId) return 'BUYER';
  if (conversation.sellerUserId === userId) return 'SELLER';
  return null;
}
