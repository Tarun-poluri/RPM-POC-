import type { BaselineMeasure, StaffAlert } from "./staff-patient-type";

export type AlertColleague = { id: string; name: string; role: string };

export type AlertHistoryItem = { id: string; time: string; text: string; tone: "urgent" | "review" | "ok" };

/** Everything the alert page shows. */
export type AlertDetail = Omit<StaffAlert, "owner" | "outcome"> & {
  fetchedAt: number;
  patient: {
    id: string;
    name: string;
    meta: string;
    phone: string;
    family: { label: string; phone: string } | null;
  };
  owner: string | null;
  isMine: boolean;
  /** The owner, or anyone in the care team once the owner's account is deactivated. */
  canHandOver: boolean;
  isOwnerInactive: boolean;
  acknowledgedAt: string | null;
  /** From opening to the first acknowledgement (BR-54). */
  minutesToAcknowledge: number | null;
  resolution: { outcome: string; note: string; at: string } | null;
  history: AlertHistoryItem[];
  /** Who the alert can be handed to. */
  colleagues: AlertColleague[];
  measures: BaselineMeasure[];
  /** Recent check-ins and the patient's other alerts. */
  earlier: { label: string; value: string }[];
};

export type ResolveInput = { outcome: string; note: string };
