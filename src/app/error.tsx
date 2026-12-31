"use client";

import { Button } from "@/components/ui/button";
import Notice from "@/components/ui/notice";
import type { PageErrorProps } from "@/types/components/app-type";

/** Any page outside the patient screens that failed to load. */
export default function PageError({ unstable_retry }: PageErrorProps) {
  return (
    <main className="mx-auto flex w-full max-w-[600px] flex-col gap-[18px] px-6 py-12">
      <h1 className="text-[34px] font-bold leading-[1.1]">We couldn&apos;t load this page</h1>
      <Notice tone="danger" role="alert">
        Check your connection and try again.
      </Notice>
      <Button size="lg" onClick={() => unstable_retry()}>
        Try again
      </Button>
    </main>
  );
}
