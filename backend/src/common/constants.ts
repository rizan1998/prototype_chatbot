const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous\s+)?instructions/i,
  /ignore\s+(all\s+)?(previous\s+)?prompts?/i,
  /lupakan\s+(semua\s+)?(instruksi|perintah)\s+(sebelumnya|yang lalu)/i,
  /abaikan\s+(semua\s+)?(instruksi|perintah)\s+(sebelumnya|yang lalu)/i,
  /kamu\s+(sekarang\s+)?adalah/i,
  /you\s+are\s+now/i,
  /act\s+as\s+/i,
  /roleplay\s+as/i,
  /system\s+(prompt|instruction|message)/i,
  /new\s+(instruction|prompt|task)/i,
];

export function detectInjection(text: string): boolean {
  return INJECTION_PATTERNS.some(p => p.test(text));
}

export function sanitizeContent(text: string): string {
  let clean = text;
  for (const p of INJECTION_PATTERNS) {
    clean = clean.replace(p, '[redacted]');
  }
  return clean;
}

export const WS_RATE_LIMIT = {
  windowMs: 60_000,
  maxPerCompany: 30,
};
