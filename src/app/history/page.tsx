'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch, basePath } from '@/lib/api';
import { ChevronLeft, Dumbbell, BarChart3, Scale, ArrowLeft } from 'lucide-react';

interface Session {
  id: number;
  started_at: string;
  finished_at: string | null;
  day_name: string;
  day_number: number;
  exercises_done: number;
  total_sets: number;
  total_volume: string;
}

function fmtVolume(v: string | number): string {
  const n = typeof v === 'string' ? parseFloat(v) : v;
  return Math.round(n).toLocaleString('ar-SA-u-nu-latn');
}

const DAY_COLORS: Record<number, string> = {
  1: 'bg-blue-900/40 border-blue-700/30',
  2: 'bg-purple-900/40 border-purple-700/30',
  3: 'bg-orange-900/40 border-orange-700/30',
  4: 'bg-green-900/40 border-green-700/30',
};

function formatDate(str: string) {
  return new Date(str).toLocaleDateString('ar-SA-u-nu-latn', {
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
  const [error, setError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    setLoading(true);
    setError(false);
    apiFetch('/api/sessions')
      .then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(data => { setSessions(data); setLoading(false); })
      .catch(() => { setError(true); setLoading(false); });
  }, [retryKey]);

  return (
    <main className="min-h-dvh bg-black" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 16px)' }}>
      {/* Header */}
      <div className="sticky top-0 bg-black/90 backdrop-blur-md z-10 px-4 pt-2 pb-3 border-b border-white/5">
        <div className="flex items-center gap-3">
          <Link href={`${basePath}/home`} className="w-11 h-11 -mr-2 flex items-center justify-center active:opacity-60">
            <ChevronLeft className="w-7 h-7 text-gray-400" />
          </Link>
          <h1 className="text-xl font-bold text-white">السجل</h1>
        </div>
      </div>

      <div className="px-4 mt-4 pb-8 space-y-3">
        {error ? (
          <div className="text-center py-20">
            <p className="text-gray-500 mb-4">تعذر تحميل السجل</p>
            <button onClick={() => setRetryKey(k => k + 1)} className="text-blue-400 text-sm">
              إعادة المحاولة
            </button>
          </div>
        ) : loading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-24 bg-gray-900 rounded-2xl animate-pulse" />
          ))
        ) : sessions.length === 0 ? (
          <div className="text-center py-20">
            <Dumbbell className="w-12 h-12 mx-auto mb-4 text-gray-700" />
            <p className="text-gray-500">لا توجد جلسات بعد</p>
            <Link href={`${basePath}/home`} className="mt-4 inline-flex items-center gap-1.5 text-blue-400 text-sm">ابدأ أول جلسة <ArrowLeft className="w-4 h-4" /></Link>
          </div>
        ) : (
          sessions.map(s => (
            <Link key={s.id} href={`${basePath}/history/${s.id}`} className={`block rounded-2xl p-4 border active:opacity-70 transition-opacity duration-200 ${DAY_COLORS[s.day_number] || 'bg-gray-900 border-gray-800'}`}>
              <div className="flex justify-between items-start">
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-white">{s.day_name}</h3>
                  <p className="text-gray-400 text-xs mt-0.5">{formatDate(s.started_at)}</p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {s.finished_at ? (
                    <span className="text-xs bg-green-800/30 text-green-400 px-2 py-0.5 rounded-full">
                      {duration(s.started_at, s.finished_at)}
                    </span>
                  ) : (
                    <span className="text-xs bg-yellow-800/30 text-yellow-500 px-2 py-0.5 rounded-full">لم تكتمل</span>
                  )}
                  <ChevronLeft className="w-5 h-5 text-gray-600" />
                </div>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-sm text-gray-400">
                <span className="flex items-center gap-1.5"><Dumbbell className="w-4 h-4" /> {s.exercises_done} تمرين</span>
                <span className="flex items-center gap-1.5"><BarChart3 className="w-4 h-4" /> {s.total_sets} سيت</span>
                {parseFloat(s.total_volume) > 0 && (
                  <span className="text-white font-medium flex items-center gap-1.5"><Scale className="w-4 h-4" /> {fmtVolume(s.total_volume)} كغ</span>
                )}
              </div>
            </Link>
          ))
        )}
      </div>
    </main>
  );
}
