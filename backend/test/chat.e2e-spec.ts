import { ChatGateway } from '../src/chat/chat.gateway';
import { createTestContext, TestContext } from './helpers';

const START = `mutation($i: StartConversationInput!) {
  startConversation(input: $i) { id listingId listingTitle role otherName unreadCount lastMessage { body mine read } }
}`;
const SEND = `mutation($i: SendChatMessageInput!) { sendChatMessage(input: $i) { id body mine read } }`;
const LIST = `query { myConversations { id role otherName unreadCount lastMessage { body mine read } } }`;
const HISTORY = `query($c: String!, $b: String, $l: Int) {
  conversationMessages(conversationId: $c, before: $b, limit: $l) { id body mine read }
}`;

describe('Buyer-seller chat (e2e)', () => {
  let ctx: TestContext;
  let seller: string;
  let buyer: string;
  let stranger: string;
  let listingId: string;
  let chatId: string;
  const emitted: Array<{ users: string[]; event: string; payload: any }> = [];

  beforeAll(async () => {
    ctx = await createTestContext();
    const gateway = ctx.app.get(ChatGateway);
    jest.spyOn(gateway, 'emitToUsers').mockImplementation((users, event, payload) => {
      emitted.push({ users, event, payload });
    });
    seller = await ctx.registerSeller('Chat Seller');
    buyer = await ctx.registerUser('Chat Buyer');
    stranger = await ctx.registerUser('Chat Stranger');
    ({ listingId } = await ctx.createVehicleListing(seller, { title: 'Kia Rio 2019', publish: true }));
  });

  afterAll(async () => {
    await ctx.close();
  });

  it('starts a chat about a live listing and pushes the message to both sides', async () => {
    const res = await ctx.gql(START, { i: { listingId, body: '  Salam! Is it still for sale? ' } }, buyer);
    expect(res.errors).toBeUndefined();
    chatId = res.data.startConversation.id;
    expect(res.data.startConversation).toMatchObject({
      listingId,
      listingTitle: 'Kia Rio 2019',
      role: 'BUYER',
      otherName: 'Chat Seller',
      unreadCount: 0,
      lastMessage: { body: 'Salam! Is it still for sale?', mine: true, read: false },
    });
    const pushed = emitted.find((e) => e.event === 'chatMessage');
    expect(pushed?.users).toHaveLength(2);
    expect(pushed?.payload).toMatchObject({ conversationId: chatId, message: { body: 'Salam! Is it still for sale?' } });
  });

  it('reuses the same chat when the buyer writes again from the listing', async () => {
    const res = await ctx.gql(START, { i: { listingId, body: 'Can I see it today?' } }, buyer);
    expect(res.data.startConversation.id).toBe(chatId);
  });

  it('shows the seller the chat with unread messages, then marks them read', async () => {
    const list = await ctx.gql(LIST, {}, seller);
    expect(list.data.myConversations).toEqual([
      expect.objectContaining({ id: chatId, role: 'SELLER', otherName: 'Chat Buyer', unreadCount: 2 }),
    ]);
    const badge = await ctx.gql(`query { chatUnreadCount }`, {}, seller);
    expect(badge.data.chatUnreadCount).toBe(2);

    const read = await ctx.gql(`mutation($c: String!) { markConversationRead(conversationId: $c) }`, { c: chatId }, seller);
    expect(read.data.markConversationRead).toBe(true);
    expect(emitted.some((e) => e.event === 'chatRead' && e.payload.conversationId === chatId)).toBe(true);
    const after = await ctx.gql(`query { chatUnreadCount }`, {}, seller);
    expect(after.data.chatUnreadCount).toBe(0);

    // The buyer now sees their messages as read.
    const history = await ctx.gql(HISTORY, { c: chatId }, buyer);
    expect(history.data.conversationMessages.map((m: any) => [m.body, m.mine, m.read])).toEqual([
      ['Salam! Is it still for sale?', true, true],
      ['Can I see it today?', true, true],
    ]);
  });

  it('lets the seller reply and pages history backwards', async () => {
    const reply = await ctx.gql(SEND, { i: { conversationId: chatId, body: 'Yes, come at 6.' } }, seller);
    expect(reply.data.sendChatMessage).toMatchObject({ body: 'Yes, come at 6.', mine: true, read: false });

    const buyerBadge = await ctx.gql(`query { chatUnreadCount }`, {}, buyer);
    expect(buyerBadge.data.chatUnreadCount).toBe(1);

    const last = await ctx.gql(HISTORY, { c: chatId, l: 1 }, buyer);
    expect(last.data.conversationMessages).toEqual([expect.objectContaining({ body: 'Yes, come at 6.', mine: false })]);
    const earlier = await ctx.gql(HISTORY, { c: chatId, b: last.data.conversationMessages[0].id, l: 10 }, buyer);
    expect(earlier.data.conversationMessages.map((m: any) => m.body)).toEqual([
      'Salam! Is it still for sale?',
      'Can I see it today?',
    ]);
  });

  it('keeps strangers and guests out', async () => {
    const peek = await ctx.gql(HISTORY, { c: chatId }, stranger);
    expect(peek.errors?.[0].message).toBe('Conversation not found');
    const write = await ctx.gql(SEND, { i: { conversationId: chatId, body: 'hi' } }, stranger);
    expect(write.errors?.[0].message).toBe('Conversation not found');
    const guest = await ctx.gql(LIST, {});
    expect(guest.errors?.[0].message).toMatch(/Unauthorized/i);
    const strangerList = await ctx.gql(LIST, {}, stranger);
    expect(strangerList.data.myConversations).toEqual([]);
  });

  it('refuses own listings, empty messages and closed listings', async () => {
    const own = await ctx.gql(START, { i: { listingId, body: 'hi' } }, seller);
    expect(own.errors?.[0].message).toBe('You cannot message your own listing');
    const empty = await ctx.gql(SEND, { i: { conversationId: chatId, body: '   ' } }, buyer);
    expect(empty.errors?.[0].message).toBe('Message is empty');
    const { listingId: draft } = await ctx.createVehicleListing(seller, { title: 'Draft' });
    const closed = await ctx.gql(START, { i: { listingId: draft, body: 'hi' } }, buyer);
    expect(closed.errors?.[0].message).toBe('Listing not found');
  });
});
