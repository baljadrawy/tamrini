import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET() {
  const result = await pool.query(
    `SELECT 
      d.id, d.day_number, d.name_ar, d.description_ar,
      COUNT(DISTINCT e.id) as exercise_count,
      (SELECT started_at FROM workout_sessions WHERE day_id = d.id ORDER BY started_at DESC LIMIT 1) as last_session
    FROM days d
    LEFT JOIN exercises e ON e.day_id = d.id
    GROUP BY d.id
    ORDER BY d.day_number`
  );
  return NextResponse.json(result.rows);
}
