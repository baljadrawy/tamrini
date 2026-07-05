'use client';

import { useEffect, useState, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { apiFetch, basePath, haptic, exerciseImg } from '@/lib/api';
import { muscleIcon } from '@/components/icons';
import { ChevronLeft, ChevronUp, ChevronDown, X, Plus, Check, Trash2, Search } from 'lucide-react';

interface Exercise {
  id: number;
  name_ar: string;
  name_en: string | null;
  muscle_group: string | null;
  image: string | null;
}

interface DayExercise extends Exercise {
  sort_order: number;
}

const MUSCLE_AR: Record<string, string> = {
  chest: 'صدر', back: 'ظهر', biceps: 'بايسبس', triceps: 'ترايسبس',
  shoulders: 'أكتاف', traps: 'ترابيس', legs: 'أرجل',
};

export default function DayEditorPage() {
  const params = useParams();
  const router = useRouter();
  const dayId = params.dayId as string;

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [slots, setSlots] = useState<Exercise[][]>([]);
  const [catalog, setCatalog] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [picker, setPicker] = useState<{ targetSlot: number | null } | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    Promise.all([
      apiFetch(`/api/days/${dayId}/exercises`).then(r => r.ok ? r.json() : null),
      apiFetch('/api/exercises').then(r => r.ok ? r.json() : []),
    ]).then(([dayData, catalogData]: [
      { day: { name_ar: string; description_ar: string | null }, exercises: DayExercise[] } | null,
      Exercise[],
    ]) => {
      if (dayData) {
        setName(dayData.day.name_ar);
        setDescription(dayData.day.description_ar ?? '');
        const map = new Map<number, Exercise[]>();
        dayData.exercises.forEach(ex => {
          const g = map.get(ex.sort_order) || [];
          g.push({ id: ex.id, name_ar: ex.name_ar, name_en: ex.name_en, muscle_group: ex.muscle_group, image: ex.image });
          map.set(ex.sort_order, g);
        });
        setSlots(Array.from(map.entries()).sort(([a], [b]) => a - b).map(([, v]) => v));
      }
      setCatalog(catalogData);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [dayId]);

  function moveSlot(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= slots.length) return;
    haptic(8);
    const next = [...slots];
    [next[idx], next[target]] = [next[target], next[idx]];
    setSlots(next);
  }

  function removeExercise(slotIdx: number, exIdx: number) {
    haptic(8);
    const next = slots.map((s, i) => i === slotIdx ? s.filter((_, j) => j !== exIdx) : s);
    setSlots(next.filter(s => s.length > 0));
  }

  function addFromCatalog(ex: Exercise) {
    haptic(12);
    if (picker?.targetSlot == null) {
      setSlots([...slots, [ex]]);
    } else {
      const ti = picker.targetSlot;
      setSlots(slots.map((s, i) =>
        i === ti && !s.some(e => e.id === ex.id) ? [...s, ex] : s
      ));
    }
    setPicker(null);
    setSearch('');
  }

  async function save() {
    if (saving) return;
    haptic(20);
    setSaving(true);
    try {
      const res = await apiFetch(`/api/days/${dayId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name_ar: name.trim(),
          description_ar: description.trim(),
          slots: slots.map(s => s.map(e => e.id)),
        }),
      });
      if (res.ok) {
        haptic(30);
        router.push(`${basePath}/schedule`);
      } else {
        setSaving(false);
      }
    } catch {
      setSaving(false);
    }
  }

  async function deleteDay() {
    if (deleting) return;
    haptic(20);
    setDeleting(true);
    try {
      const res = await apiFetch(`/api/days/${dayId}`, { method: 'DELETE' });
      if (res.ok) {
        router.push(`${basePath}/schedule`);
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error === 'has_sessions'
          ? 'لا يمكن حذف يوم له جلسات مسجلة'
          : 'تعذر حذف اليوم');
        setDeleting(false);
        setConfirmDelete(false);
      }
    } catch {
      setDeleting(false);
    }
  }

  const usedIds = useMemo(() => new Set(slots.flat().map(e => e.id)), [slots]);
  const totalExercises = useMemo(() => slots.flat().length, [slots]);

  if (loading) {
    return (
      <main className="min-h-dvh bg-black px-4" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 16px)' }}>
        <div className="h-12 bg-gray-900 rounded-2xl animate-pulse mb-4" />
        <div className="space-y-3">
          {[1, 2, 3].map(i => <div key={i} className="h-24 bg-gray-900 rounded-3xl animate-pulse" />)}
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-black px-4 pb-36" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 16px)' }}>
      {/* Header */}
      <div className="flex items-center gap-3 mb-6 pt-2">
        <button
          onClick={() => router.push(`${basePath}/schedule`)}
          className="w-11 h-11 -mr-2 flex items-center justify-center active:opacity-60"
          aria-label="رجوع"
        >
          <ChevronLeft className="w-7 h-7 text-gray-400" />
        </button>
        <h1 className="text-2xl font-bold text-white flex-1">تعديل اليوم</h1>
      </div>

      {/* Day name + description card */}
      <div className="bg-gray-900 border border-white/5 rounded-3xl p-4 mb-5 space-y-4">
        <div>
          <label className="text-gray-400 text-xs font-medium mb-2 block">اسم اليوم</label>
          <input
            type="text"
            value={name}
            onChange={e => setName(e.target.value)}
            maxLength={100}
            placeholder="مثال: صدر وبايسبس"
            className="w-full h-12 bg-gray-800 rounded-xl px-4 text-white text-base font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="text-gray-400 text-xs font-medium mb-2 block">الوصف <span className="text-gray-600">(اختياري)</span></label>
          <input
            type="text"
            value={description}
            onChange={e => setDescription(e.target.value)}
            maxLength={200}
            placeholder="مثال: صدر 6 تمارين + بايسبس 4"
            className="w-full h-12 bg-gray-800 rounded-xl px-4 text-white text-base focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Exercises section */}
      <div className="flex items-center justify-between mb-3 px-1">
        <h2 className="text-white font-bold text-lg">التمارين</h2>
        <span className="text-xs text-gray-400 bg-gray-800 px-2.5 py-1 rounded-full">
          {slots.length} خانة · {totalExercises} تمرين
        </span>
      </div>

      <div className="space-y-3">
        {slots.length === 0 && (
          <div className="text-center py-8 text-gray-600 text-sm border border-dashed border-gray-800 rounded-3xl">
            لا توجد تمارين بعد — أضف تمريناً للبدء
          </div>
        )}

        {slots.map((slot, slotIdx) => {
          const isAlt = slot.length > 1;
          return (
            <div key={slotIdx} className="bg-gray-900 border border-white/5 rounded-3xl overflow-hidden">
              {/* Slot header */}
              <div className="flex items-center gap-2 px-4 py-2.5 bg-white/[0.03]">
                <span className="w-7 h-7 rounded-full bg-blue-600 text-white text-sm font-bold flex items-center justify-center flex-shrink-0">
                  {slotIdx + 1}
                </span>
                {isAlt && (
                  <span className="text-[11px] font-medium text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded-full">
                    بدائل · اختر واحداً وقت التمرين
                  </span>
                )}
                <div className="flex-1" />
                <button
                  onClick={() => moveSlot(slotIdx, -1)}
                  disabled={slotIdx === 0}
                  className="w-9 h-9 rounded-xl bg-gray-800 active:bg-gray-700 disabled:opacity-25 flex items-center justify-center text-gray-200"
                  aria-label="نقل للأعلى"
                ><ChevronUp className="w-5 h-5" /></button>
                <button
                  onClick={() => moveSlot(slotIdx, 1)}
                  disabled={slotIdx === slots.length - 1}
                  className="w-9 h-9 rounded-xl bg-gray-800 active:bg-gray-700 disabled:opacity-25 flex items-center justify-center text-gray-200"
                  aria-label="نقل للأسفل"
                ><ChevronDown className="w-5 h-5" /></button>
              </div>

              {/* Exercises */}
              <div className="p-3 space-y-2">
                {slot.map((ex, exIdx) => {
                  const MIcon = muscleIcon(ex.muscle_group);
                  return (
                  <div key={ex.id} className="flex items-center gap-3 bg-gray-800/70 rounded-2xl p-2.5">
                    <div className="w-12 h-12 rounded-xl overflow-hidden bg-white flex-shrink-0 flex items-center justify-center">
                      {ex.image
                        ? <img src={exerciseImg(ex.image)} alt={ex.name_en ?? ''} className="w-full h-full object-contain p-1" />
                        : <MIcon className="w-6 h-6 text-gray-700" />}
                    </div>
                    <div className="flex-1 min-w-0 text-right">
                      <p className="text-white text-sm font-semibold truncate">{ex.name_ar}</p>
                      {ex.name_en && <p className="text-gray-500 text-xs truncate">{ex.name_en}</p>}
                    </div>
                    <button
                      onClick={() => removeExercise(slotIdx, exIdx)}
                      className="w-9 h-9 rounded-xl bg-red-500/15 active:bg-red-500/30 flex items-center justify-center text-red-400 flex-shrink-0"
                      aria-label="حذف التمرين"
                    ><X className="w-4 h-4" /></button>
                  </div>
                  );
                })}

                <button
                  onClick={() => { haptic(8); setPicker({ targetSlot: slotIdx }); }}
                  className="w-full py-2.5 rounded-2xl bg-gray-800/40 active:bg-gray-800 text-gray-300 text-sm font-medium border border-white/5 flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> إضافة بديل
                </button>
              </div>
            </div>
          );
        })}

        {/* Add exercise — prominent */}
        <button
          onClick={() => { haptic(8); setPicker({ targetSlot: null }); }}
          className="w-full bg-blue-600 active:bg-blue-700 text-white font-bold text-base py-4 rounded-3xl flex items-center justify-center gap-2 transition-colors duration-200"
        >
          <Plus className="w-5 h-5" />
          <span>إضافة تمرين</span>
        </button>
      </div>

      {/* Delete day */}
      <div className="mt-8">
        {confirmDelete ? (
          <div className="flex gap-3">
            <button
              onClick={() => { haptic(8); setConfirmDelete(false); }}
              className="flex-1 bg-gray-800 active:bg-gray-700 text-white font-semibold py-3.5 rounded-2xl"
            >إلغاء</button>
            <button
              onClick={deleteDay}
              disabled={deleting}
              className="flex-[2] bg-red-600 active:bg-red-700 disabled:opacity-50 text-white font-semibold py-3.5 rounded-2xl"
            >{deleting ? 'جاري الحذف...' : 'تأكيد حذف اليوم'}</button>
          </div>
        ) : (
          <button
            onClick={() => { haptic(10); setConfirmDelete(true); }}
            className="w-full bg-red-500/10 active:bg-red-500/20 text-red-400 text-sm font-semibold py-3.5 rounded-2xl flex items-center justify-center gap-2"
          >
            <Trash2 className="w-4 h-4" />
            <span>حذف هذا اليوم</span>
          </button>
        )}
      </div>

      {/* Sticky save bar */}
      <div
        className="fixed bottom-0 left-0 right-0 px-4 bg-gradient-to-t from-black via-black/95 to-transparent pt-8"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }}
      >
        <button
          onClick={save}
          disabled={saving || !name.trim()}
          className="w-full bg-green-600 active:bg-green-700 disabled:bg-gray-800 disabled:text-gray-500 text-white font-bold text-lg py-4 rounded-3xl shadow-lg shadow-green-900/30 transition-colors duration-200 flex items-center justify-center gap-2"
        >
          {saving ? 'جاري الحفظ...' : <><Check className="w-5 h-5" /> حفظ التغييرات</>}
        </button>
      </div>

      {/* Catalog picker */}
      {picker && (
        <CatalogPicker
          mode={picker.targetSlot == null ? 'new' : 'alt'}
          catalog={catalog}
          usedIds={usedIds}
          search={search}
          onSearch={setSearch}
          onPick={addFromCatalog}
          onClose={() => { setPicker(null); setSearch(''); }}
        />
      )}
    </main>
  );
}

// ─── Catalog Picker ───────────────────────────────────────────────────────────

function CatalogPicker({
  mode, catalog, usedIds, search, onSearch, onPick, onClose,
}: {
  mode: 'new' | 'alt';
  catalog: Exercise[];
  usedIds: Set<number>;
  search: string;
  onSearch: (v: string) => void;
  onPick: (ex: Exercise) => void;
  onClose: () => void;
}) {
  const grouped = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = q
      ? catalog.filter(e =>
          e.name_ar.toLowerCase().includes(q) ||
          (e.name_en ?? '').toLowerCase().includes(q))
      : catalog;
    const map = new Map<string, Exercise[]>();
    filtered.forEach(e => {
      const k = e.muscle_group ?? 'other';
      const g = map.get(k) || [];
      g.push(e);
      map.set(k, g);
    });
    return Array.from(map.entries());
  }, [catalog, search]);

  return (
    <div className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-end" onClick={onClose}>
      <div
        className="w-full bg-gray-950 rounded-t-3xl border-t border-white/10 flex flex-col"
        style={{ maxHeight: '88dvh', paddingBottom: 'calc(env(safe-area-inset-bottom) + 12px)' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="p-4 pb-3">
          <div className="w-10 h-1 bg-gray-700 rounded-full mx-auto mb-4" />
          <h3 className="text-white font-bold text-lg text-center mb-1">
            {mode === 'new' ? 'إضافة تمرين' : 'إضافة بديل'}
          </h3>
          <p className="text-gray-500 text-xs text-center mb-3">
            {mode === 'new' ? 'اختر تمريناً من الكتالوج' : 'اختر تمريناً بديلاً لنفس الخانة'}
          </p>
          <div className="relative">
            <Search className="w-5 h-5 text-gray-500 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={e => onSearch(e.target.value)}
              placeholder="ابحث عن تمرين..."
              className="w-full h-12 bg-gray-900 border border-gray-800 rounded-xl ps-11 pe-4 text-white text-base focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>
        <div className="overflow-y-auto px-4 scroll-container">
          {grouped.length === 0 && (
            <p className="text-gray-500 text-center py-12">لا توجد نتائج</p>
          )}
          {grouped.map(([muscle, exercises]) => (
            <div key={muscle} className="mb-4">
              <h4 className="text-gray-400 text-xs font-bold mb-2 sticky top-0 bg-gray-950 py-1.5">
                {MUSCLE_AR[muscle] ?? muscle}
              </h4>
              <div className="space-y-2">
                {exercises.map(ex => {
                  const used = usedIds.has(ex.id);
                  const MIcon = muscleIcon(ex.muscle_group);
                  return (
                    <button
                      key={ex.id}
                      onClick={() => !used && onPick(ex)}
                      disabled={used}
                      className={`w-full flex items-center gap-3 rounded-2xl p-2.5 ${
                        used ? 'bg-gray-900/40 opacity-40' : 'bg-gray-900 active:bg-gray-800'
                      }`}
                    >
                      <div className="w-12 h-12 rounded-xl overflow-hidden bg-white flex-shrink-0 flex items-center justify-center">
                        {ex.image
                          ? <img src={exerciseImg(ex.image)} alt={ex.name_en ?? ''} className="w-full h-full object-contain p-1" />
                          : <MIcon className="w-6 h-6 text-gray-700" />}
                      </div>
                      <div className="flex-1 min-w-0 text-right">
                        <p className="text-white text-sm font-semibold truncate">{ex.name_ar}</p>
                        {ex.name_en && <p className="text-gray-500 text-xs truncate">{ex.name_en}</p>}
                      </div>
                      <span className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                        used ? 'text-gray-600' : 'bg-blue-600 text-white'
                      }`}>
                        {used ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
