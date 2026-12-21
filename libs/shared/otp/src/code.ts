/**
 * Le code envoyé par courriel : 6 chiffres, 10 minutes, 5 essais. Seule son empreinte est
 * gardée. Chaque app range ses codes sous sa propre portée (`otp-<portée>:<adresse>`) : un
 * code demandé pour la buvette n'ouvre pas le portail d'une soirée.
 */
const OTP_TTL_SECONDS = 600;
const OTP_MAX_ATTEMPTS = 5;

export interface Kv {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

interface OtpRecord {
  hash: string;
  attempts: number;
}

const otpKey = (scope: string, email: string) => `otp-${scope}:${email}`;

async function hash(code: string, email: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${email}:${code}`));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function generateCode(): string {
  return (crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).toString().padStart(6, '0');
}

export async function storeCode(kv: Kv, scope: string, email: string, code: string): Promise<void> {
  const record: OtpRecord = { hash: await hash(code, email), attempts: 0 };
  await kv.put(otpKey(scope, email), JSON.stringify(record), { expirationTtl: OTP_TTL_SECONDS });
}

export type CodeCheck = 'ok' | 'expired' | 'invalid' | 'locked';

export async function checkCode(kv: Kv, scope: string, email: string, code: string): Promise<CodeCheck> {
  const key = otpKey(scope, email);
  const stored = await kv.get(key);
  if (!stored) return 'expired';
  const record = JSON.parse(stored) as OtpRecord;
  if ((await hash(code, email)) === record.hash) {
    await kv.delete(key);
    return 'ok';
  }
  record.attempts += 1;
  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    await kv.delete(key);
    return 'locked';
  }
  await kv.put(key, JSON.stringify(record), { expirationTtl: OTP_TTL_SECONDS });
  return 'invalid';
}

/** Les messages d'un code refusé, les mêmes dans toutes les apps. */
export const CODE_REFUSALS: Record<Exclude<CodeCheck, 'ok'>, string> = {
  expired: 'Code expiré. Demandez-en un nouveau.',
  locked: 'Trop de tentatives. Demandez un nouveau code.',
  invalid: 'Code incorrect.'
};
