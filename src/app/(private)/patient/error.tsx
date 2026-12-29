"use client";

import { Button } from "@/components/ui/button";
import Notice from "@/components/ui/notice";
import { EMERGENCY_NOTICE } from "@/utils/constant";
import type { PatientErrorProps } from "@/types/components/app-type";

export default function PatientError({ unstable_retry }: PatientErrorProps) {
  return (
    <div className="mx-auto flex w-full max-w-[600px] flex-col gap-[18px] px-6 py-12">
      <h1 className="text-[34px] font-bold leading-[1.1]">We couldn&apos;t load this page</h1>
      <Notice tone="danger" role="alert">
        Check your connection and try again. {EMERGENCY_NOTICE}.
      </Notice>
      <Button size="lg" onClick={() => unstable_retry()}>
        Try again
      </Button>
    </div>
  );
}
