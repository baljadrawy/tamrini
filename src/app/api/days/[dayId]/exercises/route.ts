import { NextResponse } from 'next/server';
import pool, { getUserId } from '@/lib/db';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ dayId: string }> }
) {
  const userId = getUserId(req);
  if (!userId) return NextResponse.json({ error: 'No user' }, { status: 401 });
  const { dayId } = await params;
  try {
    const [exercises, day] = await Promise.all([
      pool.query(
        `SELECT
          e.id, de.sort_order, e.name_ar, e.name_en, de.group_id, e.muscle_group, e.image,
          (
            SELECT es.weight_kg
            FROM exercise_sets es
            JOIN workout_sessions ws ON ws.id = es.session_id
            WHERE es.exercise_id = e.id AND ws.user_id = $2 AND es.weight_kg IS NOT NULL
            ORDER BY es.created_at DESC LIMIT 1
          ) as last_weight,
          (
            SELECT es.reps
            FROM exercise_sets es
            JOIN workout_sessions ws ON ws.id = es.session_id
            WHERE es.exercise_id = e.id AND ws.user_id = $2 AND es.reps IS NOT NULL
            ORDER BY es.created_at DESC LIMIT 1
          ) as last_reps
        FROM day_exercises de
        JOIN exercises e ON e.id = de.exercise_id
        WHERE de.day_id = $1
        ORDER BY de.sort_order, e.id`,
        [dayId, userId]
      ),
      pool.query(
        `SELECT * FROM days WHERE id = $1 AND (user_id = $2 OR user_id IS NULL)`,
        [dayId, userId]
      ),
    ]);

    if (!day.rows[0]) return NextResponse.json({ error: 'Day not found' }, { status: 404 });
    return NextResponse.json({ day: day.rows[0], exercises: exercises.rows });
  } catch (err) {
    console.error('GET /api/days/[dayId]/exercises:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
