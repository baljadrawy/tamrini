import { NextResponse } from 'next/server';
import pool, { getUserId } from '@/lib/db';

async function ownsDay(dayId: string, userId: number): Promise<boolean> {
  const r = await pool.query('SELECT 1 FROM days WHERE id = $1 AND user_id = $2', [dayId, userId]);
  return r.rows.length > 0;
}

// Update day name/description and/or its exercise slots.
// Body: { name_ar?, description_ar?, slots?: number[][] }
// slots = ordered array of slots; each slot is an array of exercise ids (>1 = alternatives)
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ dayId: string }> }
) {
  const userId = getUserId(req);
  if (!userId) return NextResponse.json({ error: 'No user' }, { status: 401 });
  const { dayId } = await params;
  if (!(await ownsDay(dayId, userId))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const client = await pool.connect();
  try {
    const body = await req.json();
    await client.query('BEGIN');

    if (typeof body.name_ar === 'string') {
      const name = body.name_ar.trim();
      if (!name || name.length > 100) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'Invalid name' }, { status: 400 });
      }
      await client.query('UPDATE days SET name_ar = $1 WHERE id = $2', [name, dayId]);
    }

    if (typeof body.description_ar === 'string') {
      await client.query('UPDATE days SET description_ar = $1 WHERE id = $2',
        [body.description_ar.trim() || null, dayId]);
    }

    if (Array.isArray(body.slots)) {
      const slots: number[][] = body.slots;
      await client.query('DELETE FROM day_exercises WHERE day_id = $1', [dayId]);
      let sortOrder = 1;
      for (const slot of slots) {
        if (!Array.isArray(slot) || slot.length === 0) continue;
        for (const exId of slot) {
          if (typeof exId !== 'number') continue;
          await client.query(
            `INSERT INTO day_exercises (day_id, exercise_id, sort_order, group_id)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (day_id, exercise_id) DO UPDATE SET sort_order = $3, group_id = $4`,
            [dayId, exId, sortOrder, slot.length > 1 ? sortOrder : null]
          );
        }
        sortOrder++;
      }
    }

    await client.query('COMMIT');
    return NextResponse.json({ ok: true });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('PATCH /api/days/[dayId]:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  } finally {
    client.release();
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ dayId: string }> }
) {
  const userId = getUserId(req);
  if (!userId) return NextResponse.json({ error: 'No user' }, { status: 401 });
  const { dayId } = await params;
  if (!(await ownsDay(dayId, userId))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  try {
    const sessions = await pool.query(
      'SELECT 1 FROM workout_sessions WHERE day_id = $1 LIMIT 1',
      [dayId]
    );
    if (sessions.rows.length > 0) {
      return NextResponse.json({ error: 'has_sessions' }, { status: 409 });
    }
    await pool.query('DELETE FROM day_exercises WHERE day_id = $1', [dayId]);
    await pool.query('DELETE FROM days WHERE id = $1', [dayId]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/days/[dayId]:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
