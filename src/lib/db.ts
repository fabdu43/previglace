import 'server-only';
import mysql, { type Pool, type RowDataPacket } from 'mysql2/promise';

let pool: Pool | null = null;

/** Connexion à la base MySQL / MariaDB du serveur (variable DATABASE_URL). */
export function db(): Pool {
  if (pool) return pool;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL manquante');
  // Connexions inactives fermées avant que MySQL ne les coupe de son côté (nuit sans visite),
  // et maintenues en vie entre-temps.
  pool = mysql.createPool({ uri: url, connectionLimit: 5, timezone: 'Z', dateStrings: false, charset: 'utf8mb4', maxIdle: 2, idleTimeout: 60_000, enableKeepAlive: true, keepAliveInitialDelay: 10_000 });
  // Le serveur MySQL d'o2switch est à l'heure de Paris : on force l'UTC pour que CURRENT_TIMESTAMP / NOW()
  // soient cohérents avec les dates écrites par le code (versSql, en UTC).
  pool.pool.on('connection', (c) => { c.query("SET time_zone = '+00:00'"); });
  return pool;
}

const CONNEXION_PERDUE = new Set(['PROTOCOL_CONNECTION_LOST', 'ECONNRESET', 'EPIPE', 'ETIMEDOUT', 'ER_CON_COUNT_ERROR']);

/** Rejoue une fois la requête si la connexion avait été coupée par le serveur MySQL. */
async function avecReprise<R>(f: () => Promise<R>): Promise<R> {
  try {
    return await f();
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (!code || !CONNEXION_PERDUE.has(code)) throw e;
    console.warn('MySQL : connexion perdue, nouvel essai', code);
    return f();
  }
}

export async function une<T>(sql: string, params: unknown[] = []): Promise<T | null> {
  const [rows] = await avecReprise(() => db().query<RowDataPacket[]>(sql, params));
  return (rows[0] as T | undefined) ?? null;
}

export async function executer(sql: string, params: unknown[] = []) {
  const [res] = await avecReprise(() => db().execute(sql, params as never[]));
  return res;
}

/** Date au format DATETIME MySQL, en UTC. */
export const versSql = (d: Date) => d.toISOString().slice(0, 19).replace('T', ' ');
