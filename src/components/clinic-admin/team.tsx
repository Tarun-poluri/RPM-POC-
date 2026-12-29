import { ButtonLink, TextButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import Chip from "@/components/ui/chip";
import DataTable from "@/components/ui/data-table";
import type { Column } from "@/types/components/ui-type";
import { SelectField, TextField } from "@/components/ui/form-field";
import KeyValueList from "@/components/ui/key-value-list";
import PageHeader from "@/components/ui/page-header";
import { PUBLIC_PATH } from "@/utils/constant";
import type { Member } from "@/utils/mock-data/admin";
import type { TeamProps } from "@/types/components/clinic-admin-type";

const COLUMNS: Column<Member>[] = [
  {
    header: "Name",
    width: "34%",
    render: (member) => (
      <>
        <b>{member.name}</b>
        <span className="block text-[13px] text-muted">{member.email}</span>
      </>
    ),
  },
  { header: "Role", width: "16%", render: (member) => member.role },
  { header: "Care team", width: "18%", render: (member) => member.team },
  { header: "Status", width: "18%", render: (member) => <Chip tone={member.status.tone}>{member.status.label}</Chip> },
  { header: "Action", width: "14%", hideHeader: true, render: (member) => <TextButton>{member.action}</TextButton> },
];

export default function Team({ members, teams }: TeamProps) {
  return (
    <>
      <PageHeader title="Team" subtitle="[CLINIC NAME] · you see staff and patient codes, never readings or symptoms" />
      <div className="flex flex-wrap items-start gap-[18px]">
        <Card flush className="flex-[999_1_600px]">
          <DataTable columns={COLUMNS} rows={members} rowKey={(member) => member.email} minWidth={620} />
        </Card>
        <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-[18px]">
          <Card title="Invite someone">
            <form className="mt-3.5 flex flex-col gap-3.5">
              <TextField label="Work email" type="email" placeholder="name@clinic.example" />
              <SelectField label="Role" options={["Nurse", "Doctor", "Clinic admin"]} />
              <SelectField label="Care team" options={teams.map((team) => team.label)} />
              <ButtonLink href={PUBLIC_PATH.STAFF_INVITE}>Send invitation</ButtonLink>
              <p className="text-sm text-muted">They set a password and a login code when they accept.</p>
            </form>
          </Card>
          <Card title="Care teams" aside={<TextButton className="text-[15px]">+ New team</TextButton>}>
            <KeyValueList items={teams} />
          </Card>
        </div>
      </div>
      <p className="text-[13px] text-muted">Sample data</p>
    </>
  );
}
