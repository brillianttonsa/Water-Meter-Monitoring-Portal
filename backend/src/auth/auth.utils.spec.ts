import {
  hashPassword,
  isValidPassword,
  isValidUsername,
  normalizeUsername,
  verifyPassword,
} from './auth.utils';

describe('staff account credential utilities', () => {
  it('normalizes and validates staff usernames', () => {
    expect(normalizeUsername('  Staff.User  ')).toBe('staff.user');
    expect(isValidUsername('staff.user')).toBe(true);
    expect(isValidUsername('no spaces')).toBe(false);
  });

  it('requires a long password and stores only a verifiable scrypt hash', async () => {
    const password = 'LongStaffPassword123!';
    expect(isValidPassword(password)).toBe(true);
    expect(isValidPassword('short')).toBe(false);

    const hash = await hashPassword(password);
    expect(hash).not.toContain(password);
    await expect(verifyPassword(password, hash)).resolves.toBe(true);
    await expect(verifyPassword('wrong-password', hash)).resolves.toBe(false);
  });
});
