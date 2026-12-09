import { JwtService } from '@nestjs/jwt';

import { ChatGateway, handshakeToken, userRoom } from './chat.gateway';

const jwt = new JwtService({ secret: 'test-secret' });
const user = { id: 'u1', tokenVersion: 2 };
const auth = { validateUserById: jest.fn(async (id: string) => (id === user.id ? user : null)) };
type FakeClient = { handshake: { auth: Record<string, unknown>; query: Record<string, unknown> } };
const client = (token?: string, query?: string): FakeClient => ({
  handshake: { auth: token === undefined ? {} : { token }, query: query ? { token: query } : {} },
});

const asClient = (token?: string, query?: string) => client(token, query) as never;

describe('ChatGateway', () => {
  const gateway = new ChatGateway(jwt, auth as never);

  it('reads the token from auth or the query, with or without "Bearer"', () => {
    expect(handshakeToken(asClient('Bearer abc'))).toBe('abc');
    expect(handshakeToken(asClient(undefined, 'xyz'))).toBe('xyz');
    expect(handshakeToken(asClient())).toBeNull();
  });

  it('accepts a valid token of the current version', async () => {
    const token = await jwt.signAsync({ sub: 'u1', email: 'a@b.c', tv: 2 });
    await expect(gateway.authenticate(asClient(token))).resolves.toBe('u1');
  });

  it('rejects revoked, foreign, broken and missing tokens', async () => {
    const old = await jwt.signAsync({ sub: 'u1', email: 'a@b.c', tv: 1 });
    const stranger = await jwt.signAsync({ sub: 'nobody', email: 'x@y.z' });
    const forged = await new JwtService({ secret: 'other' }).signAsync({ sub: 'u1', email: 'a@b.c', tv: 2 });
    for (const token of [old, stranger, forged, 'garbage']) {
      await expect(gateway.authenticate(asClient(token))).resolves.toBeNull();
    }
    await expect(gateway.authenticate(asClient())).resolves.toBeNull();
  });

  it('disconnects unauthenticated clients and puts others in their room', async () => {
    const bad = { ...client('garbage'), emit: jest.fn(), disconnect: jest.fn(), join: jest.fn() };
    await gateway.handleConnection(bad as never);
    expect(bad.disconnect).toHaveBeenCalledWith(true);
    expect(bad.join).not.toHaveBeenCalled();

    const token = await jwt.signAsync({ sub: 'u1', email: 'a@b.c', tv: 2 });
    const good = { ...client(token), id: 's1', emit: jest.fn(), disconnect: jest.fn(), join: jest.fn() };
    await gateway.handleConnection(good as never);
    expect(good.join).toHaveBeenCalledWith(userRoom('u1'));
  });

  it('emits once per user to their rooms', () => {
    const emit = jest.fn();
    const to = jest.fn(() => ({ emit }));
    gateway.server = { to } as never;
    gateway.emitToUsers(['a', 'b', 'a'], 'chatMessage', { x: 1 });
    expect(to.mock.calls).toEqual([['user:a'], ['user:b']]);
    expect(emit).toHaveBeenCalledTimes(2);
  });
});
