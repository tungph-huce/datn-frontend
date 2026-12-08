export interface RubricCriterion {
  id: string;
  name: string;
  description: string;
  alphaWeight: number;
  m1Weight: number;
  m2Weight: number;
  selectedScore?: number | null;
  comment?: string;
  levels: { level: number; label: string; range: string; description: string }[];
}

export type Stage = 'M1' | 'M2';
export type Tab = 'M1' | 'M2' | 'SUMMARY';

