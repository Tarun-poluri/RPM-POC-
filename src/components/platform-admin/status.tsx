"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import Card from "@/components/ui/card";
import Chip from "@/components/ui/chip";
import DataTable from "@/components/ui/data-table";
import PageHeader from "@/components/ui/page-header";
import { loadSystemStatus, retryMessage } from "@/store/actions/system-action";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import type { StatusProps } from "@/types/components/platform-admin-type";
import type { Column } from "@/types/components/ui-type";
import type { FailedMessage } from "@/types/system-type";
import { forError, forSuccess } from "@/utils/common-service";
import { STATUS_REFRESH_MS } from "@/utils/constant";
import { newest } from "@/utils/newest";
import ServiceCard from "./ui/service-card";

export default function Status({ initialData }: StatusProps) {
  const dispatch = useAppDispatch();
  const stored = useAppSelector((state) => state.system.status);
  const { services, failures, failedTotal } = newest(stored, initialData);
  const [retrying, setRetrying] = useState("");
  const issues = services.filter((service) => service.state === "look").length;

  useEffect(() => {
    const refresh = async () => {
      try {
        const res = await dispatch(loadSystemStatus());
        if (!res.success) {
          forError(res.message);
        }
      } catch (error) {
        forError((error as Error).message);
      }
    };
    const timer = window.setInterval(refresh, STATUS_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [dispatch]);

  const retry = async (id: string) => {
    setRetrying(id);
    try {
      const res = await dispatch(retryMessage(id));
      if (!res.success) {
        forError(res.message);
        return;
      }
      forSuccess(res.message);
    } catch (error) {
      forError((error as Error).message);
    } finally {
      setRetrying("");
    }
  };

  const columns: Column<FailedMessage>[] = [
    { header: "Patient code", width: "22%", render: (message) => <b>{message.patientCode}</b> },
    { header: "Channel", width: "20%", render: (message) => message.channel },
    { header: "Created", width: "28%", render: (message) => message.createdAt },
    { header: "Attempts", width: "16%", render: (message) => message.attempts },
    {
      header: "Action",
      width: "14%",
      hideHeader: true,
      render: (message) => (
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Retry ${message.channel} message for ${message.patientCode}`}
          disabled={!!retrying}
          onClick={() => retry(message.id)}
        >
          {retrying === message.id ? "Retrying…" : "Retry"}
        </Button>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="System status"
        subtitle="All data stays in India (Mumbai) · patient codes only"
        action={
          <Chip tone={issues ? "review" : "ok"} className="text-sm!">
            {issues ? `${issues} ${issues === 1 ? "thing needs" : "things need"} a look` : "Nothing needs a look"}
          </Chip>
        }
      />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {services.map((service) => (
          <ServiceCard key={service.name} {...service} />
        ))}
      </div>
      <Card flush title="Failed messages">
        {failures.length ? (
          <DataTable columns={columns} rows={failures} rowKey={(message) => message.id} minWidth={600} />
        ) : (
          <p className="border-t border-line px-5 py-4 text-muted">No failed messages.</p>
        )}
      </Card>
      {failedTotal > failures.length && (
        <p className="text-[13px] text-muted">
          Showing the newest {failures.length} of {failedTotal}.
        </p>
      )}
    </>
  );
}
