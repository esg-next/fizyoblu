export function formatWhatsAppNumber(raw?: string | null): string {
  if (!raw) return '';

  let digits = raw.replace(/\D/g, '');
  if (!digits) return '';

  // Strip leading 00 international prefix (e.g. 0090 541 410 80 70 -> 905414108070)
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }

  // Fix accidental leading zero after Turkish country code (e.g. +90 0541 410 80 70 -> 905414108070)
  if (digits.startsWith('900') && digits.length === 13) {
    digits = '90' + digits.slice(3);
  }

  // Convert local Turkish 11-digit format (e.g. 0541 410 80 70 -> 905414108070)
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = '90' + digits.slice(1);
  }

  // Convert local Turkish 10-digit format without leading zero (e.g. 541 410 80 70 -> 905414108070)
  if (digits.length === 10 && !digits.startsWith('0')) {
    digits = '90' + digits;
  }

  return digits;
}

export function getWhatsAppUrl(raw?: string | null, message?: string): string {
  const number = formatWhatsAppNumber(raw);
  const base = `https://wa.me/${number}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}
