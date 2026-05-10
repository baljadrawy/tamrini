import { NextResponse } from 'next/server';
import pool from '@/lib/db';

// POST /api/sets — log a set (with optional timestamps)
export async function POST(req: Request) {
  const { session_id, exercise_id, set_number, weight_kg, reps, weight_selected_at, reps_entered_at } = await req.json();

  // Upsert: if set exists update it, else insert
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
  return NextResponse.json(result.rows[0]);
}
