import { passwordPolicyError } from './password-policy';

describe('passwordPolicyError', () => {
  it('accepts 8+ characters with three classes (boundary: 8 chars, 3 classes)', () => {
    expect(passwordPolicyError('Abcdefg1')).toBeNull();
    expect(passwordPolicyError('Abc!defg')).toBeNull();
    expect(passwordPolicyError('abc1!xyz')).toBeNull();
  });

  it('rejects under 8 characters even with four classes', () => {
    expect(passwordPolicyError('Ab#1')).not.toBeNull();
    expect(passwordPolicyError('Abcdef1')).not.toBeNull();
  });

  it('rejects fewer than three classes', () => {
    expect(passwordPolicyError('abcdefgh')).not.toBeNull();
    expect(passwordPolicyError('ABCDEFG1')).not.toBeNull();
    expect(passwordPolicyError('abcdefg!')).not.toBeNull();
  });

  it('does not count a space or a Chinese letter as a symbol', () => {
    expect(passwordPolicyError('abcdefg 1')).not.toBeNull();
    expect(passwordPolicyError('Abc中文中文')).not.toBeNull();
  });

  it('returns the bilingual message', () => {
    const message = passwordPolicyError('short')!;
    expect(message).toContain('密碼長度至少需 8 碼');
    expect(message).toContain('(Password must be at least 8 characters');
  });
});
