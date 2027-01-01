"use client";

import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import Card from "@/components/ui/card";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { setWatchLink } from "@/store/actions/patient-action";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { forError, forSuccess } from "@/utils/common-service";
import { NO_DATA, PATIENT_PATH } from "@/utils/constant";
import { formatDay } from "@/utils/format";
import WatchIcon from "./watch-icon";
import type { WatchCardProps } from "@/types/components/patient-type";

/** Fitness watch status with connect or disconnect, shown on Home, Check-in and Profile. */
export default function WatchCard({ watch, fetchedAt }: WatchCardProps) {
  const saved = useAppSelector((state) => state.patient.profile);
  const { linked, lastReadingDay, live } = saved && saved.fetchedAt > fetchedAt ? saved.watch : watch;
  const dispatch = useAppDispatch();
  const [isLoading, setIsLoading] = useState(false);
  const [isAsking, setIsAsking] = useState(false);

  const disconnect = async () => {
    setIsLoading(true);
    try {
      const res = await dispatch(setWatchLink(false));
      if (!res.success) {
        return;
      }
      forSuccess(res.message);
    } catch (error) {
      forError((error as Error).message);
    } finally {
      setIsLoading(false);
      setIsAsking(false);
    }
  };

  return (
    <Card className="flex flex-wrap items-center gap-3.5">
      {linked && <WatchIcon />}
      <div className="min-w-0 flex-1" role="status">
        <p className="text-[17px] font-semibold">
          {!linked && "Fitness watch not connected"}
          {linked && (live ? "Fitness watch connected" : "Fitness watch connected (test mode)")}
        </p>
        <p className="mt-0.5 text-sm text-muted">
          {!linked && "Your care team can't get new watch readings."}
          {linked && (lastReadingDay ? `Latest reading: ${formatDay(lastReadingDay)}` : NO_DATA)}
        </p>
      </div>
      {linked && live && (
        <ButtonLink href={PATIENT_PATH.LINK_WATCH} size="sm">
          Connection code
        </ButtonLink>
      )}
      {linked ? (
        <Button
          variant="ghost"
          size="sm"
          disabled={isLoading}
          onClick={() => setIsAsking(true)}
        >
          Disconnect watch
        </Button>
      ) : (
        <ButtonLink href={PATIENT_PATH.LINK_WATCH} size="sm">
          Connect fitness watch
        </ButtonLink>
      )}
      <ConfirmDialog
        open={isAsking}
        title="Disconnect fitness watch?"
        message="Your care team stops getting new watch readings until you connect again."
        confirmLabel="Yes, disconnect"
        isLoading={isLoading}
        onConfirm={disconnect}
        onCancel={() => setIsAsking(false)}
      />
    </Card>
  );
}
