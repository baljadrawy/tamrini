import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { generateSalt, hashPin } from '@/lib/pin';
import { signToken } from '@/lib/auth';

const VALID_COLORS = ['blue', 'purple', 'orange', 'green', 'pink', 'yellow'];

export async function GET() {
  try {
    const result = await pool.query(
      'SELECT id, name, color, set_count, (pin_hash IS NOT NULL) as has_pin FROM users ORDER BY id'
    );
    return NextResponse.json(result.rows);
  } catch (err) {
    console.error('GET /api/users:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const client = await pool.connect();
  try {
    const { name, color, pin } = await req.json();
    const trimmed = (name ?? '').trim();
    if (!trimmed || trimmed.length > 50) {
      return NextResponse.json({ error: 'Invalid name' }, { status: 400 });
    }
    const safeColor = VALID_COLORS.includes(color) ? color : 'blue';

    let pinHash: string | null = null;
    let pinSalt: string | null = null;
    if (pin && typeof pin === 'string' && /^\d{4}$/.test(pin)) {
      pinSalt = generateSalt();
      pinHash = hashPin(pin, pinSalt);
    }

    await client.query('BEGIN');

    const userResult = await client.query(
      `INSERT INTO users (name, color, pin_hash, pin_salt)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, color, set_count, (pin_hash IS NOT NULL) as has_pin`,
      [trimmed, safeColor, pinHash, pinSalt]
    );
    const user = userResult.rows[0];

    // Clone template days (user_id IS NULL) + their exercises for the new user
    const templateDays = await client.query(
      `SELECT id, day_number, name_ar, description_ar FROM days WHERE user_id IS NULL ORDER BY day_number`
    );
    for (const td of templateDays.rows) {
      const newDay = await client.query(
        `INSERT INTO days (day_number, name_ar, description_ar, user_id)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [td.day_number, td.name_ar, td.description_ar, user.id]
      );
      await client.query(
        `INSERT INTO day_exercises (day_id, exercise_id, sort_order, group_id)
         SELECT $1, exercise_id, sort_order, group_id FROM day_exercises WHERE day_id = $2`,
        [newDay.rows[0].id, td.id]
      );
    }

    await client.query('COMMIT');
    return NextResponse.json({ ...user, token: signToken(user.id) });
  } catch (err: unknown) {
    await client.query('ROLLBACK').catch(() => {});
    if (err && typeof err === 'object' && 'code' in err && err.code === '23505') {
      return NextResponse.json({ error: 'Name already exists' }, { status: 409 });
    }
    console.error('POST /api/users:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  } finally {
    client.release();
  }
}
