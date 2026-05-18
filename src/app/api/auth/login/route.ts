import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyPin } from '@/lib/pin';
import { signToken } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    const { user_id, pin } = await req.json();
    if (!user_id || typeof user_id !== 'number') {
      return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
    }

    const result = await pool.query(
      'SELECT id, name, color, set_count, pin_hash, pin_salt FROM users WHERE id = $1',
      [user_id]
    );
    const user = result.rows[0];
    if (!user) return NextResponse.json({ error: 'not_found' }, { status: 404 });

    // User has no PIN yet — allow login without one
    if (!user.pin_hash) {
      return NextResponse.json({
        user: { id: user.id, name: user.name, color: user.color, set_count: user.set_count, has_pin: false },
        token: signToken(user.id),
      });
    }

    if (!pin || typeof pin !== 'string') {
      return NextResponse.json({ error: 'pin_required' }, { status: 401 });
    }

    if (!verifyPin(pin, user.pin_salt, user.pin_hash)) {
      return NextResponse.json({ error: 'wrong_pin' }, { status: 401 });
    }

    return NextResponse.json({
      user: { id: user.id, name: user.name, color: user.color, set_count: user.set_count, has_pin: true },
      token: signToken(user.id),
    });
  } catch (err) {
    console.error('POST /api/auth/login:', err);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
