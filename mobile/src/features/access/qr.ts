const PREFIX = 'pgd-access:v1:';

export const qrPayload = (code: string): string => `${PREFIX}${code}`;

/** Kod challenge z zeskanowanego QR albo null, gdy to nie jest kod wejścia. */
export function parseQr(data: string): string | null {
  if (!data.startsWith(PREFIX)) return null;
  return data.slice(PREFIX.length).trim() || null;
}
