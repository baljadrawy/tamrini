/**
 * أيقونات العضلات — تحويل مجموعة العضلة إلى أيقونة Lucide موحّدة.
 * Shared so the session, schedule editor, and pickers stay consistent.
 */
import { Dumbbell, Footprints, type LucideIcon } from 'lucide-react';

const MUSCLE_ICON: Record<string, LucideIcon> = {
  chest: Dumbbell,
  biceps: Dumbbell,
  back: Dumbbell,
  triceps: Dumbbell,
  shoulders: Dumbbell,
  traps: Dumbbell,
  legs: Footprints,
};

export function muscleIcon(group: string | null | undefined): LucideIcon {
  return MUSCLE_ICON[group ?? ''] ?? Dumbbell;
}
