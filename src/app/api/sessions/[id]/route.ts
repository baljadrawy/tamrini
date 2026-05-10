import { NextResponse } from 'next/server';
import pool from '@/lib/db';

// PATCH /api/sessions/[id] — finish session
export async function PATCH(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const result = await pool.query(
    `UPDATE workout_sessions SET finished_at = NOW() WHERE id = $1 RETURNING *`,
    [id]
  );
  return NextResponse.json(result.rows[0]);
}

// GET /api/sessions/[id] — get session details
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await pool.query(
    `SELECT ws.*, d.name_ar as day_name FROM workout_sessions ws JOIN days d ON d.id = ws.day_id WHERE ws.id = $1`,
    [id]
  );
  const sets = await pool.query(
    `SELECT es.*, e.name_ar, e.name_en, e.muscle_group 
     FROM exercise_sets es 
     JOIN exercises e ON e.id = es.exercise_id 
     WHERE es.session_id = $1 
     ORDER BY es.exercise_id, es.set_number`,
    [id]
  );
  return NextResponse.json({ session: session.rows[0], sets: sets.rows });
}
