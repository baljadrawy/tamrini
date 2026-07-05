'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch, basePath, haptic } from '@/lib/api';
import { colorClass } from '@/components/UserGate';
import { ChevronLeft, Check, Lock, Delete } from 'lucide-react';

interface UserProfile {
  id: number;
  name: string;
  color: string;
  set_count: number;
  has_pin: boolean;
}

type PinView = 'idle' | 'enter_new' | 'confirm_new';

const KEYS = ['1','2','3','4','5','6','7','8','9','','0','⌫'];

function PinDots({ value, shake }: { value: string; shake: boolean }) {
  return (
    <div className={`flex gap-4 justify-center my-6 ${shake ? 'animate-shake' : ''}`}>
      {[0,1,2,3].map(i => (
        <div key={i} className={`w-4 h-4 rounded-full border-2 transition-all duration-150 ${i < value.length ? 'bg-white border-white scale-110' : 'bg-transparent border-gray-600'}`} />
      ))}
    </div>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // PIN change flow
  const [pinView, setPinView] = useState<PinView>('idle');
  const [pin1, setPin1] = useState('');
  const [pin2, setPin2] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [shake, setShake] = useState(false);

  useEffect(() => {
    apiFetch('/api/users/me')
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data) setUser(data); })
      .catch(() => {});
  }, []);

  async function updateSetCount(count: number) {
    if (!user || saving) return;
    haptic(15);
    setSaving(true);
    setSaved(false);
    try {
      const res = await apiFetch(`/api/users/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ set_count: count }),
      });
      if (res.ok) {
        const updated = await res.json();
        setUser(updated);
        haptic(30);
        setSaved(true);
        setTimeout(() => setSaved(false), 1500);
      }
    } finally {
      setSaving(false);
    }
  }

  function triggerShake(msg: string) {
    setPinError(msg);
    setShake(true);
    setTimeout(() => { setShake(false); }, 500);
  }

  function pressPin(digit: string) {
    haptic(5);
    const current = pinView === 'enter_new' ? pin1 : pin2;
    const setter = pinView === 'enter_new' ? setPin1 : setPin2;
    if (current.length >= 4) return;
    const next = current + digit;
    setter(next);
    if (next.length === 4) {
      if (pinView === 'enter_new') {
        setTimeout(() => { setPinView('confirm_new'); setPinError(null); }, 80);
      } else {
        // confirm
        setTimeout(() => {
          if (next !== pin1) {
            triggerShake('الـ PIN غير متطابق');
            setPin2('');
          } else {
            savePin(pin1);
          }
        }, 80);
      }
    }
  }

  function backspacePin() {
    haptic(5);
    if (pinView === 'enter_new') setPin1(p => p.slice(0, -1));
    else setPin2(p => p.slice(0, -1));
  }

  async function savePin(pin: string) {
    if (!user) return;
    setSaving(true);
    try {
      const res = await apiFetch(`/api/users/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      });
      if (res.ok) {
        const updated = await res.json();
        setUser(updated);
        haptic(40);
        setPinView('idle');
        setPin1(''); setPin2('');
        setSaved(true);
        setTimeout(() => setSaved(false), 1500);
      } else {
        triggerShake('حدث خطأ، حاول مجدداً');
        setPin2('');
      }
    } finally {
      setSaving(false);
    }
  }

  const currentPin = pinView === 'enter_new' ? pin1 : pin2;

  return (
    <main className="min-h-dvh bg-black px-4 pb-8" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 16px)' }}>
      {/* Header */}
      <div className="flex items-center gap-3 mb-8 pt-2">
        <button
          onClick={() => pinView !== 'idle' ? (setPinView('idle'), setPin1(''), setPin2(''), setPinError(null)) : router.push(`${basePath}/home`)}
          className="w-11 h-11 -mr-2 flex items-center justify-center active:opacity-60"
          aria-label="رجوع"
        >
          <ChevronLeft className="w-7 h-7 text-gray-400" />
        </button>
        <h1 className="text-2xl font-bold text-white flex-1">
          {pinView === 'enter_new' ? 'PIN جديد' : pinView === 'confirm_new' ? 'تأكيد الـ PIN' : 'الإعدادات'}
        </h1>
        {saved && <span className="text-green-400 text-sm flex items-center gap-1">تم الحفظ <Check className="w-4 h-4" /></span>}
      </div>

      {/* PIN change flow */}
      {pinView !== 'idle' && (
        <div className="flex flex-col items-center pt-4">
          <p className="text-gray-400 text-sm mb-2">
            {pinView === 'enter_new' ? 'اختر PIN من 4 أرقام' : 'أعد إدخال الـ PIN للتأكيد'}
          </p>
          {pinError && <p className="text-red-400 text-sm">{pinError}</p>}
          <PinDots value={currentPin} shake={shake} />
          <div className="grid grid-cols-3 gap-3 w-full max-w-xs" dir="ltr">
            {KEYS.map((k, i) => (
              k === '' ? <div key={i} /> :
              k === '⌫' ? (
                <button key={i} onClick={backspacePin} aria-label="حذف"
                  className="h-16 rounded-2xl bg-gray-800 active:bg-gray-700 flex items-center justify-center text-gray-300 active:scale-95 transition-transform duration-150">
                  <Delete className="w-6 h-6" />
                </button>
              ) : (
                <button key={i} onClick={() => pressPin(k)}
                  className="h-16 rounded-2xl bg-gray-900 border border-white/5 active:bg-gray-700 flex items-center justify-center text-2xl font-semibold text-white active:scale-95 transition-transform duration-150">
                  {k}
                </button>
              )
            ))}
          </div>
        </div>
      )}

      {pinView === 'idle' && user && (
        <>
          {/* User card */}
          <div className="bg-gray-900 rounded-3xl p-4 flex items-center gap-4 mb-4 border border-white/5">
            <div className={`w-14 h-14 rounded-full bg-gradient-to-br ${colorClass(user.color)} flex items-center justify-center text-white font-bold text-2xl flex-shrink-0`}>
              {user.name.charAt(0)}
            </div>
            <div>
              <p className="text-white font-semibold text-lg">{user.name}</p>
              <p className="text-gray-500 text-sm flex items-center gap-1.5">{user.has_pin ? <><Lock className="w-3.5 h-3.5" /> محمي بـ PIN</> : 'لا يوجد PIN'}</p>
            </div>
          </div>

          {/* Set count */}
          <div className="bg-gray-900 rounded-3xl p-4 border border-white/5 mb-4">
            <div className="mb-4">
              <h2 className="text-white font-semibold text-base">عدد السيتات لكل تمرين</h2>
              <p className="text-gray-500 text-sm mt-0.5">يُطبّق على كل جلسة جديدة</p>
            </div>
            <div className="grid grid-cols-4 gap-3">
              {[1, 2, 3, 4].map(n => (
                <button key={n} onClick={() => updateSetCount(n)} disabled={saving}
                  className={`py-5 rounded-2xl text-center transition-all duration-200 active:scale-95 ${
                    user.set_count === n
                      ? 'bg-blue-600 border-2 border-blue-400'
                      : 'bg-gray-800 border-2 border-transparent active:bg-gray-700'
                  }`}>
                  <div className={`text-3xl font-bold ${user.set_count === n ? 'text-white' : 'text-gray-300'}`}>{n}</div>
                  <div className={`text-xs mt-1 ${user.set_count === n ? 'text-blue-200' : 'text-gray-500'}`}>سيتات</div>
                </button>
              ))}
            </div>
          </div>

          {/* Schedule editor */}
          <div className="bg-gray-900 rounded-3xl border border-white/5 overflow-hidden mb-4">
            <button
              onClick={() => { haptic(8); router.push(`${basePath}/schedule`); }}
              className="w-full p-4 flex items-center justify-between active:bg-white/5"
            >
              <div>
                <p className="text-white font-semibold text-base text-right">تعديل الجدول</p>
                <p className="text-gray-500 text-sm mt-0.5 text-right">إضافة وحذف وترتيب التمارين والأيام</p>
              </div>
              <ChevronLeft className="w-5 h-5 text-gray-500 mr-2 flex-shrink-0" />
            </button>
          </div>

          {/* PIN */}
          <div className="bg-gray-900 rounded-3xl border border-white/5 overflow-hidden">
            <button
              onClick={() => { haptic(8); setPin1(''); setPin2(''); setPinError(null); setPinView('enter_new'); }}
              className="w-full p-4 flex items-center justify-between active:bg-white/5"
            >
              <div>
                <p className="text-white font-semibold text-base text-right">
                  {user.has_pin ? 'تغيير الـ PIN' : 'إضافة PIN'}
                </p>
                <p className="text-gray-500 text-sm mt-0.5 text-right">
                  {user.has_pin ? 'تحديث رمز الدخول' : 'حماية حسابك برمز دخول'}
                </p>
              </div>
              <ChevronLeft className="w-5 h-5 text-gray-500 mr-2 flex-shrink-0" />
            </button>
          </div>
        </>
      )}

      {pinView === 'idle' && !user && (
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      )}
    </main>
  );
}
