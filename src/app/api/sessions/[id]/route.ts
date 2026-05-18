import { NextResponse } from 'next/server';
import pool, { getUserId } from '@/lib/db';

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = getUserId(req);
  if (!userId) return NextResponse.json({ error: 'No user' }, { status: 401 });
  const { id } = await params;
  try {
    let setCount: number | null = null;
    try {
      const body = await req.json();
      if (body && (body.set_count === 3 || body.set_count === 4)) setCount = body.set_count;
    } catch {
      // no body — treat as a finish request
    }

    const result = setCount
      ? await pool.query(
          `UPDATE workout_sessions SET set_count = $3 WHERE id = $1 AND user_id = $2 RETURNING *`,
          [id, userId, setCount]
        )
      : await pool.query(
          `UPDATE workout_sessions SET finished_at = NOW() WHERE id = $1 AND user_id = $2 RETURNING *`,
          [id, userId]
        );
    if (!result.rows[0]) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(result.rows[0]);
  } catch (err) {
    console.error('PATCH /api/sessions/[id]:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = getUserId(req);
  if (!userId) return NextResponse.json({ error: 'No user' }, { status: 401 });
  const { id } = await params;
  try {
    const [session, sets, prs] = await Promise.all([
      pool.query(
        `SELECT ws.*, d.name_ar as day_name FROM workout_sessions ws JOIN days d ON d.id = ws.day_id WHERE ws.id = $1 AND ws.user_id = $2`,
        [id, userId]
      ),
      pool.query(
        `SELECT es.*, e.name_ar, e.name_en, e.muscle_group, e.image
         FROM exercise_sets es
         JOIN exercises e ON e.id = es.exercise_id
         JOIN workout_sessions ws ON ws.id = es.session_id
         WHERE es.session_id = $1 AND ws.user_id = $2
         ORDER BY es.exercise_id, es.set_number`,
        [id, userId]
      ),
      pool.query(
        `WITH session_max AS (
          SELECT es.exercise_id, MAX(es.weight_kg) as session_max
          FROM exercise_sets es
          JOIN workout_sessions ws ON ws.id = es.session_id
          WHERE es.session_id = $1 AND ws.user_id = $2 AND es.weight_kg IS NOT NULL
          GROUP BY es.exercise_id
        ),
        prev_max AS (
          SELECT es.exercise_id, MAX(es.weight_kg) as prev_max
          FROM exercise_sets es
          JOIN workout_sessions ws ON ws.id = es.session_id
          WHERE ws.id != $1 AND ws.user_id = $2
            AND ws.started_at < (SELECT started_at FROM workout_sessions WHERE id = $1)
            AND es.weight_kg IS NOT NULL
          GROUP BY es.exercise_id
        )
        SELECT sm.exercise_id, e.name_ar, sm.session_max::numeric(6,2) as weight
        FROM session_max sm
        JOIN exercises e ON e.id = sm.exercise_id
        LEFT JOIN prev_max pm ON pm.exercise_id = sm.exercise_id
        WHERE sm.session_max > COALESCE(pm.prev_max, 0)
        ORDER BY sm.session_max DESC`,
        [id, userId]
      ),
    ]);

    if (!session.rows[0]) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const total_volume = sets.rows.reduce((sum, s) => {
      const w = parseFloat(s.weight_kg) || 0;
      const r = parseInt(s.reps) || 0;
      return sum + w * r;
    }, 0);

    return NextResponse.json({
      session: session.rows[0],
      sets: sets.rows,
      summary: {
        total_volume,
        exercises_count: new Set(sets.rows.map(s => s.exercise_id)).size,
        sets_count: sets.rows.length,
        prs: prs.rows,
      },
    });
  } catch (err) {
    console.error('GET /api/sessions/[id]:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
