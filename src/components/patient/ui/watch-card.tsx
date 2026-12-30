"use client";

import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import Card from "@/components/ui/card";
import { setWatchLink } from "@/store/actions/patient-action";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { forError, forSuccess } from "@/utils/common-service";
import { PATIENT_PATH } from "@/utils/constant";
import { formatDay } from "@/utils/format";
import WatchIcon from "./watch-icon";
import type { WatchCardProps } from "@/types/components/patient-type";

/** Garmin watch status with connect or disconnect, shown on Home, Check-in and Profile. */
export default function WatchCard({ watch, fetchedAt }: WatchCardProps) {
  const saved = useAppSelector((state) => state.patient.profile);
  const { linked, lastReadingDay } = saved && saved.fetchedAt > fetchedAt ? saved.watch : watch;
  const dispatch = useAppDispatch();
  const [isLoading, setIsLoading] = useState(false);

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
    }
  };

  return (
    <Card className="flex flex-wrap items-center gap-3.5">
      {linked && <WatchIcon />}
      <div className="min-w-0 flex-1" role="status">
        <p className="text-[17px] font-semibold">
          {linked ? "Garmin watch connected (test mode)" : "Garmin watch not connected"}
        </p>
        <p className="mt-0.5 text-sm text-muted">
          {!linked && "Your care team can't get new watch readings."}
          {linked && (lastReadingDay ? `Latest reading: ${formatDay(lastReadingDay)}` : "No readings yet.")}
        </p>
      </div>
      {linked ? (
        <Button
          variant="ghost"
          size="sm"
          disabled={isLoading}
          onClick={disconnect}
        >
          Disconnect Garmin
        </Button>
      ) : (
        <ButtonLink href={PATIENT_PATH.LINK_WATCH} size="sm">
          Connect Garmin
        </ButtonLink>
      )}
    </Card>
  );
}
