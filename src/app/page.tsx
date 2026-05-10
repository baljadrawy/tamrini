'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface Day {
  id: number;
  day_number: number;
  name_ar: string;
  description_ar: string;
  exercise_count: number;
  last_session: string | null;
}

const DAY_ICONS = ['💪', '🏋️', '🎯', '🦵'];
const DAY_COLORS = [
  'from-blue-600 to-blue-800',
  'from-purple-600 to-purple-800',
  'from-orange-500 to-orange-700',
  'from-green-600 to-green-800',
];

function timeAgo(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diff = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (diff < 60) return 'الآن';
  if (diff < 3600) return `${Math.floor(diff / 60)} دقيقة`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} ساعة`;
  if (diff < 7 * 86400) return `${Math.floor(diff / 86400)} أيام`;
  return date.toLocaleDateString('ar-SA');
}

export default function HomePage() {
  const router = useRouter();
  const [days, setDays] = useState<Day[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/days')
      .then(r => r.json())
      .then(data => { setDays(data); setLoading(false); });
  }, []);

  async function startSession(dayId: number) {
    const res = await fetch('/api/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ day_id: dayId }),
    });
    const session = await res.json();
    router.push(`/session/${session.id}?day=${dayId}`);
  }

  return (
    <main className="min-h-dvh bg-black px-4 pb-8" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 16px)' }}>
      {/* Header */}
      <div className="flex items-center justify-between mb-8 pt-2">
        <div>
          <h1 className="text-3xl font-bold text-white">تمريني</h1>
          <p className="text-gray-500 text-sm mt-1">اختر يوم التمرين</p>
        </div>
        <Link
          href="/history"
          className="w-10 h-10 bg-gray-800 rounded-full flex items-center justify-center active:bg-gray-700 transition-colors"
        >
          <span className="text-lg">📊</span>
        </Link>
      </div>

      {/* Days Grid */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-28 bg-gray-900 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {days.map((day, idx) => (
            <button
              key={day.id}
              onClick={() => startSession(day.id)}
              className={`w-full bg-gradient-to-l ${DAY_COLORS[idx]} rounded-2xl p-5 text-right active:scale-[0.98] transition-transform duration-150`}
            >
              <div className="flex items-center justify-between">
                <div className="text-right flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs bg-black/20 text-white/80 px-2 py-0.5 rounded-full">
                      اليوم {day.day_number}
                    </span>
                  </div>
                  <h2 className="text-xl font-bold text-white mb-0.5">{day.name_ar}</h2>
                  <p className="text-white/60 text-sm">{day.exercise_count} تمرين</p>
                  {day.last_session && (
                    <p className="text-white/40 text-xs mt-1">
                      آخر جلسة: {timeAgo(day.last_session)}
                    </p>
                  )}
                </div>
                <span className="text-5xl ml-4">{DAY_ICONS[idx]}</span>
              </div>
            </button>
          ))}
        </div>
      )}
    </main>
  );
}
