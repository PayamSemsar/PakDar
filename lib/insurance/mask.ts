/** کد ملی را برای لاگ و نمایش ماسک می‌کند. */
export function maskNationalId(value: string): string {
  const clean = value.replace(/\D/g, "");
  if (clean.length !== 10) return "***";
  return clean.slice(0, 2) + "******" + clean.slice(8);
}

/**
 * اعتبارسنجی کد ملی ایران با رقم کنترل.
 * فقط طول و رقم‌بودن کافی نیست؛ کد ملی باید رقم کنترل درست داشته باشد.
 */
export function isValidNationalId(value: string): boolean {
  const clean = value.replace(/\D/g, "");
  if (!/^\d{10}$/.test(clean)) return false;
  if (/^(\d)\1{9}$/.test(clean)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i += 1) sum += Number(clean[i]) * (10 - i);
  const remainder = sum % 11;
  const check = remainder < 2 ? remainder : 11 - remainder;
  return Number(clean[9]) === check;
}
