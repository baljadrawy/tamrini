'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { apiFetch, basePath, clearSession, getCurrentUserId, consumeNewUserFlag, haptic } from '@/lib/api';
import { colorClass } from '@/components/UserGate';
import {
  BarChart3, Settings, Info, PartyPopper, Pencil, CalendarDays, ArrowLeft,
  Dumbbell, Target, Footprints, type LucideIcon,
} from 'lucide-react';

interface User { id: number; name: string; color: string }

interface Day {
  id: number;
  day_number: number;
  name_ar: string;
  description_ar: string;
  exercise_count: number;
  last_session: string | null;
}

interface OpenSession {
  id: number;
  day_id: number;
  day_name: string;
  started_at: string;
}

const DAY_ICONS: LucideIcon[] = [Dumbbell, Dumbbell, Target, Footprints];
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
  return date.toLocaleDateString('ar-SA-u-nu-latn');
}

export default function HomePage() {
  const router = useRouter();
  const [days, setDays] = useState<Day[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [openSession, setOpenSession] = useState<OpenSession | null>(null);
  const [openByDay, setOpenByDay] = useState<Record<number, OpenSession>>({});
  const [me, setMe] = useState<User | null>(null);
  const [showSwitch, setShowSwitch] = useState(false);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [showWelcome, setShowWelcome] = useState(false);

  useEffect(() => { setShowWelcome(consumeNewUserFlag()); }, []);

  useEffect(() => {
    setLoading(true);
    setError(false);
    Promise.all([
      apiFetch('/api/days').then(r => { if (!r.ok) throw new Error(); return r.json(); }),
      apiFetch('/api/sessions').then(r => r.ok ? r.json() : []),
      fetch(`${basePath}/api/users`).then(r => r.ok ? r.json() : []),
    ])
      .then(([daysData, sessionsData, usersData]) => {
        setDays(daysData);
        const openSessions: Record<number, OpenSession> = {};
        sessionsData
          .filter((s: OpenSession & { finished_at: string | null; total_sets: number }) =>
            !s.finished_at && s.total_sets > 0)
          .forEach((s: OpenSession) => { openSessions[s.day_id] = s; });
        setOpenByDay(openSessions);
        const open = Object.values(openSessions)[0] ?? null;
        setOpenSession(open ?? null);
        setAllUsers(usersData);
        const id = getCurrentUserId();
        setMe(usersData.find((u: User) => u.id === id) ?? null);
        setLoading(false);
      })
      .catch(() => { setError(true); setLoading(false); });
  }, [retryKey]);

  function switchUser(u: User) {
    if (u.id === me?.id) { setShowSwitch(false); return; }
    haptic(15);
    // Log out — UserGate will require the target account's PIN
    clearSession();
    window.location.reload();
  }

  function startSession(dayId: number) {
    const existing = openByDay[dayId];
    if (existing) {
      router.push(`${basePath}/session/${existing.id}?day=${dayId}`);
    } else {
      router.push(`${basePath}/session/new?day=${dayId}`);
    }
  }

  return (
    <main className="min-h-dvh bg-black px-4 pb-8" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 16px)' }}>
      {/* Header */}
      <div className="flex items-center justify-between mb-8 pt-2 gap-3">
        <div className="min-w-0">
          <h1 className="text-3xl font-bold text-white">تمريني</h1>
          {me && <p className="text-gray-500 text-sm mt-1 truncate">أهلاً، {me.name}</p>}
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <Link
            href={`${basePath}/history`}
            aria-label="السجل"
            className="w-11 h-11 bg-gray-800 rounded-full flex items-center justify-center active:bg-gray-700 transition-colors duration-200"
          >
            <BarChart3 className="w-5 h-5 text-gray-200" />
          </Link>
          {me && (
            <button
              onClick={() => { haptic(8); setShowSwitch(true); }}
              aria-label="تبديل المستخدم"
              className={`w-11 h-11 bg-gradient-to-br ${colorClass(me.color)} rounded-full flex items-center justify-center text-white font-bold text-lg active:scale-95 transition-transform duration-200`}
            >
              {me.name.charAt(0)}
            </button>
          )}
        </div>
      </div>

      {/* Switch user sheet */}
      {showSwitch && (
        <div
          className="fixed inset-0 z-30 bg-black/70 backdrop-blur-sm flex items-end"
          onClick={() => setShowSwitch(false)}
        >
          <div
            className="w-full bg-gray-950 rounded-t-3xl p-4 pb-8 border-t border-white/10"
            style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 24px)' }}
            onClick={e => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-gray-700 rounded-full mx-auto mb-4" />
            <h2 className="text-white font-bold text-lg mb-4 text-center">تبديل المستخدم</h2>
            <div className="space-y-2">
              {allUsers.map(u => (
                <button
                  key={u.id}
                  onClick={() => switchUser(u)}
                  className={`w-full rounded-2xl p-3 flex items-center gap-3 transition-colors duration-200 ${u.id === me?.id ? 'bg-gray-800' : 'bg-gray-900 active:bg-gray-800'}`}
                >
                  <div className={`w-10 h-10 rounded-full bg-gradient-to-br ${colorClass(u.color)} flex items-center justify-center text-white font-bold`}>
                    {u.name.charAt(0)}
                  </div>
                  <span className="text-white flex-1 text-right">{u.name}</span>
                  {u.id === me?.id && <span className="text-blue-400 text-sm">الحالي</span>}
                </button>
              ))}
              <button
                onClick={() => { clearSession(); window.location.reload(); }}
                className="w-full bg-gray-900 active:bg-gray-800 text-blue-400 font-medium py-3 rounded-2xl mt-4 transition-colors duration-200"
              >
                + إضافة مستخدم جديد
              </button>
              <button
                onClick={() => { haptic(8); setShowSwitch(false); router.push(`${basePath}/settings`); }}
                className="w-full bg-gray-900 active:bg-gray-800 text-gray-400 font-medium py-3 rounded-2xl flex items-center justify-center gap-2 transition-colors duration-200"
              >
                <Settings className="w-4 h-4" />
                <span>الإعدادات</span>
              </button>
              <button
                onClick={() => { haptic(8); setShowSwitch(false); router.push(basePath || '/'); }}
                className="w-full bg-gray-900 active:bg-gray-800 text-gray-400 font-medium py-3 rounded-2xl flex items-center justify-center gap-2 transition-colors duration-200"
              >
                <Info className="w-4 h-4" />
                <span>عن التطبيق</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Welcome sheet — shown once after signup */}
      {showWelcome && (
        <div className="fixed inset-0 z-40 bg-black/80 backdrop-blur-sm flex items-end">
          <div
            className="w-full bg-gray-950 rounded-t-3xl p-6 border-t border-white/10"
            style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 24px)' }}
          >
            <div className="w-10 h-1 bg-gray-700 rounded-full mx-auto mb-5" />
            <div className="text-center mb-5">
              <PartyPopper className="w-12 h-12 mx-auto mb-3 text-blue-500" />
              <h2 className="text-white font-bold text-xl mb-2">أهلاً بك في تمريني</h2>
              <p className="text-gray-400 text-sm leading-relaxed">
                جهّزنا لك جدولاً من 4 أيام تمارين جاهزة.
                <br />
                يمكنك تعديله بالكامل — أضِف، احذف، أو رتّب التمارين كما تحب.
              </p>
            </div>
            <button
              onClick={() => { haptic(8); setShowWelcome(false); router.push(`${basePath}/schedule`); }}
              className="w-full bg-blue-600 active:bg-blue-700 text-white font-bold py-4 rounded-2xl mb-2 transition-colors duration-200"
            >
              تخصيص جدولي
            </button>
            <button
              onClick={() => { haptic(8); setShowWelcome(false); }}
              className="w-full bg-gray-900 active:bg-gray-800 text-gray-300 font-medium py-3.5 rounded-2xl transition-colors duration-200"
            >
              ابدأ التمرين الآن
            </button>
          </div>
        </div>
      )}

      {/* Open Session Banner */}
      {openSession && (
        <div className="mb-5 bg-yellow-900/25 border border-yellow-700/40 rounded-2xl p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-yellow-500 text-xs font-medium mb-0.5">جلسة لم تكتمل</p>
            <p className="text-white font-bold truncate">{openSession.day_name}</p>
          </div>
          <Link
            href={`${basePath}/session/${openSession.id}?day=${openSession.day_id}`}
            className="flex-shrink-0 bg-yellow-600 active:bg-yellow-700 text-white text-sm font-semibold px-4 py-2 rounded-xl flex items-center gap-1.5"
          >
            استكمل
            <ArrowLeft className="w-4 h-4" />
          </Link>
        </div>
      )}

      {/* Days Grid */}
      {error ? (
        <div className="text-center py-20">
          <p className="text-gray-500 mb-4">تعذر تحميل البيانات</p>
          <button onClick={() => setRetryKey(k => k + 1)} className="text-blue-400 text-sm">
            إعادة المحاولة
          </button>
        </div>
      ) : loading ? (
        <div className="space-y-4">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-28 bg-gray-900 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {days.map((day, idx) => {
            const DayIcon = DAY_ICONS[idx % DAY_ICONS.length];
            return (
            <div key={day.id} className="relative">
              <button
                onClick={() => startSession(day.id)}
                className={`w-full bg-gradient-to-l ${DAY_COLORS[idx % DAY_COLORS.length]} rounded-2xl p-5 text-right active:scale-[0.98] transition-transform duration-200`}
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
                  <DayIcon className="w-12 h-12 ml-4 text-white flex-shrink-0" strokeWidth={1.5} />
                </div>
              </button>
              <button
                onClick={() => { haptic(8); router.push(`${basePath}/schedule/${day.id}`); }}
                aria-label="تعديل اليوم"
                className="absolute top-2.5 left-2.5 h-9 px-3 bg-black/35 backdrop-blur rounded-full flex items-center gap-1.5 active:bg-black/55 transition-colors duration-200"
              >
                <Pencil className="w-3.5 h-3.5 text-white" />
                <span className="text-white/90 text-xs font-medium">تعديل</span>
              </button>
            </div>
            );
          })}

          {/* Edit schedule / add day */}
          <button
            onClick={() => { haptic(8); router.push(`${basePath}/schedule`); }}
            className="w-full bg-gray-900 border border-dashed border-gray-700 active:bg-gray-800 rounded-2xl p-4 flex items-center justify-center gap-2 transition-colors duration-200"
          >
            <CalendarDays className="w-5 h-5 text-blue-400" />
            <span className="text-blue-400 font-semibold">تعديل الجدول وإضافة يوم</span>
          </button>
        </div>
      )}
    </main>
  );
}
