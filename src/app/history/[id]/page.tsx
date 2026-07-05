'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { apiFetch, basePath, haptic, exerciseImg } from '@/lib/api';
import { ChevronLeft, X, Share2, Check, Dumbbell, Trophy, Timer, TrendingUp } from 'lucide-react';

interface SetRow {
  exercise_id: number;
  set_number: number;
  weight_kg: string | null;
  reps: number | null;
  weight_selected_at: string | null;
  reps_entered_at: string | null;
  name_ar: string;
  name_en: string;
  muscle_group: string;
  image: string | null;
}

interface SessionDetail {
  id: number;
  started_at: string;
  finished_at: string | null;
  day_name: string;
}

interface PR {
  exercise_id: number;
  name_ar: string;
  weight: string;
}

interface Summary {
  total_volume: number;
  exercises_count: number;
  sets_count: number;
  prs: PR[];
}

interface ExerciseGroup {
  name_ar: string;
  name_en: string;
  sets: SetRow[];
}

function formatDate(str: string) {
  return new Date(str).toLocaleDateString('ar-SA-u-nu-latn', {
    weekday: 'long', year: 'numeric', month: 'short', day: 'numeric',
  });
}

function duration(start: string, end: string | null) {
  if (!end) return null;
  const mins = Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60000);
  if (mins < 60) return `${mins} دقيقة`;
  return `${Math.floor(mins / 60)}س ${mins % 60}د`;
}

function fmtNum(n: number): string {
  return Math.round(n).toLocaleString('ar-SA-u-nu-latn');
}

function formatTime(str: string): string {
  return new Date(str).toLocaleTimeString('ar-SA-u-nu-latn', {
    hour: '2-digit', minute: '2-digit',
  });
}

function exerciseTimeRange(sets: SetRow[]): { start: string; end: string } | null {
  const starts = sets
    .map(s => s.weight_selected_at || s.reps_entered_at)
    .filter((t): t is string => !!t)
    .map(t => new Date(t).getTime());
  const ends = sets
    .map(s => s.reps_entered_at)
    .filter((t): t is string => !!t)
    .map(t => new Date(t).getTime());
  if (!starts.length || !ends.length) return null;
  return {
    start: formatTime(new Date(Math.min(...starts)).toISOString()),
    end: formatTime(new Date(Math.max(...ends)).toISOString()),
  };
}

function formatShareText(
  session: SessionDetail,
  groups: ExerciseGroup[],
  summary: Summary | null
): string {
  const date = new Date(session.started_at).toLocaleDateString('ar-SA-u-nu-latn', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });
  const dur = duration(session.started_at, session.finished_at);
  const lines: string[] = [];
  lines.push(`🏋️ ${session.day_name} — ${date}`);
  if (dur) lines.push(`⏱️ ${dur}`);
  lines.push('');

  groups.forEach((g, idx) => {
    lines.push(`${idx + 1}. ${g.name_ar} (${g.name_en})`);
    const setStrs = g.sets
      .filter(s => s.weight_kg || s.reps)
      .map(s => {
        const w = s.weight_kg ? `${s.weight_kg}` : '—';
        const r = s.reps ?? '—';
        return `${w}×${r}`;
      });
    if (setStrs.length) lines.push(`   ${setStrs.join(' / ')} كغ`);
    lines.push('');
  });

  if (summary) {
    lines.push(`📊 ${summary.exercises_count} تمرين · ${summary.sets_count} سيت · ${fmtNum(summary.total_volume)} كغ حجم`);
    if (summary.prs.length) {
      const prList = summary.prs.map(p => `${p.name_ar} ${p.weight} كغ`).join(' · ');
      lines.push(`🏆 أرقام قياسية: ${prList}`);
    }
  }

  return lines.join('\n').trim();
}

export default function SessionDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const fromSession = searchParams.get('from') === 'session';

  const [session, setSession] = useState<SessionDetail | null>(null);
  const [groups, setGroups] = useState<ExerciseGroup[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [copied, setCopied] = useState(false);
  const [zoomImage, setZoomImage] = useState<{ src: string; alt: string } | null>(null);

  async function shareSession() {
    if (!session) return;
    haptic(15);
    const text = formatShareText(session, groups, summary);
    const nav = typeof navigator !== 'undefined' ? navigator : null;
    if (!nav) return;

    if (nav.share) {
      try {
        await nav.share({ text });
        return;
      } catch {
        // user cancelled or share failed — fall through to clipboard
      }
    }

    if (nav.clipboard) {
      try {
        await nav.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {
        // clipboard blocked
      }
    }
  }

  useEffect(() => {
    apiFetch(`/api/sessions/${id}`)
      .then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(({ session, sets, summary }: { session: SessionDetail; sets: SetRow[]; summary: Summary }) => {
        setSession(session);
        setSummary(summary);
        const map = new Map<number, ExerciseGroup>();
        sets.forEach(s => {
          if (!map.has(s.exercise_id)) {
            map.set(s.exercise_id, { name_ar: s.name_ar, name_en: s.name_en, sets: [] });
          }
          map.get(s.exercise_id)!.sets.push(s);
        });
        setGroups(Array.from(map.values()));
        setLoading(false);
      })
      .catch(() => { setError(true); setLoading(false); });
  }, [id]);

  if (loading) {
    return (
      <main className="min-h-dvh bg-black px-4" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 16px)' }}>
        <div className="h-12 bg-gray-900 rounded-xl animate-pulse mb-4" />
        <div className="h-32 bg-gray-900 rounded-2xl animate-pulse mb-4" />
        <div className="space-y-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-32 bg-gray-900 rounded-2xl animate-pulse" />
          ))}
        </div>
      </main>
    );
  }

  if (error || !session) {
    return (
      <div className="min-h-dvh bg-black flex flex-col items-center justify-center gap-4">
        <p className="text-gray-500">تعذر تحميل الجلسة</p>
        <button onClick={() => router.back()} className="text-blue-400 text-sm">رجوع</button>
      </div>
    );
  }

  const dur = duration(session.started_at, session.finished_at);

  return (
    <main className="min-h-dvh bg-black pb-8" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 16px)' }}>
      {/* Header */}
      <div className="sticky top-0 bg-black/90 backdrop-blur-md z-10 px-4 pt-2 pb-3 border-b border-white/5">
        <div className="flex items-center gap-3">
          <Link
            href={fromSession ? `${basePath}/home` : `${basePath}/history`}
            className="w-11 h-11 -mr-2 flex items-center justify-center active:opacity-60"
          >
            {fromSession
              ? <X className="w-6 h-6 text-gray-400" />
              : <ChevronLeft className="w-7 h-7 text-gray-400" />}
          </Link>
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-bold text-white truncate">{session.day_name}</h1>
            <p className="text-gray-500 text-xs mt-0.5">{formatDate(session.started_at)}{dur ? ` · ${dur}` : ''}</p>
          </div>
          <button
            onClick={shareSession}
            aria-label="مشاركة"
            className="w-11 h-11 -ml-2 flex items-center justify-center active:opacity-60 relative"
          >
            {copied
              ? <Check className="w-5 h-5 text-green-400" />
              : <Share2 className="w-5 h-5 text-gray-200" />}
            {copied && (
              <span className="absolute -bottom-1 right-1/2 translate-x-1/2 text-[10px] text-green-400 whitespace-nowrap">
                تم النسخ
              </span>
            )}
          </button>
        </div>
      </div>

      <div className="px-4 mt-4 space-y-4">
        {/* Success banner — only when coming from session */}
        {fromSession && (
          <div className="bg-green-900/25 border border-green-700/40 rounded-2xl p-4 text-center">
            <Dumbbell className="w-9 h-9 mx-auto mb-2 text-green-400" />
            <p className="text-green-400 font-bold text-lg">أحسنت! تمت الجلسة</p>
          </div>
        )}

        {/* Summary */}
        {summary && (
          <div className="bg-gray-900 rounded-2xl p-4 space-y-3">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div>
                <p className="text-2xl font-bold text-white">{fmtNum(summary.total_volume)}</p>
                <p className="text-gray-500 text-xs mt-1">كغ حجم كلي</p>
              </div>
              <div className="border-x border-white/5">
                <p className="text-2xl font-bold text-white">{fmtNum(summary.exercises_count)}</p>
                <p className="text-gray-500 text-xs mt-1">تمرين</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-white">{fmtNum(summary.sets_count)}</p>
                <p className="text-gray-500 text-xs mt-1">سيت</p>
              </div>
            </div>
            {summary.prs.length > 0 && (
              <div className="border-t border-white/5 pt-3 mt-3">
                <p className="text-yellow-500 text-sm font-semibold mb-2 flex items-center gap-1.5"><Trophy className="w-4 h-4" /> أرقام قياسية جديدة</p>
                <div className="space-y-1.5">
                  {summary.prs.map(pr => (
                    <div key={pr.exercise_id} className="flex justify-between items-center text-sm">
                      <span className="text-white">{pr.name_ar}</span>
                      <span className="text-yellow-400 font-bold">{pr.weight} كغ</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Exercises */}
        {groups.length === 0 ? (
          <p className="text-center text-gray-500 py-16">لا توجد سيتات مسجلة</p>
        ) : (
          groups.map((g, i) => {
            const range = exerciseTimeRange(g.sets);
            return (
            <div key={i} className="bg-gray-900 rounded-2xl overflow-hidden">
              <div className="px-4 pt-4 pb-2 border-b border-white/5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {g.sets[0]?.image && (
                    <div
                    onClick={() => { haptic(8); setZoomImage({ src: exerciseImg(g.sets[0].image!), alt: g.name_en }); }}
                    className="w-12 h-12 rounded-lg overflow-hidden flex-shrink-0 bg-white active:scale-95 transition-transform duration-200">
                      <img src={exerciseImg(g.sets[0].image!)} alt={g.name_en} className="w-full h-full object-contain p-1" />
                    </div>
                  )}
                  <div>
                    <h3 className="font-semibold text-white text-sm">{g.name_ar}</h3>
                    <p className="text-gray-500 text-xs">{g.name_en}</p>
                    {range && (
                      <p className="text-gray-500 text-xs mt-0.5 tabular-nums flex items-center gap-1.5">
                        <Timer className="w-3.5 h-3.5" /> {range.start} ← {range.end}
                      </p>
                    )}
                  </div>
                </div>
                <Link
                  href={`${basePath}/progress/${g.sets[0].exercise_id}`}
                  className="text-xs text-blue-400 active:text-blue-300 min-h-11 px-3 flex items-center gap-1.5"
                >
                  التقدم <TrendingUp className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="px-4 py-3 space-y-2">
                <div className="grid grid-cols-[2rem_1fr_1fr] gap-2 text-xs text-gray-600 mb-1">
                  <div>#</div>
                  <div className="text-center">وزن</div>
                  <div className="text-center">عدات</div>
                </div>
                {g.sets.map(s => (
                  <div key={s.set_number} className="grid grid-cols-[2rem_1fr_1fr] gap-2 text-sm">
                    <div className="text-gray-600">{s.set_number}</div>
                    <div className="text-center text-white">{s.weight_kg ? `${s.weight_kg} كغ` : '—'}</div>
                    <div className="text-center text-white">{s.reps ?? '—'}</div>
                  </div>
                ))}
              </div>
            </div>
            );
          })
        )}
      </div>

      {/* Image lightbox */}
      {zoomImage && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setZoomImage(null)}
        >
          <img
            src={zoomImage.src}
            alt={zoomImage.alt}
            className="max-w-full max-h-full rounded-2xl bg-white"
            onClick={e => e.stopPropagation()}
          />
          <button
            onClick={() => setZoomImage(null)}
            aria-label="إغلاق"
            className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/10 backdrop-blur flex items-center justify-center text-white active:bg-white/20"
            style={{ top: 'calc(env(safe-area-inset-top) + 16px)' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      )}
    </main>
  );
}
