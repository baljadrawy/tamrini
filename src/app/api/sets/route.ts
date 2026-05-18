import { NextResponse } from 'next/server';
import pool, { getUserId } from '@/lib/db';

export async function POST(req: Request) {
  const userId = getUserId(req);
  if (!userId) return NextResponse.json({ error: 'No user' }, { status: 401 });
  try {
    const { session_id, exercise_id, set_number, weight_kg, reps, weight_selected_at, reps_entered_at } = await req.json();

    const session = await pool.query(
      `SELECT 1 FROM workout_sessions WHERE id = $1 AND user_id = $2`,
      [session_id, userId]
    );
    if (!session.rows[0]) return NextResponse.json({ error: 'Session not found' }, { status: 404 });

    let is_pr = false;
    if (weight_kg) {
      const prev = await pool.query(
        `SELECT COALESCE(MAX(es.weight_kg), 0) as max_weight
         FROM exercise_sets es
         JOIN workout_sessions ws ON ws.id = es.session_id
         WHERE es.exercise_id = $1 AND ws.user_id = $2
           AND NOT (es.session_id = $3 AND es.set_number = $4)`,
        [exercise_id, userId, session_id, set_number]
      );
      const prevMax = parseFloat(prev.rows[0].max_weight) || 0;
      const currentWeight = parseFloat(weight_kg);
      is_pr = currentWeight > prevMax;
    }

    const result = await pool.query(
      `INSERT INTO exercise_sets
        (session_id, exercise_id, set_number, weight_kg, reps, weight_selected_at, reps_entered_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (session_id, exercise_id, set_number)
       DO UPDATE SET
         weight_kg = EXCLUDED.weight_kg,
         reps = EXCLUDED.reps,
         weight_selected_at = COALESCE(exercise_sets.weight_selected_at, EXCLUDED.weight_selected_at),
         reps_entered_at = EXCLUDED.reps_entered_at
       RETURNING *`,
      [session_id, exercise_id, set_number, weight_kg, reps, weight_selected_at, reps_entered_at]
    );
    return NextResponse.json({ ...result.rows[0], is_pr });
  } catch (err) {
    console.error('POST /api/sets:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
