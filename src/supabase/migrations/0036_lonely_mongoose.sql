CREATE TABLE "rpm_notice_reads" (
	"user_id" uuid NOT NULL,
	"key" text NOT NULL,
	"read_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rpm_notice_reads_user_id_key_pk" PRIMARY KEY("user_id","key"),
	CONSTRAINT "rpm_notice_reads_key" CHECK (length("rpm_notice_reads"."key") <= 100)
);
--> statement-breakpoint
ALTER TABLE "rpm_notice_reads" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "notice_reads_read_own" ON "rpm_notice_reads" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_notice_reads"."user_id" = (SELECT auth.uid()));--> statement-breakpoint
CREATE POLICY "notice_reads_add_own" ON "rpm_notice_reads" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ("rpm_notice_reads"."user_id" = (SELECT auth.uid()));