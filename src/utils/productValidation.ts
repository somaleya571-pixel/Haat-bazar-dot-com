/**
 * Product Name Language Validation, Formatting & Numeric Input Helpers
 * - Bengali Name (`nameBn`): Strictly allows Bengali script characters only.
 * - English Name (`name`): Strictly allows English text and formats as Title Case.
 * - Discount / Numeric fields: Strips leading zeros automatically.
 */

const BENGALI_CHAR_REGEX = /[\u0980-\u09FF]/;
const BENGALI_ALLOWED_CHARS_REGEX = /[^\u0980-\u09FF\s\-\(\),।]/g;

const ENGLISH_LETTER_REGEX = /[A-Za-z]/;
const ENGLISH_ALLOWED_CHARS_REGEX = /[^A-Za-z0-9\s\-'&().,/]/g;

const BENGALI_DIGIT_MAP: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function sanitizeBengaliName(
  raw: string,
  finalize = false
): { value: string; hadInvalidChars: boolean } {
  const cleaned = raw.replace(BENGALI_ALLOWED_CHARS_REGEX, '');
  const hadInvalidChars = cleaned !== raw;
  const formatted = finalize ? cleaned.replace(/\s+/g, ' ').trim() : cleaned;
  return { value: formatted, hadInvalidChars };
}

export function isValidBengaliName(nameBn: string): boolean {
  const trimmed = nameBn.trim();
  if (!trimmed) return false;
  if (!BENGALI_CHAR_REGEX.test(trimmed)) return false;
  return !BENGALI_ALLOWED_CHARS_REGEX.test(trimmed);
}

export function capitalizeEnglishTitle(text: string): string {
  return text.replace(/[A-Za-z]+(?:'[A-Za-z]+)?/g, (word) => {
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  });
}

export function sanitizeEnglishName(
  raw: string,
  finalize = false
): { value: string; hadInvalidChars: boolean } {
  const englishOnly = raw.replace(ENGLISH_ALLOWED_CHARS_REGEX, '');
  const hadInvalidChars = englishOnly !== raw;
  const capitalized = capitalizeEnglishTitle(englishOnly);
  const formatted = finalize ? capitalized.replace(/\s+/g, ' ').trim() : capitalized;
  return { value: formatted, hadInvalidChars };
}

export function isValidEnglishName(name: string): boolean {
  const trimmed = name.trim();
  if (!trimmed) return false;
  if (!ENGLISH_LETTER_REGEX.test(trimmed)) return false;
  return !ENGLISH_ALLOWED_CHARS_REGEX.test(trimmed);
}

export function normalizeDigitsWithoutLeadingZeros(
  raw: string,
  options: { max?: number; allowEmpty?: boolean } = {}
): string {
  const { max, allowEmpty = true } = options;
  const asciiDigits = raw
    .replace(/[০-৯]/g, (d) => BENGALI_DIGIT_MAP[d] ?? d)
    .replace(/[^0-9]/g, '');

  if (asciiDigits === '') {
    return allowEmpty ? '' : '0';
  }

  let normalized = asciiDigits.replace(/^0+/, '') || '0';
  if (typeof max === 'number') {
    const numeric = Math.min(max, Number(normalized));
    normalized = String(numeric);
  }
  return normalized;
}
