'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { apiFetch, basePath, haptic, exerciseImg } from '@/lib/api';
import { muscleIcon } from '@/components/icons';
import { ChevronLeft, ChevronDown, Timer, CircleCheck, TrendingUp, Trophy, Check, X } from 'lucide-react';

interface Exercise {
  id: number;
  sort_order: number;
  name_ar: string;
  name_en: string;
  group_id: number | null;
  muscle_group: string;
  image: string | null;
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
  is_pr?: boolean;
}

interface ExerciseGroup {
  sort_order: number;
  options: Exercise[];
  chosen: Exercise | null;
}

interface SavedSet {
  exercise_id: number;
  set_number: number;
  weight_kg: string | number | null;
  reps: number | null;
  weight_selected_at: string | null;
  reps_entered_at: string | null;
}

export default function SessionPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const rawId = params.id as string;
  const [sessionId, setSessionId] = useState<string | null>(rawId === 'new' ? null : rawId);
  const dayId = searchParams.get('day');

  const [dayName, setDayName] = useState('');
  const [groups, setGroups] = useState<ExerciseGroup[]>([]);
  const [setCount, setSetCount] = useState<number>(4);
  const [sets, setSets] = useState<Record<number, SetLog[]>>({});
  const [activeExercise, setActiveExercise] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [zoomImage, setZoomImage] = useState<{ src: string; alt: string } | null>(null);

  // Rest timer
  const REST_DURATION = 90; // seconds
  const [restEndAt, setRestEndAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!restEndAt) return;
    const tick = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(tick);
  }, [restEndAt]);
  const restRemaining = restEndAt ? Math.max(0, Math.ceil((restEndAt - now) / 1000)) : 0;
  useEffect(() => {
    if (restEndAt && restRemaining === 0) {
      haptic(60);
      setRestEndAt(null);
    }
  }, [restEndAt, restRemaining]);

  useEffect(() => {
    if (!dayId) return;
    Promise.all([
      apiFetch(`/api/days/${dayId}/exercises`)
        .then(r => { if (!r.ok) throw new Error(); return r.json(); }),
      rawId !== 'new'
        ? apiFetch(`/api/sessions/${rawId}`)
            .then(r => (r.ok ? r.json() : null))
            .catch(() => null)
        : Promise.resolve(null),
      apiFetch('/api/users/me')
        .then(r => r.ok ? r.json() : null)
        .catch(() => null),
    ])
      .then(([{ day, exercises }, saved, userProfile]: [
        { day: { name_ar: string }, exercises: Exercise[] },
        { session?: { set_count?: number }, sets?: SavedSet[] } | null,
        { set_count?: number } | null,
      ]) => {
        setDayName(day.name_ar);

        const groupMap = new Map<number, Exercise[]>();
        exercises.forEach(ex => {
          const g = groupMap.get(ex.sort_order) || [];
          g.push(ex);
          groupMap.set(ex.sort_order, g);
        });

        const savedSets = saved?.sets ?? [];
        const savedByExercise = new Map<number, SavedSet[]>();
        savedSets.forEach(s => {
          const arr = savedByExercise.get(s.exercise_id) || [];
          arr.push(s);
          savedByExercise.set(s.exercise_id, arr);
        });

        // Use session's set_count if it exists, otherwise fall back to user setting
        const effectiveCount = saved?.session?.set_count ?? userProfile?.set_count ?? 4;
        setSetCount(effectiveCount);

        const grouped: ExerciseGroup[] = Array.from(groupMap.entries())
          .sort(([a], [b]) => a - b)
          .map(([sort_order, options]) => {
            const chosen =
              options.find(o => savedByExercise.has(o.id)) ??
              (options.length === 1 ? options[0] : null);
            return { sort_order, options, chosen };
          });

        setGroups(grouped);

        const initSets: Record<number, SetLog[]> = {};
        grouped.forEach(g => {
          if (!g.chosen) return;
          const exSaved = savedByExercise.get(g.chosen.id);
          const fresh = makeSets(effectiveCount, g.chosen.last_weight);
          initSets[g.chosen.id] = exSaved
            ? fresh.map(blank => {
                const sv = exSaved.find(x => x.set_number === blank.set_number);
                if (!sv) return blank;
                return {
                  set_number: blank.set_number,
                  weight_kg: sv.weight_kg != null ? String(parseFloat(String(sv.weight_kg))) : '',
                  reps: sv.reps != null ? String(sv.reps) : '',
                  weight_selected_at: sv.weight_selected_at,
                  reps_entered_at: sv.reps_entered_at,
                  saved: true,
                };
              })
            : fresh;
        });
        setSets(initSets);
        setLoading(false);
      })
      .catch(() => { setLoadError(true); setLoading(false); });
  }, [dayId, rawId]);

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
    haptic(15);
    setSets(prev => {
      const exSets = [...(prev[exerciseId] || [])];
      exSets[setIdx] = { ...exSets[setIdx], reps_entered_at: new Date().toISOString(), saved: true };
      return { ...prev, [exerciseId]: exSets };
    });

    const exSets = sets[exerciseId] || [];
    const s = exSets[setIdx];
    if (!s?.weight_kg && !s?.reps) return;

    setRestEndAt(Date.now() + REST_DURATION * 1000);

    let sid = sessionId;
    if (!sid) {
      const created = await apiFetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ day_id: Number(dayId), set_count: setCount }),
      });
      if (!created.ok) return;
      const session = await created.json();
      sid = String(session.id);
      setSessionId(sid);
      router.replace(`${basePath}/session/${sid}?day=${dayId}`);
    }

    const res = await apiFetch('/api/sets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session_id: Number(sid),
        exercise_id: exerciseId,
        set_number: setIdx + 1,
        weight_kg: s.weight_kg || null,
        reps: s.reps || null,
        weight_selected_at: s.weight_selected_at,
        reps_entered_at: new Date().toISOString(),
      }),
    });

    if (res.ok) {
      const data = await res.json();
      if (data.is_pr) {
        haptic(50);
        setSets(prev => {
          const exSets = [...(prev[exerciseId] || [])];
          exSets[setIdx] = { ...exSets[setIdx], is_pr: true };
          return { ...prev, [exerciseId]: exSets };
        });
      }
    }
  }, [sets, sessionId, dayId, setCount, router]);

  async function finishSession() {
    haptic(30);
    setFinishing(true);
    if (!sessionId) {
      router.push(`${basePath}/home`);
      return;
    }
    await apiFetch(`/api/sessions/${sessionId}`, { method: 'PATCH' });
    router.push(`${basePath}/history/${sessionId}?from=session`);
  }

  if (loading) {
    return (
      <main className="min-h-dvh bg-black px-4" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 16px)' }}>
        <div className="h-14 bg-gray-900 rounded-2xl animate-pulse mb-4" />
        <div className="space-y-4">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-20 bg-gray-900 rounded-2xl animate-pulse" />
          ))}
        </div>
      </main>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-dvh bg-black flex flex-col items-center justify-center gap-4">
        <p className="text-gray-500">تعذر تحميل التمارين</p>
        <button onClick={() => router.push(`${basePath}/home`)} className="text-blue-400 text-sm">
          العودة للرئيسية
        </button>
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
      <div className="sticky top-0 bg-black/85 backdrop-blur-xl z-10 px-4 pt-2 pb-3 border-b border-white/5">
        <div className="flex items-center justify-between gap-3">
          <Link href={`${basePath}/home`} className="w-11 h-11 -mr-2 flex items-center justify-center active:opacity-60">
            <ChevronLeft className="w-7 h-7 text-gray-400" />
          </Link>
          <div className="flex-1 min-w-0 text-center">
            <h1 className="text-lg font-semibold text-white truncate">{dayName}</h1>
            <p className="text-xs text-gray-500 mt-0.5">{completedGroups} من {totalGroups} تمرين</p>
          </div>
          <ProgressRing completed={completedGroups} total={totalGroups} />
        </div>
      </div>

      {/* Rest Timer Pill */}
      {restEndAt && restRemaining > 0 && (
        <div className="sticky top-[68px] z-10 px-4 pt-3 pointer-events-none">
          <div className="pointer-events-auto mx-auto max-w-xs bg-blue-600/95 backdrop-blur-md rounded-full px-4 py-2.5 flex items-center justify-between gap-3 shadow-lg shadow-blue-500/30">
            <Timer className="w-5 h-5 text-white flex-shrink-0" />
            <span className="text-white font-bold text-lg tabular-nums tracking-wide">
              {String(Math.floor(restRemaining / 60)).padStart(2, '0')}:{String(restRemaining % 60).padStart(2, '0')}
            </span>
            <button
              onClick={() => { haptic(8); setRestEndAt(null); }}
              className="text-white/90 text-xs font-medium border-r border-white/25 pr-3 mr-0.5 active:opacity-60"
            >
              تخطّي
            </button>
          </div>
        </div>
      )}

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
            onZoom={(src, alt) => setZoomImage({ src, alt })}
          />
        ))}
      </div>

      {/* Finish Button */}
      <div className="fixed bottom-0 left-0 right-0 px-4 pb-safe bg-gradient-to-t from-black via-black/95 to-transparent pt-6"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }}>
        {confirmFinish ? (
          <div className="flex gap-3">
            <button
              onClick={() => { haptic(8); setConfirmFinish(false); }}
              className="flex-1 bg-gray-800 active:bg-gray-700 text-white font-semibold text-base py-4 rounded-2xl transition-colors duration-200"
            >
              إلغاء
            </button>
            <button
              onClick={finishSession}
              disabled={finishing}
              className="flex-[2] bg-green-600 active:bg-green-700 disabled:bg-gray-800 disabled:text-gray-500 text-white font-semibold text-base py-4 rounded-2xl transition-colors duration-200 flex items-center justify-center gap-2"
            >
              {finishing ? 'جاري الحفظ...' : <><Check className="w-5 h-5" /> تأكيد الإنهاء</>}
            </button>
          </div>
        ) : (
          <button
            onClick={() => { haptic(10); setConfirmFinish(true); }}
            className="w-full bg-green-600 active:bg-green-700 text-white font-semibold text-lg py-4 rounded-2xl transition-colors duration-200 flex items-center justify-center gap-2"
          >
            <CircleCheck className="w-5 h-5" /> إنهاء التمرين
          </button>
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
  onZoom: (src: string, alt: string) => void;
}

function ExerciseCard({
  group, groupIdx, setCount, sets, isActive,
  onActivate, onChooseExercise,
  onWeightFocus, onWeightChange, onRepsChange, onSaveSet, onZoom
}: ExerciseCardProps) {
  const { chosen, options } = group;
  const completedSets = sets.filter(s => s.saved).length;
  const isComplete = completedSets === setCount && setCount > 0;

  return (
    <div className={`rounded-2xl overflow-hidden transition-all duration-200 ${isComplete ? 'bg-gray-900/50 border border-green-800/30' : 'bg-gray-900 border border-white/5'}`}>
      {/* Exercise Header */}
      <button
        onClick={onActivate}
        className="w-full p-4 text-right flex items-center justify-between active:bg-white/5"
      >
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div
            onClick={chosen?.image ? (e) => { e.stopPropagation(); haptic(8); onZoom(exerciseImg(chosen.image!), chosen.name_en); } : undefined}
            className={`w-16 h-16 rounded-xl overflow-hidden flex-shrink-0 flex items-center justify-center ${chosen?.image ? 'active:scale-95 transition-transform duration-200' : ''}`}
            style={{ background: isComplete ? '#1f2937' : '#ffffff' }}>
            {isComplete ? (
              <CircleCheck className="w-7 h-7 text-green-500" />
            ) : chosen?.image ? (
              <img
                src={exerciseImg(chosen.image)}
                alt={chosen.name_en}
                className="w-full h-full object-contain p-1"
              />
            ) : !chosen && options.length > 1 ? (
              <div className="w-full h-full grid grid-cols-2">
                {options.slice(0, 2).map((opt, i) => {
                  const OptIcon = muscleIcon(opt.muscle_group);
                  return (
                  <div key={i} className="overflow-hidden flex items-center justify-center bg-white">
                    {opt.image
                      ? <img src={exerciseImg(opt.image)} alt={opt.name_en} className="w-full h-full object-contain p-0.5" />
                      : <OptIcon className="w-4 h-4 text-gray-700" />
                    }
                  </div>
                  );
                })}
              </div>
            ) : (() => {
              const FallbackIcon = muscleIcon(chosen ? chosen.muscle_group : options[0]?.muscle_group);
              return <FallbackIcon className="w-7 h-7 text-gray-700" />;
            })()}
          </div>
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
              {chosen && (
                <Link
                  href={`${basePath}/progress/${chosen.id}`}
                  onClick={e => e.stopPropagation()}
                  className="w-11 h-11 -m-2 flex items-center justify-center text-blue-500 active:text-blue-400"
                  aria-label="عرض التقدم"
                >
                  <TrendingUp className="w-4 h-4" />
                </Link>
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
          <ChevronDown className={`w-5 h-5 text-gray-400 transition-transform duration-200 ${isActive ? 'rotate-180' : ''}`} />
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
                {options.map(opt => {
                  const OptIcon = muscleIcon(opt.muscle_group);
                  return (
                  <button
                    key={opt.id}
                    onClick={() => { haptic(8); onChooseExercise(opt); }}
                    className={`w-full text-right px-3 py-2.5 rounded-xl text-sm transition-colors duration-200 flex items-center gap-3 ${
                      chosen?.id === opt.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-800 text-gray-300 active:bg-gray-700'
                    }`}
                  >
                    <div
                      onClick={opt.image ? (e) => { e.stopPropagation(); haptic(8); onZoom(exerciseImg(opt.image!), opt.name_en); } : undefined}
                      className={`w-12 h-12 rounded-lg overflow-hidden flex-shrink-0 bg-white ${opt.image ? 'active:scale-95 transition-transform duration-200' : ''}`}
                    >
                      {opt.image ? (
                        <img
                          src={exerciseImg(opt.image)}
                          alt={opt.name_en}
                          className="w-full h-full object-contain p-0.5"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-gray-700">
                          <OptIcon className="w-5 h-5 text-gray-300" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0 text-right">
                      <div className="font-medium">{opt.name_ar}</div>
                      <div className="text-xs opacity-60 mt-0.5">{opt.name_en}</div>
                    </div>
                  </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Sets */}
          {chosen && sets.length > 0 && (() => {
            const nextIdx = sets.findIndex(s => !s.saved);
            return (
              <div className="space-y-2">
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
                    isActiveSet={idx === nextIdx}
                    onWeightFocus={onWeightFocus}
                    onWeightChange={onWeightChange}
                    onRepsChange={onRepsChange}
                    onSaveSet={onSaveSet}
                  />
                ))}
              </div>
            );
          })()}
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
  isActiveSet?: boolean;
  onWeightFocus: (id: number, idx: number) => void;
  onWeightChange: (id: number, idx: number, val: string) => void;
  onRepsChange: (id: number, idx: number, val: string) => void;
  onSaveSet: (id: number, idx: number) => void;
}

function SetRow({ setLog, setIndex, exerciseId, isActiveSet, onWeightFocus, onWeightChange, onRepsChange, onSaveSet }: SetRowProps) {
  const { set_number, weight_kg, reps, saved, is_pr } = setLog;

  return (
    <div className={`grid grid-cols-[2rem_1fr_1fr_2.5rem] gap-2 items-center rounded-xl px-1 py-1 transition-all duration-200 ${saved ? 'opacity-90' : ''} ${isActiveSet ? 'bg-blue-500/5 ring-1 ring-blue-500/40' : ''}`}>
      {/* Set number */}
      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 ${is_pr ? 'bg-yellow-600/40 text-yellow-300' : saved ? 'bg-green-800/40 text-green-400' : 'bg-gray-800 text-gray-400'}`}>
        {is_pr ? <Trophy className="w-4 h-4" /> : saved ? <Check className="w-4 h-4" /> : set_number}
      </div>

      {/* Weight input */}
      <input
        type="text"
        inputMode="decimal"
        pattern="[0-9]*\.?[0-9]*"
        placeholder="وزن"
        value={weight_kg}
        disabled={saved}
        onFocus={() => onWeightFocus(exerciseId, setIndex)}
        onChange={e => onWeightChange(exerciseId, setIndex, e.target.value)}
        className="w-full h-11 bg-gray-800 rounded-xl text-center text-white text-base font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
      />

      {/* Reps input */}
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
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
        aria-label="حفظ السيت"
        className={`w-11 h-11 rounded-xl flex items-center justify-center text-lg transition-colors duration-200 flex-shrink-0 ${
          saved
            ? 'bg-green-800/30 text-green-500'
            : (!weight_kg && !reps)
            ? 'bg-gray-800/50 text-gray-700'
            : 'bg-blue-600 text-white active:bg-blue-700'
        }`}
      >
        {saved ? <Check className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
      </button>
    </div>
  );
}

// ─── ProgressRing Component ───────────────────────────────────────────────────

function ProgressRing({ completed, total }: { completed: number; total: number }) {
  const size = 44;
  const stroke = 4;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = total > 0 ? completed / total : 0;
  const dashoffset = circumference * (1 - progress);
  const isComplete = total > 0 && completed === total;
  const color = isComplete ? '#10b981' : '#3b82f6';

  return (
    <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} stroke="#1f2937" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashoffset}
          style={{ transition: 'stroke-dashoffset 300ms ease, stroke 300ms ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-[11px] font-bold text-white tabular-nums">{completed}/{total}</span>
      </div>
    </div>
  );
}
