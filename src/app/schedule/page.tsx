'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch, basePath, haptic } from '@/lib/api';
import { ChevronLeft, Pencil, Plus, Dumbbell, Target, Footprints, Flame, Zap, type LucideIcon } from 'lucide-react';

interface Day {
  id: number;
  day_number: number;
  name_ar: string;
  description_ar: string | null;
  exercise_count: string;
}

const DAY_GRADIENTS = [
  'from-blue-600 to-blue-800',
  'from-purple-600 to-purple-800',
  'from-orange-500 to-orange-700',
  'from-green-600 to-green-800',
  'from-rose-600 to-rose-800',
  'from-cyan-600 to-cyan-800',
];
const DAY_ICONS: LucideIcon[] = [Dumbbell, Dumbbell, Target, Footprints, Flame, Zap];

export default function SchedulePage() {
  const router = useRouter();
  const [days, setDays] = useState<Day[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);

  useEffect(() => { load(); }, []);

  async function load() {
    try {
      const res = await apiFetch('/api/days');
      setDays(res.ok ? await res.json() : []);
    } finally {
      setLoading(false);
    }
  }

  async function addDay() {
    if (adding) return;
    haptic(15);
    setAdding(true);
    try {
      const res = await apiFetch('/api/days', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name_ar: 'يوم جديد' }),
      });
      if (res.ok) {
        const day = await res.json();
        router.push(`${basePath}/schedule/${day.id}`);
      } else {
        setAdding(false);
      }
    } catch {
      setAdding(false);
    }
  }

  return (
    <main className="min-h-dvh bg-black px-4 pb-8" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 16px)' }}>
      {/* Header */}
      <div className="flex items-center gap-3 mb-2 pt-2">
        <button
          onClick={() => router.push(`${basePath}/home`)}
          className="w-11 h-11 -mr-2 flex items-center justify-center active:opacity-60"
          aria-label="رجوع"
        >
          <ChevronLeft className="w-7 h-7 text-gray-400" />
        </button>
        <h1 className="text-2xl font-bold text-white flex-1">جدول التمارين</h1>
      </div>
      <p className="text-gray-500 text-sm mb-6 pr-9">عدّل أيامك وتمارينك أو أضف يوماً جديداً</p>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map(i => <div key={i} className="h-24 bg-gray-900 rounded-3xl animate-pulse" />)}
        </div>
      ) : (
        <div className="space-y-3">
          {days.map((day, idx) => {
            const DayIcon = DAY_ICONS[idx % DAY_ICONS.length];
            return (
            <button
              key={day.id}
              onClick={() => { haptic(8); router.push(`${basePath}/schedule/${day.id}`); }}
              className={`w-full bg-gradient-to-l ${DAY_GRADIENTS[idx % DAY_GRADIENTS.length]} rounded-3xl p-4 flex items-center gap-4 active:scale-[0.98] transition-transform duration-200`}
            >
              <div className="w-14 h-14 bg-white/15 rounded-2xl flex items-center justify-center flex-shrink-0">
                <DayIcon className="w-7 h-7 text-white" />
              </div>
              <div className="text-right min-w-0 flex-1">
                <span className="text-[11px] bg-black/25 text-white/80 px-2 py-0.5 rounded-full">
                  اليوم {day.day_number}
                </span>
                <h2 className="text-white font-bold text-lg mt-1 truncate">{day.name_ar}</h2>
                <p className="text-white/55 text-sm">{day.exercise_count} تمرين</p>
              </div>
              <div className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center flex-shrink-0">
                <Pencil className="w-4 h-4 text-white" />
              </div>
            </button>
            );
          })}

          {/* Add day — prominent */}
          <button
            onClick={addDay}
            disabled={adding}
            className="w-full mt-2 bg-blue-600 active:bg-blue-700 disabled:bg-gray-800 disabled:text-gray-500 text-white font-bold text-base py-4 rounded-3xl flex items-center justify-center gap-2 transition-colors duration-200"
          >
            <Plus className="w-5 h-5" />
            <span>{adding ? 'جاري الإضافة...' : 'إضافة يوم جديد'}</span>
          </button>
        </div>
      )}
    </main>
  );
}
