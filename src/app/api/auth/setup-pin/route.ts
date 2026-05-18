import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { generateSalt, hashPin } from '@/lib/pin';
import { signToken } from '@/lib/auth';

// Sets PIN for a user who has no PIN yet — no prior auth required
export async function POST(req: Request) {
  try {
    const { user_id, pin } = await req.json();
    if (!user_id || typeof user_id !== 'number') {
      return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
    }
    if (!pin || typeof pin !== 'string' || !/^\d{4}$/.test(pin)) {
      return NextResponse.json({ error: 'invalid_pin' }, { status: 400 });
    }

    // Only allowed if user currently has no PIN
    const check = await pool.query('SELECT id, pin_hash FROM users WHERE id = $1', [user_id]);
    if (!check.rows[0]) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    if (check.rows[0].pin_hash) {
      return NextResponse.json({ error: 'pin_already_set' }, { status: 409 });
    }

    const salt = generateSalt();
    const hash = hashPin(pin, salt);
    const result = await pool.query(
      `UPDATE users SET pin_hash = $1, pin_salt = $2 WHERE id = $3
       RETURNING id, name, color, set_count`,
      [hash, salt, user_id]
    );
    return NextResponse.json({ user: result.rows[0], token: signToken(user_id) });
  } catch (err) {
    console.error('POST /api/auth/setup-pin:', err);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
