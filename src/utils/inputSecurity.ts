export const InputSecurity = {
  sanitizeUsernameInput(input: string): string {
    return input
      .trim()
      .replace(/[^a-zA-Z0-9_\-.]/g, '')
      .slice(0, 30);
  },

  sanitizePasswordInput(input: string): string {
    return input
      .replace(/[\u0000-\u001F\u007F]/g, '')
      .slice(0, 128);
  },

  isValidUsername(username: string): boolean {
    return (
      username.length >= 3 &&
      username.length <= 30 &&
      /^[a-zA-Z0-9_\-.]+$/.test(username)
    );
  },

  isStrongPassword(password: string): boolean {
    return (
      password.length >= 8 &&
      /[A-Z]/.test(password) &&
      /[a-z]/.test(password) &&
      /[0-9]/.test(password)
    );
  },
};
