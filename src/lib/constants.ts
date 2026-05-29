export const SIGN_LANGUAGES = [
  { value: 'ASL', label: 'American Sign Language (ASL)' },
  { value: 'ISL', label: 'Indian Sign Language (ISL)' },
] as const;

export type SignLanguage = (typeof SIGN_LANGUAGES)[number]['value'];

export const CONVERSION_OPTIONS = [
  { value: 'text', label: 'Text' },
  { value: 'signs', label: 'Signs' },
] as const;

export type ConversionMode = (typeof CONVERSION_OPTIONS)[number]['value'];
