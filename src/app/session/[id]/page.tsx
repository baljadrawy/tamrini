'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';

interface Exercise {
  id: number;
  sort_order: number;
  name_ar: string;
  name_en: string;
  group_id: number | null;
  muscle_group: string;
  last_weight: string | null;
  last_reps: number | null;
}

interface SetLog {
  set_number: number;
  weight_kg: string;
  reps: string;
  weight_selected_at: string | null;
  reps_entered_at: string | null;
  saved: boolean;
}

interface ExerciseGroup {
  sort_order: number;
  options: Exercise[];
  chosen: Exercise | null;
}

const MUSCLE_ICONS: Record<string, string> = {
  chest: '💪', biceps: '🦾', back: '🔙', triceps: '💪',
  shoulders: '🏋️', traps: '🏋️', legs: '🦵',
};

export default function SessionPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const sessionId = params.id as string;
  const dayId = searchParams.get('day');

  const [dayName, setDayName] = useState('');
  const [groups, setGroups] = useState<ExerciseGroup[]>([]);
  const [setCount, setSetCount] = useState<4>(4);
  const [sets, setSets] = useState<Record<number, SetLog[]>>({});
  const [activeExercise, setActiveExercise] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [finishing, setFinishing] = useState(false);
  const [showSetPicker, setShowSetPicker] = useState(true);
  const setCountChosen = useRef(false);

  useEffect(() => {
    if (!dayId) return;
    fetch(`/api/days/${dayId}/exercises`)
      .then(r => r.json())
      .then(({ day, exercises }: { day: { name_ar: string }, exercises: Exercise[] }) => {
        setDayName(day.name_ar);

        // Group by sort_order
        const groupMap = new Map<number, Exercise[]>();
        exercises.forEach(ex => {
          const g = groupMap.get(ex.sort_order) || [];
          g.push(ex);
          groupMap.set(ex.sort_order, g);
        });

        const grouped: ExerciseGroup[] = Array.from(groupMap.entries())
          .sort(([a], [b]) => a - b)
          .map(([sort_order, options]) => ({
            sort_order,
            options,
            chosen: options.length === 1 ? options[0] : null,
          }));

        setGroups(grouped);

        // Init sets for all single-option exercises
        const initSets: Record<number, SetLog[]> = {};
        grouped.forEach(g => {
          if (g.chosen) {
            initSets[g.chosen.id] = makeSets(4, g.chosen.last_weight);
          }
        });
        setSets(initSets);
        setLoading(false);
      });
  }, [dayId]);

  function makeSets(count: number, lastWeight: string | null): SetLog[] {
    return Array.from({ length: count }, (_, i) => ({
      set_number: i + 1,
      weight_kg: lastWeight || '',
      reps: '',
      weight_selected_at: null,
      reps_entered_at: null,
      saved: false,
    }));
  }

  function chooseSetCount(count: 3 | 4) {
    setSetCount(count as 4);
    setShowSetPicker(false);
    setCountChosen.current = true;
    // Update all initialized sets
    setSets(prev => {
      const updated: Record<number, SetLog[]> = {};
      Object.entries(prev).forEach(([id, s]) => {
        updated[Number(id)] = makeSets(count, s[0]?.weight_kg || null);
      });
      return updated;
    });
  }

  function chooseExercise(groupIdx: number, exercise: Exercise) {
    const newGroups = [...groups];
    newGroups[groupIdx] = { ...newGroups[groupIdx], chosen: exercise };
    setGroups(newGroups);
    setSets(prev => ({
      ...prev,
      [exercise.id]: makeSets(setCount, exercise.last_weight),
    }));
  }

  const onWeightFocus = useCallback((exerciseId: number, setIdx: number) => {
    setSets(prev => {
      const exSets = [...(prev[exerciseId] || [])];
      if (!exSets[setIdx].weight_selected_at) {
        exSets[setIdx] = { ...exSets[setIdx], weight_selected_at: new Date().toISOString() };
      }
      return { ...prev, [exerciseId]: exSets };
    });
  }, []);

  const onWeightChange = useCallback((exerciseId: number, setIdx: number, value: string) => {
    setSets(prev => {
      const exSets = [...(prev[exerciseId] || [])];
      exSets[setIdx] = { ...exSets[setIdx], weight_kg: value };
      return { ...prev, [exerciseId]: exSets };
    });
  }, []);

  const onRepsChange = useCallback((exerciseId: number, setIdx: number, value: string) => {
    setSets(prev => {
      const exSets = [...(prev[exerciseId] || [])];
      exSets[setIdx] = { ...exSets[setIdx], reps: value };
      return { ...prev, [exerciseId]: exSets };
    });
  }, []);

  const saveSet = useCallback(async (exerciseId: number, setIdx: number) => {
    setSets(prev => {
      const exSets = [...(prev[exerciseId] || [])];
      exSets[setIdx] = { ...exSets[setIdx], reps_entered_at: new Date().toISOString(), saved: true };
      return { ...prev, [exerciseId]: exSets };
    });

    const exSets = sets[exerciseId] || [];
    const s = exSets[setIdx];
    if (!s?.weight_kg && !s?.reps) return;

    await fetch('/api/sets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session_id: Number(sessionId),
        exercise_id: exerciseId,
        set_number: setIdx + 1,
        weight_kg: s.weight_kg || null,
        reps: s.reps || null,
        weight_selected_at: s.weight_selected_at,
        reps_entered_at: new Date().toISOString(),
      }),
    });
  }, [sets, sessionId]);

  async function finishSession() {
    setFinishing(true);
    await fetch(`/api/sessions/${sessionId}`, { method: 'PATCH' });
    router.push('/');
  }

  if (loading) {
    return (
      <div className="min-h-dvh bg-black flex items-center justify-center">
        <div className="text-gray-500 text-lg">جاري التحميل...</div>
      </div>
    );
  }

  // Set count picker
  if (showSetPicker) {
    return (
      <div className="min-h-dvh bg-black flex flex-col items-center justify-center px-6">
        <div className="text-center mb-10">
          <div className="text-5xl mb-4">🏋️</div>
          <h1 className="text-2xl font-bold text-white mb-2">{dayName}</h1>
          <p className="text-gray-400">كم سيت لكل تمرين؟</p>
        </div>
        <div className="flex gap-4 w-full max-w-xs">
          {([3, 4] as const).map(n => (
            <button
              key={n}
              onClick={() => chooseSetCount(n)}
              className="flex-1 bg-gray-900 border-2 border-gray-700 rounded-2xl py-8 text-center active:scale-95 transition-transform active:border-blue-500"
            >
              <div className="text-4xl font-bold text-white mb-1">{n}</div>
              <div className="text-gray-400 text-sm">سيتات</div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const totalGroups = groups.length;
  const completedGroups = groups.filter(g => {
    if (!g.chosen) return false;
    const exSets = sets[g.chosen.id] || [];
    return exSets.some(s => s.saved);
  }).length;

  return (
    <main className="min-h-dvh bg-black pb-32" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 16px)' }}>
      {/* Header */}
      <div className="sticky top-0 bg-black/90 backdrop-blur-md z-10 px-4 pt-2 pb-3 border-b border-white/5">
        <div className="flex items-center justify-between">
          <Link href="/" className="w-9 h-9 flex items-center justify-center">
            <span className="text-gray-400 text-xl">‹</span>
          </Link>
          <div className="text-center">
            <h1 className="text-base font-semibold text-white">{dayName}</h1>
            <p className="text-xs text-gray-500">{completedGroups}/{totalGroups} تمرين</p>
          </div>
          <div className="w-9" />
        </div>
        {/* Progress bar */}
        <div className="mt-2 h-1 bg-gray-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-500 rounded-full transition-all duration-500"
            style={{ width: `${totalGroups > 0 ? (completedGroups / totalGroups) * 100 : 0}%` }}
          />
        </div>
      </div>

      {/* Exercises */}
      <div className="px-4 mt-4 space-y-4">
        {groups.map((group, gIdx) => (
          <ExerciseCard
            key={group.sort_order}
            group={group}
            groupIdx={gIdx}
            setCount={setCount}
            sets={group.chosen ? (sets[group.chosen.id] || []) : []}
            isActive={activeExercise === gIdx}
            onActivate={() => setActiveExercise(activeExercise === gIdx ? null : gIdx)}
            onChooseExercise={(ex) => chooseExercise(gIdx, ex)}
            onWeightFocus={onWeightFocus}
            onWeightChange={onWeightChange}
            onRepsChange={onRepsChange}
            onSaveSet={saveSet}
          />
        ))}
      </div>

      {/* Finish Button */}
      <div className="fixed bottom-0 left-0 right-0 px-4 pb-safe bg-gradient-to-t from-black via-black/95 to-transparent pt-6"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }}>
        <button
          onClick={finishSession}
          disabled={finishing}
          className="w-full bg-green-600 active:bg-green-700 disabled:bg-gray-700 text-white font-semibold text-lg py-4 rounded-2xl transition-colors"
        >
          {finishing ? 'جاري الحفظ...' : '✅ إنهاء التمرين'}
        </button>
      </div>
    </main>
  );
}

// ─── ExerciseCard Component ───────────────────────────────────────────────────

interface ExerciseCardProps {
  group: ExerciseGroup;
  groupIdx: number;
  setCount: number;
  sets: SetLog[];
  isActive: boolean;
  onActivate: () => void;
  onChooseExercise: (ex: Exercise) => void;
  onWeightFocus: (id: number, idx: number) => void;
  onWeightChange: (id: number, idx: number, val: string) => void;
  onRepsChange: (id: number, idx: number, val: string) => void;
  onSaveSet: (id: number, idx: number) => void;
}

function ExerciseCard({
  group, groupIdx, setCount, sets, isActive,
  onActivate, onChooseExercise,
  onWeightFocus, onWeightChange, onRepsChange, onSaveSet
}: ExerciseCardProps) {
  const { chosen, options } = group;
  const completedSets = sets.filter(s => s.saved).length;
  const isComplete = completedSets === setCount && setCount > 0;

  return (
    <div className={`rounded-2xl overflow-hidden transition-all duration-300 ${isComplete ? 'bg-gray-900/50 border border-green-800/30' : 'bg-gray-900 border border-white/5'}`}>
      {/* Exercise Header */}
      <button
        onClick={onActivate}
        className="w-full p-4 text-right flex items-center justify-between active:bg-white/5"
      >
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <span className="text-2xl flex-shrink-0">
            {isComplete ? '✅' : (chosen ? (MUSCLE_ICONS[chosen.muscle_group] || '💪') : '❓')}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-semibold text-white text-base leading-tight">
                {chosen ? chosen.name_ar : 'اختر التمرين'}
              </h3>
              {isComplete && (
                <span className="text-xs bg-green-800/40 text-green-400 px-2 py-0.5 rounded-full">
                  مكتمل
                </span>
              )}
            </div>
            {chosen && (
              <p className="text-gray-500 text-xs mt-0.5">{chosen.name_en}</p>
            )}
            {chosen?.last_weight && (
              <p className="text-blue-400 text-xs mt-0.5">آخر وزن: {chosen.last_weight} كغ</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0 mr-2">
          {chosen && (
            <span className="text-xs text-gray-500">{completedSets}/{setCount}</span>
          )}
          <span className={`text-gray-400 text-xl transition-transform duration-200 ${isActive ? 'rotate-90' : ''}`}>›</span>
        </div>
      </button>

      {/* Expanded Content */}
      {isActive && (
        <div className="px-4 pb-4">
          {/* Alternative exercise picker */}
          {options.length > 1 && (
            <div className="mb-4">
              <p className="text-gray-400 text-xs mb-2">اختر التمرين:</p>
              <div className="flex flex-col gap-2">
                {options.map(opt => (
                  <button
                    key={opt.id}
                    onClick={() => onChooseExercise(opt)}
                    className={`w-full text-right px-4 py-3 rounded-xl text-sm transition-colors ${
                      chosen?.id === opt.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-800 text-gray-300 active:bg-gray-700'
                    }`}
                  >
                    <div className="font-medium">{opt.name_ar}</div>
                    <div className="text-xs opacity-60 mt-0.5">{opt.name_en}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Sets */}
          {chosen && sets.length > 0 && (
            <div className="space-y-2">
              {/* Column headers */}
              <div className="grid grid-cols-[2rem_1fr_1fr_2.5rem] gap-2 text-xs text-gray-500 px-1 mb-1">
                <div className="text-center">#</div>
                <div className="text-center">وزن (كغ)</div>
                <div className="text-center">عدات</div>
                <div />
              </div>
              {sets.map((s, idx) => (
                <SetRow
                  key={idx}
                  setLog={s}
                  setIndex={idx}
                  exerciseId={chosen.id}
                  onWeightFocus={onWeightFocus}
                  onWeightChange={onWeightChange}
                  onRepsChange={onRepsChange}
                  onSaveSet={onSaveSet}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── SetRow Component ─────────────────────────────────────────────────────────

interface SetRowProps {
  setLog: SetLog;
  setIndex: number;
  exerciseId: number;
  onWeightFocus: (id: number, idx: number) => void;
  onWeightChange: (id: number, idx: number, val: string) => void;
  onRepsChange: (id: number, idx: number, val: string) => void;
  onSaveSet: (id: number, idx: number) => void;
}

function SetRow({ setLog, setIndex, exerciseId, onWeightFocus, onWeightChange, onRepsChange, onSaveSet }: SetRowProps) {
  const { set_number, weight_kg, reps, saved } = setLog;

  return (
    <div className={`grid grid-cols-[2rem_1fr_1fr_2.5rem] gap-2 items-center ${saved ? 'opacity-60' : ''}`}>
      {/* Set number */}
      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 ${saved ? 'bg-green-800/40 text-green-400' : 'bg-gray-800 text-gray-400'}`}>
        {saved ? '✓' : set_number}
      </div>

      {/* Weight input */}
      <input
        type="number"
        inputMode="decimal"
        placeholder="وزن"
        value={weight_kg}
        disabled={saved}
        onFocus={() => onWeightFocus(exerciseId, setIndex)}
        onChange={e => onWeightChange(exerciseId, setIndex, e.target.value)}
        className="w-full h-11 bg-gray-800 rounded-xl text-center text-white text-base font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
      />

      {/* Reps input */}
      <input
        type="number"
        inputMode="numeric"
        placeholder="عدات"
        value={reps}
        disabled={saved}
        onChange={e => onRepsChange(exerciseId, setIndex, e.target.value)}
        className="w-full h-11 bg-gray-800 rounded-xl text-center text-white text-base font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
      />

      {/* Save button */}
      <button
        onClick={() => onSaveSet(exerciseId, setIndex)}
        disabled={saved || (!weight_kg && !reps)}
        className={`w-10 h-11 rounded-xl flex items-center justify-center text-lg transition-colors flex-shrink-0 ${
          saved
            ? 'bg-green-800/30 text-green-500'
            : (!weight_kg && !reps)
            ? 'bg-gray-800/50 text-gray-600'
            : 'bg-blue-600 text-white active:bg-blue-700'
        }`}
      >
        {saved ? '✓' : '›'}
      </button>
    </div>
  );
}
