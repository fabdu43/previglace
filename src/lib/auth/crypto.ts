import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCb) as (pwd: string, salt: Buffer, len: number, opts: { N: number; r: number; p: number; maxmem: number }) => Promise<Buffer>;
const PARAMS = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

/** Empreinte de mot de passe (scrypt, sel aléatoire). Format : scrypt$N$r$p$sel$empreinte */
export async function hacherMotDePasse(motDePasse: string): Promise<string> {
  const sel = randomBytes(16);
  const h = await scrypt(motDePasse.normalize('NFKC'), sel, 64, PARAMS);
  return ['scrypt', PARAMS.N, PARAMS.r, PARAMS.p, sel.toString('base64'), h.toString('base64')].join('$');
}

export async function verifierMotDePasse(motDePasse: string, stocke: string): Promise<boolean> {
  const [algo, N, r, p, sel, empreinte] = stocke.split('$');
  if (algo !== 'scrypt' || !sel || !empreinte) return false;
  const attendu = Buffer.from(empreinte, 'base64');
  const h = await scrypt(motDePasse.normalize('NFKC'), Buffer.from(sel, 'base64'), attendu.length, { N: +N, r: +r, p: +p, maxmem: PARAMS.maxmem });
  return h.length === attendu.length && timingSafeEqual(h, attendu);
}

/** Jeton aléatoire envoyé au navigateur ou par e-mail ; seule son empreinte est stockée. */
export const nouveauJeton = () => randomBytes(32).toString('base64url');
export const empreinteJeton = (jeton: string) => createHash('sha256').update(jeton).digest('hex');

export const normaliserEmail = (email: string) => email.trim().toLowerCase();
