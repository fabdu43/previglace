import 'server-only';
import mysql, { type Pool, type RowDataPacket } from 'mysql2/promise';

let pool: Pool | null = null;

/** Connexion à la base MySQL / MariaDB du serveur (variable DATABASE_URL). */
export function db(): Pool {
  if (pool) return pool;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL manquante');
  pool = mysql.createPool({ uri: url, connectionLimit: 5, timezone: 'Z', dateStrings: false, charset: 'utf8mb4' });
  // Le serveur MySQL d'o2switch est à l'heure de Paris : on force l'UTC pour que CURRENT_TIMESTAMP / NOW()
  // soient cohérents avec les dates écrites par le code (versSql, en UTC).
  pool.pool.on('connection', (c) => { c.query("SET time_zone = '+00:00'"); });
  return pool;
}

export async function une<T>(sql: string, params: unknown[] = []): Promise<T | null> {
  const [rows] = await db().query<RowDataPacket[]>(sql, params);
  return (rows[0] as T | undefined) ?? null;
}

export async function executer(sql: string, params: unknown[] = []) {
  const [res] = await db().execute(sql, params as never[]);
  return res;
}

/** Date au format DATETIME MySQL, en UTC. */
export const versSql = (d: Date) => d.toISOString().slice(0, 19).replace('T', ' ');
