'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { ChevronLeft, TrendingUp, Trophy, Dumbbell } from 'lucide-react';

interface ProgressEntry {
  date: string;
  started_at: string;
  max_weight: string;
  avg_weight: string;
  total_reps: number;
  sets_count: number;
}

interface Exercise {
  name_ar: string;
  name_en: string;
}

interface Best {
  best_weight: string | null;
  best_1rm: string | null;
}

function formatDate(str: string) {
  return new Date(str).toLocaleDateString('ar-SA-u-nu-latn', {
    weekday: 'short', month: 'short', day: 'numeric',
  });
}

export default function ProgressPage() {
  const { exerciseId } = useParams();
  const router = useRouter();
  const [exercise, setExercise] = useState<Exercise | null>(null);
  const [history, setHistory] = useState<ProgressEntry[]>([]);
  const [best, setBest] = useState<Best | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    apiFetch(`/api/progress/${exerciseId}`)
      .then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(data => {
        setExercise(data.exercise);
        setHistory(data.history);
        setBest(data.best);
        setLoading(false);
      })
      .catch(() => { setError(true); setLoading(false); });
  }, [exerciseId]);

  if (loading) {
    return (
      <main className="min-h-dvh bg-black px-4" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 16px)' }}>
        <div className="h-12 bg-gray-900 rounded-xl animate-pulse mb-4" />
        <div className="h-24 bg-gray-900 rounded-2xl animate-pulse mb-6" />
        <div className="space-y-3">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-24 bg-gray-900 rounded-2xl animate-pulse" />
          ))}
        </div>
      </main>
    );
  }

  if (error || !exercise) {
    return (
      <div className="min-h-dvh bg-black flex flex-col items-center justify-center gap-4">
        <p className="text-gray-500">تعذر تحميل البيانات</p>
        <button onClick={() => router.back()} className="text-blue-400 text-sm">رجوع</button>
      </div>
    );
  }

  const maxWeight = history.length
    ? Math.max(...history.map(h => parseFloat(h.max_weight) || 0))
    : 0;

  return (
    <main className="min-h-dvh bg-black pb-8" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 16px)' }}>
      {/* Header */}
      <div className="sticky top-0 bg-black/90 backdrop-blur-md z-10 px-4 pt-2 pb-3 border-b border-white/5">
        <div className="flex items-center gap-3">
          <button onClick={() => router.back()} className="w-11 h-11 -mr-2 flex items-center justify-center active:opacity-60" aria-label="رجوع">
            <ChevronLeft className="w-7 h-7 text-gray-400" />
          </button>
          <div>
            <h1 className="text-lg font-bold text-white">{exercise.name_ar}</h1>
            <p className="text-gray-500 text-xs mt-0.5">{exercise.name_en}</p>
          </div>
        </div>
      </div>

      <div className="px-4 mt-4">
        {history.length === 0 ? (
          <div className="text-center py-20">
            <TrendingUp className="w-12 h-12 mx-auto mb-4 text-gray-700" />
            <p className="text-gray-500">لا توجد بيانات بعد</p>
            <p className="text-gray-600 text-xs mt-2">سجّل أول جلسة لتظهر هنا</p>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Best records */}
            <div className="grid grid-cols-2 gap-3 mb-6">
              <div className="bg-blue-900/20 border border-blue-700/30 rounded-2xl p-4">
                <p className="text-blue-400 text-xs mb-1 flex items-center gap-1"><Trophy className="w-3.5 h-3.5" /> أفضل وزن</p>
                <p className="text-white text-3xl font-bold">
                  {best?.best_weight ?? maxWeight}
                  <span className="text-base text-gray-400 mr-1">كغ</span>
                </p>
              </div>
              <div className="bg-purple-900/20 border border-purple-700/30 rounded-2xl p-4">
                <p className="text-purple-400 text-xs mb-1 flex items-center gap-1"><Dumbbell className="w-3.5 h-3.5" /> 1RM المقدّر</p>
                <p className="text-white text-3xl font-bold">
                  {best?.best_1rm ? Math.round(parseFloat(best.best_1rm)) : '—'}
                  <span className="text-base text-gray-400 mr-1">كغ</span>
                </p>
              </div>
            </div>

            {/* History list */}
            {history.map((h, i) => {
              const weight = parseFloat(h.max_weight) || 0;
              const barWidth = maxWeight > 0 ? Math.round((weight / maxWeight) * 100) : 0;
              return (
                <div key={i} className="bg-gray-900 rounded-2xl p-4">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-gray-400 text-sm">{formatDate(h.started_at)}</span>
                    <span className="text-white font-bold">{h.max_weight} كغ</span>
                  </div>
                  <div className="h-1.5 bg-gray-800 rounded-full overflow-hidden mb-2">
                    <div
                      className="h-full bg-blue-500 rounded-full transition-all duration-200"
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                  <div className="flex gap-4 text-xs text-gray-500">
                    <span>{h.sets_count} سيتات</span>
                    <span>{h.total_reps} عدة إجمالي</span>
                    <span>متوسط {h.avg_weight} كغ</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
