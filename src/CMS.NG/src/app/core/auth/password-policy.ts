/** Mirrors the API rule (PasswordPolicy.cs): length >= 8 AND at least 3 of 4 classes. */
export const PASSWORD_POLICY_MESSAGE =
  '密碼長度至少需 8 碼，且內容須至少包含四種字元的其中三種：大寫英文／小寫英文／數字／符號\n' +
  '(Password must be at least 8 characters and contain at least 3 of the 4 classes: uppercase / lowercase / digit / symbol.)';

const UPPER = /[A-Z]/;
const LOWER = /[a-z]/;
const DIGIT = /[0-9]/;
// Symbol = not a letter, not a digit, not whitespace, not a control character.
const SYMBOL = /[^\p{L}\p{Nd}\s\p{Cc}]/u;

/** Returns the bilingual message when the password breaks the policy, otherwise null. */
export function passwordPolicyError(password: string): string | null {
  if (password.length < 8) return PASSWORD_POLICY_MESSAGE;
  const classes = [UPPER, LOWER, DIGIT, SYMBOL].filter((re) => re.test(password)).length;
  return classes >= 3 ? null : PASSWORD_POLICY_MESSAGE;
}
