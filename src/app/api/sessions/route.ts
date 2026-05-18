import { NextResponse } from 'next/server';
import pool, { getUserId } from '@/lib/db';

export async function POST(req: Request) {
  const userId = getUserId(req);
  if (!userId) return NextResponse.json({ error: 'No user' }, { status: 401 });
  try {
    const { day_id, set_count } = await req.json();
    const result = await pool.query(
      `INSERT INTO workout_sessions (day_id, user_id, started_at, set_count) VALUES ($1, $2, NOW(), $3) RETURNING *`,
      [day_id, userId, set_count ?? null]
    );
    return NextResponse.json(result.rows[0]);
  } catch (err) {
    console.error('POST /api/sessions:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function GET(req: Request) {
  const userId = getUserId(req);
  if (!userId) return NextResponse.json({ error: 'No user' }, { status: 401 });
  try {
    const result = await pool.query(
      `SELECT
        ws.id, ws.day_id, ws.started_at, ws.finished_at,
        d.name_ar as day_name, d.day_number,
        COUNT(DISTINCT es.exercise_id) as exercises_done,
        COUNT(es.id) as total_sets,
        COALESCE(SUM(es.weight_kg * es.reps), 0)::numeric(10,2) as total_volume
      FROM workout_sessions ws
      JOIN days d ON d.id = ws.day_id
      LEFT JOIN exercise_sets es ON es.session_id = ws.id
      WHERE ws.user_id = $1
      GROUP BY ws.id, d.name_ar, d.day_number
      ORDER BY ws.started_at DESC
      LIMIT 20`,
      [userId]
    );
    return NextResponse.json(result.rows);
  } catch (err) {
    console.error('GET /api/sessions:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
