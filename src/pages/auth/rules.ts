export const fieldRules = {
  displayName: (value: string) => {
    const length = value.trim().length;
    return length >= 2 && length <= 50;
  },
  phone: (value: string) => /^\+?[0-9 -]{6,20}$/.test(value.trim()) && value.trim().length <= 20,
  password: (value: string) => value.length >= 8 && value.length <= 128,
  loginPassword: (value: string) => value.length >= 1 && value.length <= 128,
  email: (value: string) => value === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
  code: (value: string) => /^[0-9]{6}$/.test(value),
};

export type FieldRule = keyof typeof fieldRules;
