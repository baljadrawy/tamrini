import { NextResponse } from 'next/server';
import pool, { getUserId } from '@/lib/db';
import { generateSalt, hashPin } from '@/lib/pin';

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = getUserId(req);
  if (!userId) return NextResponse.json({ error: 'No user' }, { status: 401 });
  const { id } = await params;
  if (Number(id) !== userId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  try {
    const body = await req.json();
    const updates: string[] = [];
    const values: unknown[] = [];

    if (typeof body.set_count === 'number') {
      if (body.set_count < 1 || body.set_count > 4) {
        return NextResponse.json({ error: 'Invalid set_count' }, { status: 400 });
      }
      values.push(body.set_count);
      updates.push(`set_count = $${values.length}`);
    }

    if (typeof body.pin === 'string' && /^\d{4}$/.test(body.pin)) {
      const salt = generateSalt();
      const hash = hashPin(body.pin, salt);
      values.push(hash);
      updates.push(`pin_hash = $${values.length}`);
      values.push(salt);
      updates.push(`pin_salt = $${values.length}`);
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });
    }

    values.push(userId);
    const result = await pool.query(
      `UPDATE users SET ${updates.join(', ')} WHERE id = $${values.length}
       RETURNING id, name, color, set_count, (pin_hash IS NOT NULL) as has_pin`,
      values
    );
    return NextResponse.json(result.rows[0]);
  } catch (err) {
    console.error('PATCH /api/users/[id]:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
