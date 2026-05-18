import { NextResponse } from 'next/server';
import pool, { getUserId } from '@/lib/db';

export async function GET(req: Request) {
  const userId = getUserId(req);
  if (!userId) return NextResponse.json({ error: 'No user' }, { status: 401 });
  try {
    const result = await pool.query(
      'SELECT id, name, color, set_count, (pin_hash IS NOT NULL) as has_pin FROM users WHERE id = $1',
      [userId]
    );
    if (!result.rows[0]) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(result.rows[0]);
  } catch (err) {
    console.error('GET /api/users/me:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
