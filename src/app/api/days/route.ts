import { NextResponse } from 'next/server';
import pool, { getUserId } from '@/lib/db';

export async function GET(req: Request) {
  const userId = getUserId(req);
  if (!userId) return NextResponse.json({ error: 'No user' }, { status: 401 });
  try {
    const result = await pool.query(
      `SELECT
        d.id, d.day_number, d.name_ar, d.description_ar,
        COUNT(DISTINCT de.exercise_id) as exercise_count,
        (
          SELECT ws.started_at
          FROM workout_sessions ws
          JOIN days d2 ON d2.id = ws.day_id
          WHERE d2.day_number = d.day_number AND ws.user_id = $1
          ORDER BY ws.started_at DESC LIMIT 1
        ) as last_session
      FROM days d
      LEFT JOIN day_exercises de ON de.day_id = d.id
      WHERE d.user_id = $1
      GROUP BY d.id
      ORDER BY d.day_number`,
      [userId]
    );
    return NextResponse.json(result.rows);
  } catch (err) {
    console.error('GET /api/days:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const userId = getUserId(req);
  if (!userId) return NextResponse.json({ error: 'No user' }, { status: 401 });
  try {
    const { name_ar, description_ar } = await req.json();
    const name = (name_ar ?? '').trim();
    if (!name || name.length > 100) {
      return NextResponse.json({ error: 'Invalid name' }, { status: 400 });
    }
    const maxResult = await pool.query(
      'SELECT COALESCE(MAX(day_number), 0) + 1 AS next FROM days WHERE user_id = $1',
      [userId]
    );
    const result = await pool.query(
      `INSERT INTO days (day_number, name_ar, description_ar, user_id)
       VALUES ($1, $2, $3, $4) RETURNING id, day_number, name_ar, description_ar`,
      [maxResult.rows[0].next, name, (description_ar ?? '').trim() || null, userId]
    );
    return NextResponse.json(result.rows[0]);
  } catch (err) {
    console.error('POST /api/days:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
