import { NextResponse } from 'next/server';
import pool from '@/lib/db';

// POST /api/sessions — start new session
export async function POST(req: Request) {
  const { day_id } = await req.json();
  const result = await pool.query(
    `INSERT INTO workout_sessions (day_id, started_at) VALUES ($1, NOW()) RETURNING *`,
    [day_id]
  );
  return NextResponse.json(result.rows[0]);
}

// GET /api/sessions — recent sessions
export async function GET() {
  const result = await pool.query(
    `SELECT 
      ws.id, ws.started_at, ws.finished_at,
      d.name_ar as day_name, d.day_number,
      COUNT(DISTINCT es.exercise_id) as exercises_done,
      COUNT(es.id) as total_sets
    FROM workout_sessions ws
    JOIN days d ON d.id = ws.day_id
    LEFT JOIN exercise_sets es ON es.session_id = ws.id
    GROUP BY ws.id, d.name_ar, d.day_number
    ORDER BY ws.started_at DESC
    LIMIT 20`
  );
  return NextResponse.json(result.rows);
}
