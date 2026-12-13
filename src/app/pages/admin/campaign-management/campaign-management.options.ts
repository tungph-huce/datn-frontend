export function campaignAcademicYears(): string[] {
  const currentYear = new Date().getFullYear();
  return Array.from(
    { length: 5 },
    (_, index) => `${currentYear - index}-${currentYear - index + 1}`
  );
}

export const CAMPAIGN_SEMESTERS = [
  { value: 1, label: 'Học kỳ 1' },
  { value: 2, label: 'Học kỳ 2' },
  { value: 3, label: 'Học kỳ Hè' },
];
