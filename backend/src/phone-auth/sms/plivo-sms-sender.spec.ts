import { PlivoSmsSender } from './plivo-sms-sender';
import { createSmsSender, MockSmsSender } from './sms-sender';

const cfg = { authId: 'MAXXXX', authToken: 'secret', senderId: 'azavto' };

describe('PlivoSmsSender', () => {
  it('posts the message with Basic auth and the number without "+"', async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const sender = new PlivoSmsSender(cfg, async (url, init) => {
      calls.push({ url, init });
      return new Response('{"message_uuid":["x"]}', { status: 202 });
    });
    await sender.send('+994501234567', 'Kod: 123456');
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://api.plivo.com/v1/Account/MAXXXX/Message/');
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers.Authorization).toBe(`Basic ${Buffer.from('MAXXXX:secret').toString('base64')}`);
    expect(JSON.parse(String(calls[0].init.body))).toEqual({
      src: 'azavto',
      dst: '994501234567',
      text: 'Kod: 123456',
    });
  });

  it('throws on a non-2xx answer', async () => {
    const sender = new PlivoSmsSender(cfg, async () => new Response('{"error":"bad"}', { status: 401 }));
    await expect(sender.send('+994501234567', 'x')).rejects.toThrow('Plivo answered 401');
  });

  it('never sends outside Azerbaijan', async () => {
    const fetchMock = jest.fn();
    const sender = new PlivoSmsSender(cfg, fetchMock);
    await expect(sender.send('+4915112345678', 'x')).rejects.toThrow('outside Azerbaijan');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refuses a missing key or a bad sender id', () => {
    expect(() => new PlivoSmsSender({ ...cfg, authToken: '' })).toThrow('PLIVO_AUTH_TOKEN');
    expect(() => new PlivoSmsSender({ ...cfg, senderId: '12345' })).toThrow('SMS_SENDER_ID');
    expect(() => new PlivoSmsSender({ ...cfg, senderId: 'waytoolongname' })).toThrow('SMS_SENDER_ID');
  });
});

describe('createSmsSender', () => {
  it('defaults to the mock sender', () => {
    expect(createSmsSender('')).toBeInstanceOf(MockSmsSender);
    expect(createSmsSender('mock')).toBeInstanceOf(MockSmsSender);
  });
  it('builds Plivo from env and rejects unknown names', () => {
    process.env.PLIVO_AUTH_ID = 'MAXXXX';
    process.env.PLIVO_AUTH_TOKEN = 'secret';
    try {
      expect(createSmsSender('plivo').name).toBe('plivo');
    } finally {
      delete process.env.PLIVO_AUTH_ID;
      delete process.env.PLIVO_AUTH_TOKEN;
    }
    expect(() => createSmsSender('nope')).toThrow('Unknown SMS_PROVIDER');
  });
});
