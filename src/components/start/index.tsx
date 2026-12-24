import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import Card from "@/components/ui/card";
import Chip from "@/components/ui/chip";
import PageHeader from "@/components/ui/page-header";
import { PUBLIC_PATH } from "@/utils/constant";
import type { RoleFlow } from "@/utils/mock-data/start";

interface StartProps {
  flows: RoleFlow[];
}

export default function Start({ flows }: StartProps) {
  return (
    <main className="mx-auto flex w-full max-w-[1180px] flex-col gap-7 px-8 py-14">
      <div className="flex flex-col items-start gap-2">
        <Chip tone="info">COPD remote monitoring · POC</Chip>
        <PageHeader
          className="w-full"
          title="One flow per role"
          subtitle="Each person sees only what they need, with one main action on every screen. Click a step to open it."
          action={<ButtonLink href={PUBLIC_PATH.LOGIN}>Start with the patient</ButtonLink>}
        />
      </div>
      {flows.map((flow) => (
        <Card key={flow.role} className="flex flex-wrap items-start gap-x-8 gap-y-5">
          <div className="min-w-0 flex-[1_1_240px]">
            <h2 className="text-xl font-bold">{flow.role}</h2>
            <p className="mt-1 text-[15px] leading-[1.45] text-muted">{flow.summary}</p>
          </div>
          <div className="flex min-w-0 flex-[3_1_640px] flex-wrap items-center gap-2">
            {flow.steps.map((step, index) => (
              <span key={step.href} className="flex items-center gap-2">
                {index > 0 && <span aria-hidden="true" className="text-dash">→</span>}
                <ButtonLink href={step.href} variant="ghost" size="sm">
                  {step.label}
                </ButtonLink>
              </span>
            ))}
            {flow.also && (
              <p className="mt-1 w-full text-sm text-muted">
                Also:
                {flow.also.map((item) => (
                  <Link key={item.href} href={item.href} className="ml-3 inline-block">
                    {item.label}
                  </Link>
                ))}
              </p>
            )}
          </div>
        </Card>
      ))}
      <p className="text-sm text-muted">
        Messages show the patient code (P-0042), never a name. The app flags readings for clinician
        review. All data on these screens is sample data.
      </p>
    </main>
  );
}
