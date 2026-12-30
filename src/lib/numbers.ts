/**
 * Reads a typed number. Accepts Arabic digits and a comma as the decimal
 * point. Returns null when it isn't a plain number.
 */
export function readNumber(text: string): number | null {
  const plain = text
    .trim()
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[٫,،]/g, '.')
  return /^(\d+\.?\d*|\.\d+)$/.test(plain) ? Number(plain) : null
}
