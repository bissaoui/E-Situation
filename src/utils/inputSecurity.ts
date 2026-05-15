export type PasswordRuleCheck = {
  key: string;
  label: string;
  isValid: boolean;
};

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
      password.length >= 12 &&
      /[A-Z]/.test(password) &&
      /[a-z]/.test(password) &&
      /[0-9]/.test(password) &&
      /[^A-Za-z0-9]/.test(password)
    );
  },

  getPasswordRuleChecks(password: string, username: string = ''): PasswordRuleCheck[] {
    const normalizedPassword = password || '';
    const normalizedUsername = username.trim().toLowerCase();
    const hasUsername = normalizedUsername.length > 0
      && normalizedPassword.toLowerCase().includes(normalizedUsername);

    return [
      {
        key: 'length',
        label: '12 caracteres minimum',
        isValid: normalizedPassword.length >= 12,
      },
      {
        key: 'uppercase',
        label: 'Au moins une lettre majuscule',
        isValid: /[A-Z]/.test(normalizedPassword),
      },
      {
        key: 'lowercase',
        label: 'Au moins une lettre minuscule',
        isValid: /[a-z]/.test(normalizedPassword),
      },
      {
        key: 'digit',
        label: 'Au moins un chiffre',
        isValid: /[0-9]/.test(normalizedPassword),
      },
      {
        key: 'symbol',
        label: 'Au moins un symbole',
        isValid: /[^A-Za-z0-9]/.test(normalizedPassword),
      },
      {
        key: 'username',
        label: "Ne contient pas le nom d'utilisateur",
        isValid: !hasUsername,
      },
    ];
  },

  getPasswordValidationMessage(password: string, username: string = ''): string | null {
    const rules = this.getPasswordRuleChecks(password, username);
    const failedRule = rules.find((rule) => !rule.isValid);
    return failedRule ? failedRule.label : null;
  },
};
