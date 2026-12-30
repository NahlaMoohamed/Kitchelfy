/** Makes text easier to match: ignores capitals, and Arabic marks and letter variants. */
export function searchable(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
}
