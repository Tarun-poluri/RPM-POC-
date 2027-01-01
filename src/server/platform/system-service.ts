import "server-only";
import { isRookConfigured } from "@/server/watch/rook-api";
import { careData, formatWhen } from "@/server/care/context";
import { AppError } from "@/server/errors/app-error";
import { requirePlatformAdmin } from "@/server/staff/context";
import type { FailedMessage, ServiceStatus, SystemStatus } from "@/types/system-type";
import { HEARTBEAT_STALE_MS, MESSAGE_CHANNELS, QUEUE_STALE_MS } from "@/utils/constant";

/** `rpm_platform_status()`: counts and times only. */
type Snapshot = {
  lastTickAt: string | null;
  lastAlarmAt: string | null;
  channels: Record<string, { recorded: number; failed: number }>;
  queued: number;
  oldestQueuedAt: string | null;
  linkedWatches: number;
  recentlySynced: number;
  lastEventAt: string | null;
};

type FailedRow = { id: string; patient_code: string; channel: string; attempts: number; created_at: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** "12 s", "5 min", "3 h" or "2 days" since then. */
function since(value: string) {
  const seconds = Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) {
    return `${seconds} s`;
  }
  if (seconds < 3600) {
    return `${Math.floor(seconds / 60)} min`;
  }
  return seconds < 86_400 ? `${Math.floor(seconds / 3600)} h` : `${Math.floor(seconds / 86_400)} days`;
}

function engine({ lastTickAt, lastAlarmAt }: Snapshot): ServiceStatus {
  const isRunning = !!lastTickAt && Date.now() - new Date(lastTickAt).getTime() <= HEARTBEAT_STALE_MS;
  const lastRun = lastTickAt ? `Runs every 30 s · last run ${since(lastTickAt)} ago` : "It has never run";
  const alarm = lastAlarmAt
    ? `Last missed-heartbeat alarm ${formatWhen(lastAlarmAt)}: recorded in test mode, nobody was told`
    : "A 2 minute gap is recorded as an alarm (test mode: nobody is told)";
  return {
    name: "Alert engine",
    state: isRunning ? "ok" : "look",
    status: isRunning ? "Working" : "Needs a look",
    detail: `${lastRun}. ${alarm}.`,
  };
}

/** One card for the channels named: no provider is connected, so it is test mode unless something failed. */
function messaging(name: string, channels: string[], snapshot: Snapshot): ServiceStatus {
  const total = (key: "recorded" | "failed") =>
    channels.reduce((sum, channel) => sum + (snapshot.channels[channel]?.[key] ?? 0), 0);
  const failed = total("failed");
  return {
    name,
    state: failed ? "look" : "test",
    status: failed ? `${failed} failed` : "Test mode",
    detail: `No provider is connected, so nothing is sent. ${total("recorded")} recorded in the last 24 h.`,
  };
}

function queue({ queued, oldestQueuedAt }: Snapshot): ServiceStatus {
  const isStuck = !!oldestQueuedAt && Date.now() - new Date(oldestQueuedAt).getTime() > QUEUE_STALE_MS;
  return {
    name: "Message queue",
    state: isStuck ? "look" : "ok",
    status: isStuck ? "Needs a look" : "Working",
    detail: `${queued} waiting${oldestQueuedAt ? ` · oldest ${since(oldestQueuedAt)}` : ""}`,
  };
}

function watchData({ linkedWatches, recentlySynced, lastEventAt }: Snapshot): ServiceStatus {
  const last = lastEventAt ? `last event received ${since(lastEventAt)} ago` : "no event received yet";
  const synced = `${recentlySynced} of ${linkedWatches} linked watches sent data in the last 24 h.`;
  const isLive = isRookConfigured() && !!process.env.ROOK_SIGNING_KEY;
  return {
    name: "Fitness watch data (ROOK)",
    state: isLive ? "ok" : "test",
    status: isLive ? "Set up" : "Test mode",
    detail: isLive
      ? `ROOK keys are set, ${last}. ${synced}`
      : `ROOK is not set up: only signed test events arrive, ${last}. ${synced}`,
  };
}

/** The platform admin's status screen (FEAT-16 5). */
export async function getSystemStatus(): Promise<SystemStatus> {
  const { supabase } = await requirePlatformAdmin();
  const [status, failed] = await Promise.all([
    supabase.rpc("rpm_platform_status"),
    supabase.rpc("rpm_failed_messages"),
  ]);
  const snapshot = careData(status) as Snapshot;
  // Messages that failed on a channel no longer used cannot be sent again, so they are left out.
  const byEmail = (careData(failed) as FailedRow[]).filter((row) => row.channel in MESSAGE_CHANNELS);
  const failures: FailedMessage[] = byEmail.map((row) => ({
    id: row.id,
    patientCode: row.patient_code,
    channel: MESSAGE_CHANNELS[row.channel] ?? row.channel,
    createdAt: formatWhen(row.created_at),
    attempts: row.attempts,
  }));

  return {
    services: [
      watchData(snapshot),
      engine(snapshot),
      messaging("Email", ["email"], snapshot),
      queue(snapshot),
      {
        name: "Database and sign-in",
        state: "ok",
        status: "Working",
        detail: "Answered this page's request · Mumbai region",
      },
    ],
    failures,
    failedTotal: snapshot.channels.email?.failed ?? 0,
    fetchedAt: Date.now(),
  };
}

/** Sends a failed message through the adapter again, which only records it (FEAT-16 6). */
export async function retryMessage(id: string): Promise<SystemStatus> {
  if (!UUID.test(id)) {
    throw new AppError(404, "Message not found.");
  }
  const { supabase } = await requirePlatformAdmin();
  careData(await supabase.rpc("rpm_retry_message", { p_id: id }));
  return getSystemStatus();
}
