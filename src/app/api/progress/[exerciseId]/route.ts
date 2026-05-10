import { NextResponse } from 'next/server';
import pool from '@/lib/db';

// GET /api/progress/[exerciseId]
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ exerciseId: string }> }
) {
  const { exerciseId } = await params;
  const result = await pool.query(
    `SELECT 
      DATE(ws.started_at) as date,
      ws.started_at,
      MAX(es.weight_kg) as max_weight,
      AVG(es.weight_kg)::numeric(5,2) as avg_weight,
      SUM(es.reps) as total_reps,
      COUNT(es.id) as sets_count
    FROM exercise_sets es
    JOIN workout_sessions ws ON ws.id = es.session_id
    WHERE es.exercise_id = $1 AND es.weight_kg IS NOT NULL
    GROUP BY DATE(ws.started_at), ws.started_at
    ORDER BY ws.started_at DESC
    LIMIT 15`,
    [exerciseId]
  );

  const exercise = await pool.query(
    `SELECT name_ar, name_en FROM exercises WHERE id = $1`, [exerciseId]
  );

  return NextResponse.json({
    exercise: exercise.rows[0],
    history: result.rows,
  });
}
