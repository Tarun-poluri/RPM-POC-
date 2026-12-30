import "server-only";
import { AppError } from "@/server/errors/app-error";
import type { LimitChange, LimitsInput, StartingBaselineInput } from "@/types/staff-patient-type";
import { BASELINE_MEASURES, LIMIT_DAYS, LIMIT_REASON_MAX, LIMIT_RULES } from "@/utils/constant";

const isWhole = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;

function reasonFrom(value: unknown): string {
  const reason = typeof value === "string" ? value.trim() : "";
  if (!reason || reason.length > LIMIT_REASON_MAX) {
    throw new AppError(400, `Enter a reason of up to ${LIMIT_REASON_MAX} characters.`);
  }
  return reason;
}

function changeFrom(value: unknown): LimitChange {
  const change = (value ?? {}) as Record<string, unknown>;
  const rule = LIMIT_RULES.find((item) => item.rule === change.rule);
  if (!rule) {
    throw new AppError(400, "Choose a limit to change.");
  }
  if (change.useDefault === true) {
    return { rule: rule.rule, useDefault: true };
  }
  if (!isWhole(change.limit, rule.min, rule.max)) {
    throw new AppError(400, `${rule.measure}: enter a whole number from ${rule.min} to ${rule.max}.`);
  }
  if (rule.kind === "critical") {
    return { rule: rule.rule, useDefault: false, limit: change.limit };
  }
  if (!isWhole(change.days, LIMIT_DAYS.MIN, LIMIT_DAYS.MAX)) {
    throw new AppError(400, `${rule.measure}: enter ${LIMIT_DAYS.MIN} to ${LIMIT_DAYS.MAX} days.`);
  }
  return { rule: rule.rule, useDefault: false, limit: change.limit, days: change.days };
}

export function limitsInput(body: Record<string, unknown>): LimitsInput {
  const changes = Array.isArray(body.changes) ? body.changes.map(changeFrom) : [];
  if (!changes.length || new Set(changes.map((change) => change.rule)).size !== changes.length) {
    throw new AppError(400, "Change at least one limit, each only once.");
  }
  return { changes, reason: reasonFrom(body.reason) };
}

export function startingBaselineInput(body: Record<string, unknown>): StartingBaselineInput {
  const measure = BASELINE_MEASURES.find((item) => item.key === body.measure);
  if (!measure) {
    throw new AppError(400, "Choose a measurement.");
  }
  if (!isWhole(body.value, measure.min, measure.max)) {
    throw new AppError(400, `${measure.label}: enter a whole number from ${measure.min} to ${measure.max}.`);
  }
  return { measure: measure.key, value: body.value, reason: reasonFrom(body.reason) };
}
