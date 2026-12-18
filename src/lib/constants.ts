export const SYMPTOMS = [
  { key: 'cramps', label: 'Cramps' },
  { key: 'headache', label: 'Headache' },
  { key: 'bloating', label: 'Bloating' },
  { key: 'fatigue', label: 'Fatigue' },
  { key: 'acne', label: 'Acne' },
  { key: 'breast_tenderness', label: 'Breast tenderness' },
  { key: 'nausea', label: 'Nausea' },
  { key: 'backache', label: 'Backache' },
  { key: 'mood_swings', label: 'Mood swings' },
] as const;

export const MOODS = ['Calm', 'Happy', 'Low', 'Irritable', 'Anxious', 'Energetic'] as const;

export const FLOW_LEVELS = [
  { key: 'none', label: 'None' },
  { key: 'spotting', label: 'Spotting' },
  { key: 'light', label: 'Light' },
  { key: 'medium', label: 'Medium' },
  { key: 'heavy', label: 'Heavy' },
] as const;

export function symptomLabel(key: string): string {
  return SYMPTOMS.find((s) => s.key === key)?.label ?? key.replaceAll('_', ' ');
}
