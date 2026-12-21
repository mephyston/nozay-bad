/**
 * Le passe de l'espace adhérent vers le portail (RF-BLK-002) : 32 octets aléatoires, transmis
 * une fois dans l'adresse de retour, et dont l'API ne garde que l'empreinte.
 */
export const PASS_TTL_SECONDS = 120;

const hex = (bytes: ArrayBuffer) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');

export function newPass(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function passHash(pass: string): Promise<string> {
  return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pass)));
}
