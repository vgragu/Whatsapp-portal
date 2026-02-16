export function normalizePhone(phone: string): string {
  if (!phone) return '';

  let digits = phone.replace(/\D/g, '');

  // remove country code
  if (digits.startsWith('91') && digits.length === 12) {
    digits = digits.slice(2);
  }

  // always store last 10 digits
  return digits.slice(-10);
}
