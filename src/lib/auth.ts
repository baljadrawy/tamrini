import crypto from 'crypto';

// Server-side only. Signs/verifies stateless auth tokens.
const SECRET = process.env.AUTH_SECRET || 'tamrini-dev-insecure-secret';
const TTL_SECONDS = 90 * 24 * 60 * 60; // 90 days

function b64url(buf: Buffer): string {
  return buf.toString('base64url');
}

function sign(payload: string): string {
  return b64url(crypto.createHmac('sha256', SECRET).update(payload).digest());
}

// token = base64url(payload).signature
export function signToken(userId: number): string {
  const payload = b64url(
    Buffer.from(JSON.stringify({
      uid: userId,
      exp: Math.floor(Date.now() / 1000) + TTL_SECONDS,
    }))
  );
  return `${payload}.${sign(payload)}`;
}

export function verifyToken(token: string): number | null {
  const dot = token.indexOf('.');
  if (dot < 1) return null;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);

  const expected = sign(payload);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (typeof data.uid !== 'number' || typeof data.exp !== 'number') return null;
    if (data.exp < Math.floor(Date.now() / 1000)) return null;
    return data.uid;
  } catch {
    return null;
  }
}
