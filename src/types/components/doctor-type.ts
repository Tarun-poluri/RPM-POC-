export type LimitRow = {
  measure: string;
  source: string;
  clinicDefault: string;
  custom?: { above: number; days: number };
};
