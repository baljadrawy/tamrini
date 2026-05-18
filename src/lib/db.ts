import { Pool } from 'pg';
import { verifyToken } from './auth';

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 5434,
  database: process.env.DB_NAME || 'tamrini',
  user: process.env.DB_USER || 'tamrini_user',
  password: process.env.DB_PASSWORD || 'tamrini1234',
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

export default pool;

// Identity comes from a server-signed Bearer token — never from a
// client-supplied id. A forged or tampered token yields null.
export function getUserId(req: Request): number | null {
  const auth = req.headers.get('authorization');
  if (!auth || !auth.startsWith('Bearer ')) return null;
  return verifyToken(auth.slice(7));
}
