'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

interface Session {
  id: number;
  started_at: string;
  finished_at: string | null;
  day_name: string;
  day_number: number;
  exercises_done: number;
  total_sets: number;
}

const DAY_COLORS: Record<number, string> = {
  1: 'bg-blue-900/40 border-blue-700/30',
  2: 'bg-purple-900/40 border-purple-700/30',
  3: 'bg-orange-900/40 border-orange-700/30',
  4: 'bg-green-900/40 border-green-700/30',
};

function formatDate(str: string) {
  return new Date(str).toLocaleDateString('ar-SA', {
    weekday: 'long', year: 'numeric', month: 'short', day: 'numeric'
  });
}

function duration(start: string, end: string | null) {
  if (!end) return null;
  const mins = Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60000);
  if (mins < 60) return `${mins} دقيقة`;
  return `${Math.floor(mins / 60)}س ${mins % 60}د`;
}

export default function HistoryPage() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/sessions')
      .then(r => r.json())
      .then(data => { setSessions(data); setLoading(false); });
  }, []);

  return (
    <main className="min-h-dvh bg-black" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 16px)' }}>
      {/* Header */}
      <div className="sticky top-0 bg-black/90 backdrop-blur-md z-10 px-4 pt-2 pb-3 border-b border-white/5">
        <div className="flex items-center gap-3">
          <Link href="/" className="w-9 h-9 flex items-center justify-center">
            <span className="text-gray-400 text-xl">‹</span>
          </Link>
          <h1 className="text-xl font-bold text-white">السجل</h1>
        </div>
      </div>

      <div className="px-4 mt-4 pb-8 space-y-3">
        {loading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-24 bg-gray-900 rounded-2xl animate-pulse" />
          ))
        ) : sessions.length === 0 ? (
          <div className="text-center py-20">
            <div className="text-5xl mb-4">🏋️</div>
            <p className="text-gray-500">لا توجد جلسات بعد</p>
            <Link href="/" className="mt-4 inline-block text-blue-400 text-sm">ابدأ أول جلسة →</Link>
          </div>
        ) : (
          sessions.map(s => (
            <div key={s.id} className={`rounded-2xl p-4 border ${DAY_COLORS[s.day_number] || 'bg-gray-900 border-gray-800'}`}>
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-semibold text-white">{s.day_name}</h3>
                  <p className="text-gray-400 text-xs mt-0.5">{formatDate(s.started_at)}</p>
                </div>
                <div className="text-right">
                  {s.finished_at && (
                    <span className="text-xs bg-green-800/30 text-green-400 px-2 py-0.5 rounded-full">
                      {duration(s.started_at, s.finished_at)}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex gap-4 mt-3 text-sm text-gray-400">
                <span>🏋️ {s.exercises_done} تمرين</span>
                <span>📊 {s.total_sets} سيت</span>
              </div>
            </div>
          ))
        )}
      </div>
    </main>
  );
}
