/**
 * Clinic default limits for the alert rules. UNSIGNED PLACEHOLDERS (BR-20, OQ-08): no clinician has
 * signed them off, so no real patient may be monitored with them.
 *
 * This is the only place they are written. `npm run db:seed` copies them to `rpm_threshold_versions`,
 * where the engine reads the newest version. Any change needs a new `version`.
 */
export const THRESHOLDS = {
  version: 2,
  signedOff: false,
  /** Check-in answers that are red flags (BR-07). */
  redFlags: { breathing: ["much_worse"] },
  /** An SpO2 the patient enters below this is critical (BR-08). */
  criticalSpo2: 88,
  /** Watch days older than this are not looked at. */
  lookbackDays: 7,
  /** A watch value outside its limit on this many days in a row is sustained (BR-12). Never under 2 (BR-11). */
  watch: {
    watch_spo2: { column: "spo2_overnight", direction: "below", limit: 90, days: 2 },
    watch_resting_hr: { column: "resting_hr", direction: "above", limit: 100, days: 2 },
    watch_breathing_rate: { column: "breathing_rate", direction: "above", limit: 22, days: 2 },
  },
  /**
   * Personal baseline (BR-23 to BR-25). A measurement's baseline needs `minDays` of the last `windowDays`,
   * and is the median of the last `windowDays` usable days. "Far" is more than `spreads` times the
   * patient's usual spread (median distance from the median, never taken as less than `minSpread`),
   * in the one direction that matters, on `days` days in a row (BR-12).
   */
  baseline: {
    windowDays: 14,
    minDays: 10,
    rules: {
      baseline_spo2: { column: "spo2_overnight", direction: "below", spreads: 3, minSpread: 1, days: 2 },
      baseline_resting_hr: { column: "resting_hr", direction: "above", spreads: 3, minSpread: 3, days: 2 },
      baseline_breathing_rate: { column: "breathing_rate", direction: "above", spreads: 3, minSpread: 1, days: 2 },
      baseline_sleep: { column: "sleep_minutes", direction: "below", spreads: 3, minSpread: 30, days: 2 },
    },
  },
  /** Hours without watch data before a task (BR-14). */
  dataGapHours: 24,
  /** Days without a check-in, in a row, before a task (BR-17). */
  missedCheckinDays: 2,
} as const;
