"use client";

import { Button, ButtonLink } from "@/components/ui/button";
import Card from "@/components/ui/card";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { disconnectWatch } from "@/store/reducers/watch-reducer";
import { PATIENT_PATH } from "@/utils/constant";
import WatchIcon from "./watch-icon";

/** Garmin watch status with connect or disconnect, shown on Home, Check-in and Profile. */
export default function WatchCard() {
  const linked = useAppSelector((state) => state.watch.linked);
  const dispatch = useAppDispatch();

  return (
    <Card className="flex flex-wrap items-center gap-3.5">
      {linked && <WatchIcon />}
      <div className="min-w-0 flex-1" role="status">
        <p className="text-[17px] font-semibold">
          {linked ? "Watch synced at 06:40 today" : "Garmin watch not connected"}
        </p>
        <p className="mt-0.5 text-sm text-muted">
          {linked ? "Garmin · linked" : "Your care team can't get new watch readings."}
        </p>
      </div>
      {linked ? (
        <Button variant="ghost" size="sm" onClick={() => dispatch(disconnectWatch())}>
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
