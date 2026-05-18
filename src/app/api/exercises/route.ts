import { NextResponse } from 'next/server';
import pool, { getUserId } from '@/lib/db';

// Exercise catalog — all exercises, for the schedule editor picker
export async function GET(req: Request) {
  const userId = getUserId(req);
  if (!userId) return NextResponse.json({ error: 'No user' }, { status: 401 });
  try {
    const result = await pool.query(
      `SELECT DISTINCT ON (name_ar, muscle_group)
         id, name_ar, name_en, muscle_group, image
       FROM exercises
       ORDER BY name_ar, muscle_group, id`
    );
    return NextResponse.json(result.rows);
  } catch (err) {
    console.error('GET /api/exercises:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
