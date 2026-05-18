import { NextResponse } from 'next/server';
import pool, { getUserId } from '@/lib/db';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ exerciseId: string }> }
) {
  const userId = getUserId(req);
  if (!userId) return NextResponse.json({ error: 'No user' }, { status: 401 });
  const { exerciseId } = await params;
  try {
    const [history, exercise, best] = await Promise.all([
      pool.query(
        `SELECT
          DATE(ws.started_at) as date,
          ws.started_at,
          MAX(es.weight_kg) as max_weight,
          AVG(es.weight_kg)::numeric(5,2) as avg_weight,
          SUM(es.reps) as total_reps,
          COUNT(es.id) as sets_count,
          MAX(es.weight_kg * (36.0 / NULLIF(37 - LEAST(es.reps, 10), 0)))::numeric(6,2) as session_1rm
        FROM exercise_sets es
        JOIN workout_sessions ws ON ws.id = es.session_id
        WHERE es.exercise_id = $1 AND ws.user_id = $2 AND es.weight_kg IS NOT NULL
        GROUP BY DATE(ws.started_at), ws.started_at
        ORDER BY ws.started_at DESC
        LIMIT 15`,
        [exerciseId, userId]
      ),
      pool.query(
        `SELECT name_ar, name_en, image FROM exercises WHERE id = $1`,
        [exerciseId]
      ),
      pool.query(
        `SELECT
          MAX(es.weight_kg)::numeric(6,2) as best_weight,
          MAX(es.weight_kg * (36.0 / NULLIF(37 - LEAST(es.reps, 10), 0)))::numeric(6,2) as best_1rm
         FROM exercise_sets es
         JOIN workout_sessions ws ON ws.id = es.session_id
         WHERE es.exercise_id = $1 AND ws.user_id = $2 AND es.weight_kg IS NOT NULL AND es.reps IS NOT NULL AND es.reps > 0`,
        [exerciseId, userId]
      ),
    ]);
    return NextResponse.json({
      exercise: exercise.rows[0],
      history: history.rows,
      best: best.rows[0] || { best_weight: null, best_1rm: null },
    });
  } catch (err) {
    console.error('GET /api/progress/[exerciseId]:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
