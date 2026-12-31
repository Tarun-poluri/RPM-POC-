"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Card from "@/components/ui/card";
import { SelectField } from "@/components/ui/form-field";
import { saveReminder } from "@/store/actions/patient-action";
import { forError, forSuccess } from "@/utils/common-service";
import { NO_DATA, PATIENT_PATH } from "@/utils/constant";
import { formatDay } from "@/utils/format";
import PatientPage from "./ui/patient-page";
import ProfileRow from "./ui/profile-row";
import WatchCard from "./ui/watch-card";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setProfile } from "@/store/reducers/patient-reducer";
import { newest } from "@/utils/newest";
import type { ProfileProps } from "@/types/components/patient-type";

export default function Profile({ initialData }: ProfileProps) {
  const dispatch = useAppDispatch();
  const stored = useAppSelector((state) => state.patient.profile);
  const profile = newest(stored, initialData);
  useEffect(() => {
    dispatch(setProfile(profile));
  }, [dispatch, profile]);
  const [isLoading, setIsLoading] = useState(false);
  const { family, consentedOn } = profile;
  const { reminderTimes } = profile.options;
  const reminder = reminderTimes.find((option) => option.value === profile.reminderTime);

  const changeReminder = async (label: string) => {
    const option = reminderTimes.find((item) => item.label === label)!;
    setIsLoading(true);
    try {
      const res = await dispatch(saveReminder(option.value));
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
    <PatientPage title="Profile">
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div className="flex flex-col gap-5">
          <Card className="flex items-center gap-4">
            <span className="flex size-14 flex-none items-center justify-center rounded-full bg-info-soft text-xl font-bold">
              {profile.initials}
            </span>
            <div className="min-w-0">
              <p className="text-xl font-bold">{profile.name}</p>
              <p className="mt-0.5 text-[15px] text-muted">
                Patient code {profile.code} · {profile.careTeam}
              </p>
            </div>
          </Card>
          <Card className="divide-y divide-line-soft py-1!">
            <ProfileRow
              href={PATIENT_PATH.DETAILS}
              title="Your details"
              detail={[
                profile.dateOfBirth && `${formatDay(profile.dateOfBirth)} ${profile.dateOfBirth.slice(0, 4)}`,
                profile.city,
                profile.email,
              ]
                .filter(Boolean)
                .join(" · ")}
            />
            <ProfileRow
              href={PATIENT_PATH.HEALTH}
              title="Your health"
              detail={`Medicines: ${profile.medicines.length || NO_DATA} · ${profile.health ? "answers saved" : "not answered yet"}`}
            />
            <ProfileRow
              href={PATIENT_PATH.DETAILS}
              title="Family member who helps you"
              detail={
                family ? [`${family.name} (${family.relationship})`, family.email].filter(Boolean).join(" · ") : "Not added"
              }
            />
          </Card>
        </div>
        <div className="flex flex-col gap-5">
          <Card title="Settings">
            <SelectField
              label="Daily reminder time"
              options={reminderTimes.map((option) => option.label)}
              value={reminder?.label}
              disabled={isLoading}
              onChange={(event) => changeReminder(event.target.value)}
            />
          </Card>
          <WatchCard watch={profile.watch} fetchedAt={profile.fetchedAt} />
          <Card title="Consent and your data" className="flex flex-col gap-3.5">
            <p className="leading-relaxed">
              {consentedOn
                ? `Monitoring and sharing with your care team: agreed on ${formatDay(consentedOn)}.`
                : "You have not given consent yet."}
            </p>
            <Link href={PATIENT_PATH.CONSENT_NOTICE} className="font-semibold">
              What we collect and why
            </Link>
            <p className="text-sm text-muted">
              To withdraw consent or ask for your data to be deleted, speak to your nurse.
            </p>
          </Card>
        </div>
      </div>
    </PatientPage>
  );
}
