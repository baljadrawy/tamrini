import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ dayId: string }> }
) {
  const { dayId } = await params;

  // Get exercises grouped by sort_order (same sort_order = alternatives)
  const exercises = await pool.query(
    `SELECT 
      e.id, e.sort_order, e.name_ar, e.name_en, e.group_id, e.muscle_group,
      -- Last weight used for this exercise
      (
        SELECT es.weight_kg 
        FROM exercise_sets es
        JOIN workout_sessions ws ON ws.id = es.session_id
        WHERE es.exercise_id = e.id AND es.weight_kg IS NOT NULL
        ORDER BY es.created_at DESC LIMIT 1
      ) as last_weight,
      -- Last reps used
      (
        SELECT es.reps 
        FROM exercise_sets es
        WHERE es.exercise_id = e.id AND es.reps IS NOT NULL
        ORDER BY es.created_at DESC LIMIT 1
      ) as last_reps
    FROM exercises e
    WHERE e.day_id = $1
    ORDER BY e.sort_order, e.id`,
    [dayId]
  );

  const day = await pool.query('SELECT * FROM days WHERE id = $1', [dayId]);

  return NextResponse.json({
    day: day.rows[0],
    exercises: exercises.rows,
  });
}
