export function formatLKR(amount: number | string | { toString(): string }): string {
  const num = typeof amount === "number" ? amount : Number(amount.toString());
  if (Number.isNaN(num)) return "LKR 0";
  return `LKR ${num.toLocaleString("en-LK", {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export function normalizeSriLankaPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("94") && digits.length === 11) {
    return "0" + digits.slice(2);
  }
  if (digits.length === 9 && digits.startsWith("7")) {
    return "0" + digits;
  }
  return digits;
}

export function isValidSriLankaPhone(raw: string): boolean {
  const normalized = normalizeSriLankaPhone(raw);
  return /^0\d{9}$/.test(normalized);
}
