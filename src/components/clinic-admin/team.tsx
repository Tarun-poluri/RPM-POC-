"use client";

import { isValidPhoneNumber } from "libphonenumber-js";
import { useRef, useState } from "react";
import SimpleReactValidator from "simple-react-validator";
import { Button, TextButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import Chip from "@/components/ui/chip";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import DataTable from "@/components/ui/data-table";
import { SelectField, TextField } from "@/components/ui/form-field";
import KeyValueList from "@/components/ui/key-value-list";
import PageHeader from "@/components/ui/page-header";
import PhoneField from "@/components/ui/phone-field";
import { addMember, deactivateMember } from "@/store/actions/team-action";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import type { TeamProps } from "@/types/components/clinic-admin-type";
import type { Column } from "@/types/components/ui-type";
import type { NewMemberInput, TeamMember } from "@/types/team-type";
import type { Tone } from "@/types/ui-type";
import { forError, forSuccess } from "@/utils/common-service";
import { MOBILE_PATTERN, PASSWORD_PATTERN, STAFF_ROLE_LABELS, TEAM_ROLES } from "@/utils/constant";
import { newest } from "@/utils/newest";
import { formatPhone } from "@/utils/phone";

const STATUSES: Record<TeamMember["status"], { tone: Tone; label: string }> = {
  invited: { tone: "info", label: "Invited" },
  active: { tone: "ok", label: "Active" },
  deactivated: { tone: "gap", label: "Deactivated" },
};
const CHOOSE = "Choose one";

export default function Team({ initialData }: TeamProps) {
  const dispatch = useAppDispatch();
  const stored = useAppSelector((state) => state.team.team);
  const { members, careTeams } = newest(stored, initialData);
  const [, forceUpdate] = useState(0);
  const validator = useRef(
    new SimpleReactValidator({
      autoForceUpdate: { forceUpdate: () => forceUpdate((prev) => prev + 1) },
      messages: {
        required: ":attribute is required",
        email: ":attribute must be a valid email address",
        max: ":attribute is too long",
        person_name: ":attribute must be at least 2 letters, with no numbers",
        mobile: ":attribute must be a valid number for the chosen country",
        password_strength: ":attribute must be at least 8 characters, with a letter and a number",
      },
      element: (text: string) => (
        <span role="alert" className="mt-1.5 block text-sm font-medium text-urgent-dark">
          {text.charAt(0).toUpperCase() + text.slice(1)}
        </span>
      ),
      validators: {
        person_name: { message: "", rule: (value: string) => /^\p{L}[\p{L}\p{M} .'-]+$/u.test(value.trim()) },
        // India: 10 digits starting 6 to 9. Other countries: the numbering plan.
        mobile: {
          message: "",
          rule: (value: string) =>
            value.startsWith("+91") ? MOBILE_PATTERN.test(value.slice(3)) : isValidPhoneNumber(value),
        },
        password_strength: { message: "", rule: (value: string) => PASSWORD_PATTERN.test(value) },
      },
    }),
  );
  const emptyForm: NewMemberInput = {
    name: "",
    email: "",
    mobile: "",
    role: "",
    // With one care team there is nothing to choose.
    careTeamId: careTeams.length === 1 ? careTeams[0].id : "",
    password: "",
  };
  const [form, setForm] = useState(emptyForm);
  const [isLoading, setIsLoading] = useState(false);
  const [leaving, setLeaving] = useState<TeamMember | null>(null);
  const [isDeactivating, setIsDeactivating] = useState(false);
  const set = (key: keyof NewMemberInput, value: string) => setForm({ ...form, [key]: value });

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (validator.current.allValid()) {
      setIsLoading(true);
      try {
        const res = await dispatch(addMember(form));
        if (!res.success) {
          return;
        }
        forSuccess(res.message);
        validator.current.hideMessages();
        validator.current.visibleFields = [];
        setForm(emptyForm);
      } catch (error) {
        forError((error as Error).message);
      } finally {
        setIsLoading(false);
      }
    } else {
      validator.current.showMessages();
      forceUpdate((prev) => prev + 1);
    }
  };

  const deactivate = async () => {
    if (!leaving) {
      return;
    }
    setIsDeactivating(true);
    try {
      const res = await dispatch(deactivateMember(leaving.id));
      if (!res.success) {
        return;
      }
      forSuccess(res.message);
    } catch (error) {
      forError((error as Error).message);
    } finally {
      setIsDeactivating(false);
      setLeaving(null);
    }
  };

  const columns: Column<TeamMember>[] = [
    {
      header: "Name",
      width: "34%",
      render: (member) => (
        <>
          <b>{member.name}</b>
          <span className="block break-all text-[13px] text-muted">{member.email}</span>
          {member.mobile && <span className="block text-[13px] text-muted">{formatPhone(member.mobile)}</span>}
        </>
      ),
    },
    { header: "Role", width: "16%", render: (member) => member.roleLabel },
    { header: "Care team", width: "18%", render: (member) => member.careTeam },
    {
      header: "Status",
      width: "18%",
      render: (member) => <Chip tone={STATUSES[member.status].tone}>{STATUSES[member.status].label}</Chip>,
    },
    {
      header: "Action",
      width: "14%",
      hideHeader: true,
      render: (member) =>
        member.status !== "deactivated" &&
        TEAM_ROLES.some((role) => role === member.role) && (
          <TextButton aria-label={`Deactivate ${member.name}`} onClick={() => setLeaving(member)}>
            Deactivate
          </TextButton>
        ),
    },
  ];

  return (
    <>
      <PageHeader title="Team" subtitle="You see staff and patient codes, never readings or symptoms" />
      <div className="flex flex-wrap items-start gap-[18px]">
        <Card flush className="min-w-0 flex-[999_1_600px] overflow-x-auto">
          <DataTable columns={columns} rows={members} rowKey={(member) => member.id} minWidth={620} />
        </Card>
        <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-[18px]">
          <Card title="Add a nurse or doctor">
            <form className="mt-3.5 flex flex-col gap-3.5" onSubmit={save} noValidate>
              <TextField
                label="Full name"
                onBlur={() => validator.current.showMessageFor("full name")}
                autoComplete="off"
                value={form.name}
                onChange={(event) => set("name", event.target.value)}
                hint={validator.current.message("full name", form.name, "required|person_name|max:100")}
              />
              <TextField
                label="Work email"
                onBlur={() => validator.current.showMessageFor("work email")}
                type="email"
                autoComplete="off"
                value={form.email}
                onChange={(event) => set("email", event.target.value)}
                hint={validator.current.message("work email", form.email, "required|email|max:100")}
              />
              <PhoneField
                label="Mobile number"
                onBlur={() => validator.current.showMessageFor("mobile number")}
                value={form.mobile}
                onChange={(mobile) => set("mobile", mobile)}
                hint={validator.current.message("mobile number", form.mobile, "required|mobile")}
              />
              <SelectField
                label="Role"
                onBlur={() => validator.current.showMessageFor("role")}
                options={[CHOOSE, ...TEAM_ROLES.map((role) => STAFF_ROLE_LABELS[role])]}
                value={STAFF_ROLE_LABELS[form.role as keyof typeof STAFF_ROLE_LABELS] ?? CHOOSE}
                onChange={(event) =>
                  set("role", TEAM_ROLES.find((role) => STAFF_ROLE_LABELS[role] === event.target.value) ?? "")
                }
                hint={validator.current.message("role", form.role, "required")}
              />
              <SelectField
                label="Care team"
                onBlur={() => validator.current.showMessageFor("care team")}
                options={[CHOOSE, ...careTeams.map((team) => team.name)]}
                value={careTeams.find((team) => team.id === form.careTeamId)?.name ?? CHOOSE}
                onChange={(event) =>
                  set("careTeamId", careTeams.find((team) => team.name === event.target.value)?.id ?? "")
                }
                hint={validator.current.message("care team", form.careTeamId, "required")}
              />
              <TextField
                label="Initial password"
                onBlur={() => validator.current.showMessageFor("initial password")}
                type="password"
                autoComplete="new-password"
                value={form.password}
                onChange={(event) => set("password", event.target.value)}
                hint={validator.current.message("initial password", form.password, "required|password_strength")}
              />
              <Button type="submit" disabled={isLoading}>
                {isLoading ? "Please wait…" : "Create account"}
              </Button>
              <p className="text-sm text-muted">
                Give them the password yourself. Nothing is sent.
              </p>
            </form>
          </Card>
          <Card title="Care teams">
            <KeyValueList
              items={careTeams.map((team) => ({
                label: team.name,
                value: `${team.nurses} ${team.nurses === 1 ? "nurse" : "nurses"} · ${team.doctors} ${team.doctors === 1 ? "doctor" : "doctors"}`,
              }))}
            />
          </Card>
        </div>
      </div>
      <ConfirmDialog
        open={!!leaving}
        title="Deactivate account?"
        message={`${leaving?.name ?? ""} loses access at once. Their record is kept.`}
        confirmLabel="Yes, deactivate"
        isLoading={isDeactivating}
        onConfirm={deactivate}
        onCancel={() => setLeaving(null)}
      />
    </>
  );
}
