import { PhoneAuthService } from '../src/phone-auth/phone-auth.service';
import { MockSmsSender, SMS_SENDER } from '../src/phone-auth/sms/sms-sender';
import { createTestContext, TestContext } from './helpers';

const REQUEST = `mutation($p: String!, $l: String) {
  requestPhoneCode(phone: $p, locale: $l) { phone expiresInSec resendInSec devCode }
}`;
const LOGIN = `mutation($p: String!, $c: String!, $n: String) {
  loginWithPhone(phone: $p, code: $c, fullName: $n) {
    accessToken user { id email phone phoneVerifiedAt fullName role }
  }
}`;
const LINK_REQUEST = `mutation($p: String!) { requestPhoneLinkCode(phone: $p) { phone devCode } }`;
const LINK_CONFIRM = `mutation($p: String!, $c: String!) {
  confirmPhoneLink(phone: $p, code: $c) { id email phone phoneVerifiedAt }
}`;

describe('phone + SMS login', () => {
  let ctx: TestContext;
  let service: PhoneAuthService;
  let sms: MockSmsSender;
  let n = 0;
  /** A fresh valid number per test, so per-number limits do not leak between tests. */
  const nextPhone = () => `+99450${String(1000000 + n++).slice(-7)}`;

  const setConfig = (patch: Record<string, number>) =>
    Object.assign((service as unknown as { config: Record<string, number> }).config, patch);

  beforeAll(async () => {
    ctx = await createTestContext();
    await ctx.prisma.phoneOtp.deleteMany();
    await ctx.prisma.smsUsageDay.deleteMany();
    service = ctx.app.get(PhoneAuthService);
    sms = ctx.app.get(SMS_SENDER);
  });
  beforeEach(() =>
    setConfig({
      resendCooldownMs: 0,
      perPhoneHour: 100,
      perPhoneDay: 100,
      perIpHour: 1000,
      perIpDay: 1000,
      dailyLimit: 1000,
      maxAttempts: 5,
    }),
  );
  afterAll(() => ctx.close());

  it('sends a code, signs up a new number with a name, then signs the same account in again', async () => {
    const phone = nextPhone();
    const sent = await ctx.gql(REQUEST, { p: phone.replace('+994', '0'), l: 'ru' });
    expect(sent.errors).toBeUndefined();
    expect(sent.data.requestPhoneCode).toMatchObject({ phone, expiresInSec: 300 });
    const code = sent.data.requestPhoneCode.devCode;
    expect(code).toMatch(/^\d{6}$/);
    expect(sms.outbox.get(phone)).toContain(code);
    expect(sms.outbox.get(phone)).toMatch(/Код подтверждения/);

    // The code is right but the number is new: ask for a name and keep the code alive.
    const noName = await ctx.gql(LOGIN, { p: phone, c: code });
    expect(noName.errors?.[0].message).toBe('NAME_REQUIRED');

    const created = await ctx.gql(LOGIN, { p: phone, c: code, n: '  Rauf  ' });
    expect(created.errors).toBeUndefined();
    expect(created.data.loginWithPhone.user).toMatchObject({ phone, email: null, fullName: 'Rauf', role: 'USER' });
    expect(created.data.loginWithPhone.user.phoneVerifiedAt).toEqual(expect.any(String));

    const me = await ctx.gql('{ me { phone fullName } }', undefined, created.data.loginWithPhone.accessToken);
    expect(me.data.me).toEqual({ phone, fullName: 'Rauf' });

    // A code works once.
    const reused = await ctx.gql(LOGIN, { p: phone, c: code });
    expect(reused.errors?.[0].message).toBe('CODE_EXPIRED');

    // Second login: same account, no duplicate.
    const again = await ctx.gql(REQUEST, { p: phone });
    const second = await ctx.gql(LOGIN, { p: phone, c: again.data.requestPhoneCode.devCode });
    expect(second.data.loginWithPhone.user.id).toBe(created.data.loginWithPhone.user.id);
    expect(await ctx.prisma.user.count({ where: { phone } })).toBe(1);
  });

  it('rejects numbers outside Azerbaijan and non-mobile numbers', async () => {
    for (const p of ['+7 900 123 45 67', '+994 12 345 67 89', 'hello']) {
      const res = await ctx.gql(REQUEST, { p });
      expect(res.errors?.[0].message).toBe('PHONE_INVALID');
    }
  });

  it('allows 5 wrong codes, then burns the code', async () => {
    const phone = nextPhone();
    const sent = await ctx.gql(REQUEST, { p: phone });
    const good = sent.data.requestPhoneCode.devCode;
    const wrong = good === '000000' ? '111111' : '000000';

    for (let i = 0; i < 4; i += 1) {
      const res = await ctx.gql(LOGIN, { p: phone, c: wrong, n: 'X' });
      expect(res.errors?.[0].message).toBe('CODE_INVALID');
    }
    const fifth = await ctx.gql(LOGIN, { p: phone, c: wrong, n: 'X' });
    expect(fifth.errors?.[0].message).toBe('CODE_ATTEMPTS');
    const late = await ctx.gql(LOGIN, { p: phone, c: good, n: 'X' });
    expect(late.errors?.[0].message).toBe('CODE_ATTEMPTS');
  });

  it('only the newest code is valid, and an expired code is refused', async () => {
    const phone = nextPhone();
    const first = (await ctx.gql(REQUEST, { p: phone })).data.requestPhoneCode.devCode;
    const second = (await ctx.gql(REQUEST, { p: phone })).data.requestPhoneCode.devCode;
    if (first !== second) {
      const old = await ctx.gql(LOGIN, { p: phone, c: first, n: 'Old' });
      expect(old.errors?.[0].message).toBe('CODE_INVALID');
    }
    await ctx.prisma.phoneOtp.updateMany({ where: { phone }, data: { expiresAt: new Date(Date.now() - 1000) } });
    const expired = await ctx.gql(LOGIN, { p: phone, c: second, n: 'Late' });
    expect(expired.errors?.[0].message).toBe('CODE_EXPIRED');
  });

  it('enforces the resend cooldown, per-number limits, per-visitor limits and the daily cap', async () => {
    const phone = nextPhone();
    setConfig({ resendCooldownMs: 60_000 });
    await ctx.gql(REQUEST, { p: phone });
    const tooSoon = await ctx.gql(REQUEST, { p: phone });
    expect(tooSoon.errors?.[0].message).toBe('SMS_COOLDOWN');

    setConfig({ resendCooldownMs: 0, perPhoneHour: 2 });
    await ctx.gql(REQUEST, { p: phone });
    const perPhone = await ctx.gql(REQUEST, { p: phone });
    expect(perPhone.errors?.[0].message).toBe('SMS_RATE_LIMITED');

    const ipCount = await ctx.prisma.phoneOtp.count();
    setConfig({ perPhoneHour: 100, perIpHour: ipCount });
    const perIp = await ctx.gql(REQUEST, { p: nextPhone() });
    expect(perIp.errors?.[0].message).toBe('SMS_RATE_LIMITED');

    setConfig({ perIpHour: 1000 });
    const usage = await ctx.prisma.smsUsageDay.findFirst();
    setConfig({ dailyLimit: usage!.sent });
    const paused = await ctx.gql(REQUEST, { p: nextPhone() });
    expect(paused.errors?.[0].message).toBe('SMS_PAUSED');
  });

  it('links a phone to an email account, refuses a number owned by someone else, and logs in by it', async () => {
    const token = await ctx.registerUser('Email User');
    const phone = nextPhone();
    const sent = await ctx.gql(LINK_REQUEST, { p: phone }, token);
    expect(sent.errors).toBeUndefined();

    const linked = await ctx.gql(LINK_CONFIRM, { p: phone, c: sent.data.requestPhoneLinkCode.devCode }, token);
    expect(linked.errors).toBeUndefined();
    expect(linked.data.confirmPhoneLink.phone).toBe(phone);

    // Logging in by that phone opens the same (email) account.
    const code = (await ctx.gql(REQUEST, { p: phone })).data.requestPhoneCode.devCode;
    const login = await ctx.gql(LOGIN, { p: phone, c: code });
    expect(login.data.loginWithPhone.user.id).toBe(linked.data.confirmPhoneLink.id);
    expect(login.data.loginWithPhone.user.email).toEqual(expect.any(String));

    const other = await ctx.registerUser('Other');
    const taken = await ctx.gql(LINK_REQUEST, { p: phone }, other);
    expect(taken.errors?.[0].message).toBe('PHONE_TAKEN');

    const anon = await ctx.gql(LINK_REQUEST, { p: nextPhone() });
    expect(anon.errors).toBeDefined();
  });

  it('shows the "number confirmed" badge only for the confirmed, visible seller phone', async () => {
    const token = await ctx.registerUser('Seller By Phone');
    const phone = nextPhone();
    const sent = await ctx.gql(LINK_REQUEST, { p: phone }, token);
    await ctx.gql(LINK_CONFIRM, { p: phone, c: sent.data.requestPhoneLinkCode.devCode }, token);

    const CREATE = `mutation($i: CreateSellerInput!) { createSeller(input: $i) { id phoneVerified } }`;
    const created = await ctx.gql(
      CREATE,
      { i: { type: 'PRIVATE', name: 'Seller', city: 'Baku', phone: phone.replace('+994', '0') } },
      token,
    );
    expect(created.errors).toBeUndefined();
    expect(created.data.createSeller.phoneVerified).toBe(true);
    const sellerId = created.data.createSeller.id;

    const UPDATE = `mutation($i: UpdateSellerInput!) { updateSeller(input: $i) { phoneVerified } }`;
    const changed = await ctx.gql(UPDATE, { i: { phone: '+994 55 000 00 00' } }, token);
    expect(changed.data.updateSeller.phoneVerified).toBe(false);

    await ctx.gql(UPDATE, { i: { phone, showPhone: false } }, token);
    const hidden = await ctx.gql(`query($id: String!) { sellerById(id: $id) { phone phoneVerified } }`, { id: sellerId });
    expect(hidden.data.sellerById).toEqual({ phone: null, phoneVerified: false });

    await ctx.gql(UPDATE, { i: { showPhone: true } }, token);
    const shown = await ctx.gql(`query($id: String!) { sellerById(id: $id) { phoneVerified } }`, { id: sellerId });
    expect(shown.data.sellerById.phoneVerified).toBe(true);
  });
});
