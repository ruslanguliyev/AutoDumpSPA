import { maskPhone, normalizeAzPhone } from './phone';
import { isSellerPhoneVerified } from './phone-auth.service';

describe('normalizeAzPhone', () => {
  it.each([
    ['+994 50 123 45 67', '+994501234567'],
    ['+994501234567', '+994501234567'],
    ['994 55 123-45-67', '+994551234567'],
    ['00994 70 123 45 67', '+994701234567'],
    ['(050) 123 45 67', '+994501234567'],
    ['0101234567', '+994101234567'],
    ['77 123 45 67', '+994771234567'],
    ['099.123.45.67', '+994991234567'],
  ])('accepts %s', (input, expected) => {
    expect(normalizeAzPhone(input)).toBe(expected);
  });

  it.each([
    '',
    '   ',
    '+7 900 123 45 67', // not Azerbaijan
    '+49 151 2345678',
    '+994 12 345 67 89', // Baku landline, not mobile
    '+994 40 123 45 67', // unknown operator
    '+994 50 123 45 6', // too short
    '+994 50 123 45 678', // too long
    '050 123 45 67 ext',
    '+1994501234567',
  ])('rejects %s', (input) => {
    expect(normalizeAzPhone(input)).toBeNull();
  });

  it('masks a number for logs', () => {
    expect(maskPhone('+994501234567')).toBe('+994 50 *** ** 67');
  });
});

describe('isSellerPhoneVerified', () => {
  const verified = { phone: '+994501234567', phoneVerifiedAt: new Date() };
  it('is true only for the confirmed number, in any spelling', () => {
    expect(isSellerPhoneVerified('050 123 45 67', verified)).toBe(true);
    expect(isSellerPhoneVerified('+994 55 123 45 67', verified)).toBe(false);
    expect(isSellerPhoneVerified(null, verified)).toBe(false);
    expect(isSellerPhoneVerified('050 123 45 67', { phone: '+994501234567', phoneVerifiedAt: null })).toBe(false);
    expect(isSellerPhoneVerified('050 123 45 67', null)).toBe(false);
  });
});
