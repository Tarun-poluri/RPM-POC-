"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import Card from "@/components/ui/card";
import Chip from "@/components/ui/chip";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setHome } from "@/store/reducers/patient-reducer";
import { newest } from "@/utils/newest";
import type { ReadingStatus } from "@/types/patient-type";
import { EMERGENCY_NUMBERS, NO_DATA, PATIENT_PATH } from "@/utils/constant";
import PatientPage from "./ui/patient-page";
import WatchCard from "./ui/watch-card";
import WatchToday from "./ui/watch-today";
import type { HomeProps } from "@/types/components/patient-type";

const READINGS: Record<ReadingStatus, { label: string; tone: "ok" | "review" | "gap" }> = {
  within: { label: "Within your usual range", tone: "ok" },
  outside: { label: "Different from usual", tone: "review" },
  unknown: { label: NO_DATA, tone: "gap" },
};

export default function Home({ initialData }: HomeProps) {
  const dispatch = useAppDispatch();
  const stored = useAppSelector((state) => state.patient.home);
  const home = newest(stored, initialData);
  useEffect(() => {
    dispatch(setHome(home));
  }, [dispatch, home]);
  const readings = READINGS[home.readings];

  return (
    <PatientPage title={`${home.greeting}, ${home.firstName}`} subtitle={home.today}>
      <div className="grid items-start gap-5 lg:grid-cols-3">
        <div className="flex flex-col gap-5 lg:col-span-2">
          <section className="flex flex-col gap-[18px] rounded-[18px] bg-navy p-[26px] text-white">
            <div>
              <p className="text-[15px] font-semibold text-sky">Today&apos;s check-in</p>
              <p className="mt-1 text-[28px] font-bold">{home.checkedInToday ? "Done" : "Not done yet"}</p>
              <p className="mt-1 text-on-navy">4 questions · takes under a minute</p>
            </div>
            <ButtonLink href={PATIENT_PATH.CHECKIN} variant="sky" size="lg">
              {home.checkedInToday ? "Check in again" : "Start check-in"}
            </ButtonLink>
          </section>
          <Card
            title="This week"
            aside={
              <Link href={PATIENT_PATH.PROGRESS} className="text-[15px] font-semibold">
                See my progress
              </Link>
            }
          >
            <ul className="mt-2 divide-y divide-line-soft">
              <li className="flex justify-between gap-3 py-3.5">
                <span>Check-ins</span>
                <b>{home.checkinDays ? `${home.checkinDays} of 7 days` : NO_DATA}</b>
              </li>
              <li className="flex justify-between gap-3 py-3.5">
                <span>Watch worn at night</span>
                <b>{home.nightsWorn === null ? NO_DATA : `${home.nightsWorn} of 7 nights`}</b>
              </li>
              <li className="flex items-center justify-between gap-3 py-3.5">
                <span>Your readings</span>
                <Chip tone={readings.tone}>{readings.label}</Chip>
              </li>
            </ul>
          </Card>
        </div>
        <div className="flex flex-col gap-5">
          <WatchCard watch={home.watch} fetchedAt={home.fetchedAt} />
          {home.watch.linked && home.watch.live && <WatchToday />}
          <Card title="Need help?" className="flex flex-col gap-3">
            <p className="leading-normal">
              Your care team reviews your check-ins and readings. <b>No alert does not mean you are well.</b>{" "}
              If you feel worse, email your nurse.
            </p>
            <div className="flex flex-wrap gap-2.5">
              {home.clinicEmail && (
                <ButtonLink href={`mailto:${home.clinicEmail}`} variant="ghost">
                  Email your nurse
                </ButtonLink>
              )}
              <ButtonLink href={`tel:${EMERGENCY_NUMBERS[0]}`} variant="danger">
                Emergency: call {EMERGENCY_NUMBERS[0]}
              </ButtonLink>
            </div>
          </Card>
        </div>
      </div>
    </PatientPage>
  );
}
