'use client';

import { useEffect, useState } from 'react';
import { apiUrl, setCurrentUserId, setToken, getToken, markNewUser, haptic } from '@/lib/api';
import { Lock, Dumbbell, Delete, ArrowLeft } from 'lucide-react';

interface User {
  id: number;
  name: string;
  color: string;
  set_count: number;
  has_pin: boolean;
}

const COLORS = [
  { id: 'blue', class: 'from-blue-500 to-blue-700' },
  { id: 'purple', class: 'from-purple-500 to-purple-700' },
  { id: 'orange', class: 'from-orange-500 to-orange-700' },
  { id: 'green', class: 'from-green-500 to-green-700' },
  { id: 'pink', class: 'from-pink-500 to-pink-700' },
  { id: 'yellow', class: 'from-yellow-500 to-yellow-700' },
];

export function colorClass(c: string): string {
  return COLORS.find(x => x.id === c)?.class ?? COLORS[0].class;
}

// ─── PIN Pad ──────────────────────────────────────────────────────────────────

function PinDots({ value, shake }: { value: string; shake: boolean }) {
  return (
    <div className={`flex gap-5 justify-center my-8 ${shake ? 'animate-shake' : ''}`}>
      {[0, 1, 2, 3].map(i => (
        <div
          key={i}
          className={`w-4 h-4 rounded-full border-2 transition-all duration-150 ${
            i < value.length ? 'bg-white border-white scale-110' : 'bg-transparent border-gray-600'
          }`}
        />
      ))}
    </div>
  );
}

const PAD_KEYS = ['1','2','3','4','5','6','7','8','9','','0','⌫'];

interface PinPadProps {
  pin: string;
  shake: boolean;
  onPress: (key: string) => void;
  onBack: (key: string) => void;
}

function PinKeyboard({ pin, shake, onPress, onBack }: PinPadProps) {
  return (
    <>
      <PinDots value={pin} shake={shake} />
      <div className="grid grid-cols-3 gap-3 w-full max-w-xs px-4" dir="ltr">
        {PAD_KEYS.map((k, i) => (
          k === '' ? <div key={i} /> :
          k === '⌫' ? (
            <button key={i} onClick={() => onBack(k)} aria-label="حذف"
              className="h-16 rounded-2xl bg-gray-800 active:bg-gray-700 flex items-center justify-center text-gray-300 active:scale-95 transition-transform duration-150">
              <Delete className="w-6 h-6" />
            </button>
          ) : (
            <button key={i} onClick={() => onPress(k)}
              className="h-16 rounded-2xl bg-gray-900 border border-white/5 active:bg-gray-700 flex items-center justify-center text-2xl font-semibold text-white active:scale-95 transition-transform duration-150">
              {k}
            </button>
          )
        ))}
      </div>
    </>
  );
}

// ─── Screens ──────────────────────────────────────────────────────────────────

type Screen =
  | { type: 'loading' }
  | { type: 'user_list'; users: User[] }
  | { type: 'pin_login'; user: User }
  | { type: 'pin_setup_1'; user: User }
  | { type: 'pin_setup_2'; user: User; pin1: string }
  | { type: 'create_name' }
  | { type: 'create_pin_1'; name: string; color: string }
  | { type: 'create_pin_2'; name: string; color: string; pin1: string };

// ─── Main UserGate ────────────────────────────────────────────────────────────

export default function UserGate({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [hasUser, setHasUser] = useState(false);
  const [screen, setScreen] = useState<Screen>({ type: 'loading' });

  const [pin, setPin] = useState('');
  const [pinShake, setPinShake] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState('blue');
  const [createError, setCreateError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    // A stored token means an established session; the API still
    // re-verifies it and apiFetch logs out on rejection.
    if (getToken()) {
      setHasUser(true);
      setReady(true);
    } else {
      loadUsers();
    }
  }, []);

  async function loadUsers() {
    try {
      const res = await fetch(apiUrl('/api/users'));
      const data: User[] = await res.json();
      setScreen(data.length === 0 ? { type: 'create_name' } : { type: 'user_list', users: data });
      setReady(true);
    } catch {
      setScreen({ type: 'user_list', users: [] });
      setReady(true);
    }
  }

  function resetPin() {
    setPin('');
    setPinError(null);
    setPinShake(false);
  }

  function triggerError(msg: string) {
    setPinError(msg);
    setPinShake(true);
    setPin('');
    setTimeout(() => setPinShake(false), 500);
  }

  function selectUser(u: User) {
    haptic(10);
    resetPin();
    if (u.has_pin) {
      setScreen({ type: 'pin_login', user: u });
    } else {
      setScreen({ type: 'pin_setup_1', user: u });
    }
  }

  function handlePinPress(key: string) {
    haptic(5);
    if (pin.length >= 4) return;
    const next = pin + key;
    setPin(next);
    if (next.length === 4) {
      setTimeout(() => handlePinComplete(next), 80);
    }
  }

  function handlePinBack() {
    haptic(5);
    setPin(p => p.slice(0, -1));
  }

  async function handlePinComplete(value: string) {
    if (screen.type === 'pin_login') {
      await submitLogin(value, screen.user);
    } else if (screen.type === 'pin_setup_1') {
      resetPin();
      setScreen({ type: 'pin_setup_2', user: screen.user, pin1: value });
    } else if (screen.type === 'pin_setup_2') {
      if (value !== screen.pin1) {
        triggerError('الـ PIN غير متطابق، حاول مجدداً');
        setScreen({ type: 'pin_setup_1', user: screen.user });
        return;
      }
      await submitSetupPin(screen.user, value);
    } else if (screen.type === 'create_pin_1') {
      resetPin();
      setScreen({ type: 'create_pin_2', name: screen.name, color: screen.color, pin1: value });
    } else if (screen.type === 'create_pin_2') {
      if (value !== screen.pin1) {
        triggerError('الـ PIN غير متطابق، حاول مجدداً');
        setScreen({ type: 'create_pin_1', name: screen.name, color: screen.color });
        return;
      }
      await submitCreateUser(screen.name, screen.color, value);
    }
  }

  async function submitLogin(pinValue: string, user: User) {
    try {
      const res = await fetch(apiUrl('/api/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: user.id, pin: pinValue }),
      });
      const data = await res.json();
      if (res.ok) {
        haptic(20);
        setToken(data.token);
        setCurrentUserId(user.id);
        setHasUser(true);
      } else {
        triggerError(data.error === 'wrong_pin' ? 'الـ PIN غير صحيح' : 'حدث خطأ');
      }
    } catch {
      triggerError('تعذر الاتصال');
    }
  }

  async function submitSetupPin(user: User, pinValue: string) {
    try {
      const res = await fetch(apiUrl('/api/auth/setup-pin'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: user.id, pin: pinValue }),
      });
      if (res.ok) {
        const data = await res.json();
        haptic(30);
        setToken(data.token);
        setCurrentUserId(user.id);
        setHasUser(true);
      } else {
        triggerError('حدث خطأ، حاول مجدداً');
        setScreen({ type: 'pin_setup_1', user });
      }
    } catch {
      triggerError('تعذر الاتصال');
      setScreen({ type: 'pin_setup_1', user });
    }
  }

  async function submitCreateUser(name: string, color: string, pinValue: string) {
    if (submitting) return;
    setSubmitting(true);
    setCreateError(null);
    try {
      const res = await fetch(apiUrl('/api/users'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, color, pin: pinValue }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setCreateError(
          data.error === 'Name already exists'
            ? 'الاسم موجود بالفعل'
            : `تعذر إنشاء الحساب (${res.status}: ${data.error ?? 'غير معروف'})`
        );
        setScreen({ type: 'create_name' });
        setSubmitting(false);
        return;
      }
      const created: User & { token: string } = await res.json();
      haptic(30);
      setToken(created.token);
      setCurrentUserId(created.id);
      markNewUser();
      setHasUser(true);
    } catch (e) {
      setCreateError(`خطأ في الاتصال (${e instanceof Error ? e.message : 'غير معروف'})`);
      setScreen({ type: 'create_name' });
      setSubmitting(false);
    }
  }

  if (!ready) return <div className="min-h-dvh bg-black" />;
  if (hasUser) return <>{children}</>;
  if (screen.type === 'loading') return <div className="min-h-dvh bg-black" />;

  // ── PIN login ──
  if (screen.type === 'pin_login') {
    const { user } = screen;
    return (
      <main className="min-h-dvh bg-black flex flex-col items-center" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 56px)' }}>
        <div className={`w-20 h-20 rounded-full bg-gradient-to-br ${colorClass(user.color)} flex items-center justify-center text-white font-bold text-3xl mb-2`}>
          {user.name.charAt(0)}
        </div>
        <h2 className="text-2xl font-bold text-white">{user.name}</h2>
        <p className="text-gray-500 text-sm mt-1">أدخل الـ PIN</p>
        {pinError && <p className="text-red-400 text-sm mt-2">{pinError}</p>}
        <PinKeyboard pin={pin} shake={pinShake} onPress={handlePinPress} onBack={handlePinBack} />
        <button onClick={() => { resetPin(); loadUsers(); }} className="mt-8 text-gray-500 text-sm active:text-gray-300">
          رجوع
        </button>
      </main>
    );
  }

  // ── PIN setup (existing user, step 1) ──
  if (screen.type === 'pin_setup_1') {
    const { user } = screen;
    return (
      <main className="min-h-dvh bg-black flex flex-col items-center" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 56px)' }}>
        <div className={`w-20 h-20 rounded-full bg-gradient-to-br ${colorClass(user.color)} flex items-center justify-center text-white font-bold text-3xl mb-2`}>
          {user.name.charAt(0)}
        </div>
        <h2 className="text-2xl font-bold text-white">{user.name}</h2>
        <p className="text-gray-500 text-sm mt-1 text-center px-8">أنشئ PIN من 4 أرقام لحماية حسابك</p>
        {pinError && <p className="text-red-400 text-sm mt-2">{pinError}</p>}
        <PinKeyboard pin={pin} shake={pinShake} onPress={handlePinPress} onBack={handlePinBack} />
        <button onClick={() => { resetPin(); loadUsers(); }} className="mt-8 text-gray-500 text-sm active:text-gray-300">
          رجوع
        </button>
      </main>
    );
  }

  // ── PIN setup (step 2 — confirm) ──
  if (screen.type === 'pin_setup_2') {
    const { user } = screen;
    return (
      <main className="min-h-dvh bg-black flex flex-col items-center" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 56px)' }}>
        <div className={`w-20 h-20 rounded-full bg-gradient-to-br ${colorClass(user.color)} flex items-center justify-center text-white font-bold text-3xl mb-2`}>
          {user.name.charAt(0)}
        </div>
        <h2 className="text-2xl font-bold text-white">تأكيد الـ PIN</h2>
        <p className="text-gray-500 text-sm mt-1">أعد إدخال الرقم للتأكيد</p>
        {pinError && <p className="text-red-400 text-sm mt-2">{pinError}</p>}
        <PinKeyboard pin={pin} shake={pinShake} onPress={handlePinPress} onBack={handlePinBack} />
        <button onClick={() => { resetPin(); setScreen({ type: 'pin_setup_1', user }); }} className="mt-8 text-gray-500 text-sm active:text-gray-300">
          رجوع
        </button>
      </main>
    );
  }

  // ── Create: PIN step 1 ──
  if (screen.type === 'create_pin_1') {
    return (
      <main className="min-h-dvh bg-black flex flex-col items-center" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 56px)' }}>
        <Lock className="w-12 h-12 mb-4 text-gray-300" />
        <h2 className="text-2xl font-bold text-white">اختر PIN</h2>
        <p className="text-gray-500 text-sm mt-1">4 أرقام — ستحتاجه عند كل دخول</p>
        {pinError && <p className="text-red-400 text-sm mt-2">{pinError}</p>}
        <PinKeyboard pin={pin} shake={pinShake} onPress={handlePinPress} onBack={handlePinBack} />
        <button onClick={() => { resetPin(); setScreen({ type: 'create_name' }); }} className="mt-8 text-gray-500 text-sm active:text-gray-300">
          رجوع
        </button>
      </main>
    );
  }

  // ── Create: PIN step 2 (confirm) ──
  if (screen.type === 'create_pin_2') {
    return (
      <main className="min-h-dvh bg-black flex flex-col items-center" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 56px)' }}>
        <Lock className="w-12 h-12 mb-4 text-gray-300" />
        <h2 className="text-2xl font-bold text-white">تأكيد الـ PIN</h2>
        <p className="text-gray-500 text-sm mt-1">أعد إدخال الرقم للتأكيد</p>
        {pinError && <p className="text-red-400 text-sm mt-2">{pinError}</p>}
        <PinKeyboard pin={pin} shake={pinShake} onPress={handlePinPress} onBack={handlePinBack} />
        <button onClick={() => { resetPin(); setScreen({ type: 'create_pin_1', name: screen.name, color: screen.color }); }} className="mt-8 text-gray-500 text-sm active:text-gray-300">
          رجوع
        </button>
      </main>
    );
  }

  // ── User list ──
  if (screen.type === 'user_list') {
    return (
      <main className="min-h-dvh bg-black px-6 flex flex-col" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 48px)', paddingBottom: 'calc(env(safe-area-inset-bottom) + 24px)' }}>
        <div className="text-center mb-10">
          <Dumbbell className="w-12 h-12 mx-auto mb-4 text-blue-500" />
          <h1 className="text-3xl font-bold text-white mb-2">تمريني</h1>
          <p className="text-gray-500">من يتدرّب؟</p>
        </div>
        <div className="space-y-3 mb-6">
          {screen.users.map(u => (
            <button key={u.id} onClick={() => selectUser(u)}
              className={`w-full bg-gradient-to-l ${colorClass(u.color)} rounded-2xl p-5 text-right active:scale-[0.98] transition-transform duration-200 flex items-center gap-4`}>
              <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center text-2xl font-bold text-white flex-shrink-0">
                {u.name.charAt(0)}
              </div>
              <span className="text-white text-xl font-bold flex-1 text-right">{u.name}</span>
              <Lock className="w-5 h-5 text-white/70 flex-shrink-0" />
            </button>
          ))}
        </div>
        <button onClick={() => { haptic(8); setNewName(''); setNewColor('blue'); setCreateError(null); setScreen({ type: 'create_name' }); }}
          className="w-full bg-gray-900 border border-gray-800 active:bg-gray-800 text-blue-400 font-semibold py-4 rounded-2xl transition-colors duration-200">
          + إضافة مستخدم جديد
        </button>
      </main>
    );
  }

  // ── Create: name + color ──
  return (
    <main className="min-h-dvh bg-black px-6 flex flex-col" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 48px)', paddingBottom: 'calc(env(safe-area-inset-bottom) + 24px)' }}>
      <div className="text-center mb-10">
        <Dumbbell className="w-12 h-12 mx-auto mb-4 text-blue-500" />
        <h1 className="text-3xl font-bold text-white mb-2">تمريني</h1>
        <p className="text-gray-500">أنشئ حسابك</p>
      </div>
      <div className="space-y-4">
        <div>
          <label className="text-gray-400 text-sm mb-2 block">الاسم</label>
          <input type="text" value={newName} onChange={e => setNewName(e.target.value)}
            placeholder="أحمد، فاطمة، ..." maxLength={50} autoFocus
            className="w-full h-14 bg-gray-900 border border-gray-800 rounded-2xl px-4 text-white text-lg focus:outline-none focus:border-blue-500 transition-colors duration-200" />
        </div>
        <div>
          <label className="text-gray-400 text-sm mb-2 block">اللون</label>
          <div className="grid grid-cols-6 gap-2">
            {COLORS.map(c => (
              <button key={c.id} onClick={() => { haptic(5); setNewColor(c.id); }} aria-label={c.id}
                className={`aspect-square rounded-2xl bg-gradient-to-br ${c.class} active:scale-90 transition-transform duration-200 ${newColor === c.id ? 'ring-2 ring-white' : 'opacity-60'}`} />
            ))}
          </div>
        </div>
        {createError && <p className="text-red-400 text-sm text-center">{createError}</p>}
        <div className="flex gap-3 pt-2">
          <button onClick={async () => {
            const res = await fetch(apiUrl('/api/users'));
            const data: User[] = await res.json().catch(() => []);
            if (data.length > 0) setScreen({ type: 'user_list', users: data });
          }} className="flex-1 bg-gray-800 active:bg-gray-700 text-white font-semibold py-4 rounded-2xl transition-colors duration-200">
            إلغاء
          </button>
          <button onClick={() => {
            if (!newName.trim()) return;
            haptic(10);
            setCreateError(null);
            resetPin();
            setScreen({ type: 'create_pin_1', name: newName.trim(), color: newColor });
          }} disabled={!newName.trim()}
            className="flex-[2] bg-blue-600 active:bg-blue-700 disabled:bg-gray-800 disabled:text-gray-500 text-white font-bold py-4 rounded-2xl transition-colors duration-200 flex items-center justify-center gap-2">
            التالي
            <ArrowLeft className="w-5 h-5" />
          </button>
        </div>
      </div>
    </main>
  );
}
