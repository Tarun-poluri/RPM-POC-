"use client";

import Image from "next/image";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import Card from "@/components/ui/card";
import { getWatchConnection } from "@/store/actions/patient-action";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { forError } from "@/utils/common-service";

/** The code that ties the phone to the patient, shown once the watch is linked and ROOK is set up. */
export default function WatchConnect() {
  const connection = useAppSelector((state) => state.patient.watchConnection);
  const dispatch = useAppDispatch();
  const [isLoading, setIsLoading] = useState(false);

  const load = async () => {
    setIsLoading(true);
    try {
      const res = await dispatch(getWatchConnection());
      if (!res.success) {
        return;
      }
    } catch (error) {
      forError((error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card title="Connect your watch app">
      <div className="mt-2.5 flex flex-col gap-3 leading-relaxed">
        <p>
          <b>Noise, boAt, Fire-Boltt and other watches:</b> install <b>ROOK App</b> on your phone, then scan this
          code or open the link on that phone.
        </p>
        <Button variant="ghost" onClick={load} disabled={isLoading}>
          {isLoading ? "Please wait…" : "Get my connection code"}
        </Button>
        {connection?.qrCode && (
          <Image src={connection.qrCode} alt="Connection code for ROOK App" width={220} height={220} />
        )}
        {connection?.appLink && (
          <a className="font-semibold underline" href={connection.appLink} target="_blank" rel="noreferrer">
            Open in ROOK App
          </a>
        )}
        {connection?.garminUrl && (
          <a className="font-semibold underline" href={connection.garminUrl} target="_blank" rel="noreferrer">
            Garmin watch? Sign in to Garmin instead
          </a>
        )}
      </div>
    </Card>
  );
}
