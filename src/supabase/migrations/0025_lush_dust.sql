CREATE TABLE "rpm_inbound_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sender_event_id" text NOT NULL,
	"patient_id" uuid,
	"kind" text NOT NULL,
	"recorded_at" timestamp with time zone NOT NULL,
	"payload" jsonb,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rpm_inbound_events_sender_event_id_unique" UNIQUE("sender_event_id")
);
--> statement-breakpoint
ALTER TABLE "rpm_inbound_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "rpm_inbound_events" ADD CONSTRAINT "rpm_inbound_events_patient_id_rpm_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."rpm_patients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rpm_inbound_events_patient_id_recorded_at_index" ON "rpm_inbound_events" USING btree ("patient_id","recorded_at");