import { chatRole, cleanChatBody, CHAT_MESSAGE_MAX } from './chat.rules';

describe('chat rules', () => {
  it('cleans spaces and blank lines but keeps paragraphs', () => {
    expect(cleanChatBody('  Salam,\t  is it\r\n\r\n\r\n\r\nstill  for sale?  ')).toBe('Salam, is it\n\nstill for sale?');
  });

  it('rejects empty and too long messages', () => {
    expect(() => cleanChatBody('   \n ')).toThrow('Message is empty');
    expect(() => cleanChatBody(null)).toThrow('Message is empty');
    expect(() => cleanChatBody('x'.repeat(CHAT_MESSAGE_MAX + 1))).toThrow('at most');
    expect(cleanChatBody('x'.repeat(CHAT_MESSAGE_MAX))).toHaveLength(CHAT_MESSAGE_MAX);
  });

  it('tells the buyer, the seller and strangers apart', () => {
    const chat = { buyerId: 'b', sellerUserId: 's' };
    expect(chatRole(chat, 'b')).toBe('BUYER');
    expect(chatRole(chat, 's')).toBe('SELLER');
    expect(chatRole(chat, 'x')).toBeNull();
  });
});
