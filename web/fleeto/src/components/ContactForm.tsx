// The contact form (chunk 02): Fleetio's sections, labels and help texts, minus User Access
// (sign-ins are given on the desktop) and SAML. One column on a phone.
import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Input, Label } from "./ui/input";
import type { Option } from "./fleet";

export interface ContactValues {
  first_name: string;
  middle_name: string;
  last_name: string;
  email: string;
  group: string;
  is_operator: boolean;
  is_technician: boolean;
  is_employee: boolean;
  mobile_phone: string;
  home_phone: string;
  work_phone: string;
  other_phone: string;
  street_address: string;
  street_address_2: string;
  city: string;
  region: string;
  postal_code: string;
  country: string;
  job_title: string;
  employee_number: string;
  birth_date: string;
  start_date: string;
  leave_date: string;
  license_number: string;
  license_class: string;
  license_region: string;
  hourly_labor_rate: string;
}

export const emptyContact: ContactValues = {
  first_name: "", middle_name: "", last_name: "", email: "", group: "", is_operator: false, is_technician: false,
  is_employee: false, mobile_phone: "", home_phone: "", work_phone: "", other_phone: "", street_address: "",
  street_address_2: "", city: "", region: "", postal_code: "", country: "", job_title: "", employee_number: "",
  birth_date: "", start_date: "", leave_date: "", license_number: "", license_class: "", license_region: "",
  hourly_labor_rate: "",
};

// Countries most used first, then the rest (ISO 3166 alpha-2 is what is stored).
export const COUNTRIES: Option[] = [
  ["LV", "Latvia"], ["LT", "Lithuania"], ["EE", "Estonia"], ["DE", "Germany"], ["PL", "Poland"], ["FI", "Finland"],
  ["SE", "Sweden"], ["GB", "United Kingdom"], ["US", "United States"], ["CA", "Canada"], ["AU", "Australia"],
  ["AT", "Austria"], ["BE", "Belgium"], ["CZ", "Czechia"], ["DK", "Denmark"], ["ES", "Spain"], ["FR", "France"],
  ["IE", "Ireland"], ["IT", "Italy"], ["NL", "Netherlands"], ["NO", "Norway"], ["PT", "Portugal"], ["UA", "Ukraine"],
].map(([value, label]) => ({ value: value!, label: label! }));

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-2">{children}</CardContent>
    </Card>
  );
}

/** The form's id: the page header's Save button submits it (`form={CONTACT_FORM}`). */
export const CONTACT_FORM = "contact-form";

export function ContactForm({
  initial,
  groups,
  onSubmit,
  onCancel,
}: {
  initial: ContactValues;
  groups: Option[];
  onSubmit: (values: ContactValues) => Promise<string | null>;
  onCancel: () => void;
}) {
  const [v, setV] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof ContactValues>(k: K, value: ContactValues[K]) => setV((p) => ({ ...p, [k]: value }));
  const text = (k: keyof ContactValues, label: string, opts: { type?: string; help?: string; wide?: boolean } = {}) => (
    <div className={opts.wide ? "grid gap-1 sm:col-span-2" : "grid gap-1"}>
      <Label htmlFor={`c-${k}`}>{label}</Label>
      <Input id={`c-${k}`} type={opts.type ?? "text"} value={v[k] as string} onChange={(e) => set(k, e.target.value as never)} />
      {opts.help && <p className="text-[11px] text-muted-foreground">{opts.help}</p>}
    </div>
  );
  const check = (k: "is_operator" | "is_employee" | "is_technician", label: string, help: string) => (
    <label className="flex items-start gap-2 text-[13px] sm:col-span-2">
      <input type="checkbox" className="mt-0.5" checked={v[k]} onChange={(e) => set(k, e.target.checked)} />
      <span>
        <span className="font-medium">{label}</span>
        <span className="block text-[11px] text-muted-foreground">{help}</span>
      </span>
    </label>
  );
  const select = "h-8 w-full rounded-md border border-border bg-card px-2 text-[13px]";

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!v.first_name.trim()) return setError("Enter a first name");
    if (v.hourly_labor_rate.trim() && Number.isNaN(Number(v.hourly_labor_rate.replace(",", "."))))
      return setError("Enter the hourly labour rate as a number");
    setBusy(true);
    setError(null);
    const problem = await onSubmit(v);
    setBusy(false);
    if (problem) setError(problem);
  }

  return (
    <form id={CONTACT_FORM} onSubmit={submit} className="grid max-w-3xl gap-4">
      <Section title="Basic Details">
        {text("first_name", "First Name *")}
        {text("middle_name", "Middle Name")}
        {text("last_name", "Last Name")}
        {text("email", "Email", { type: "email", help: "Fleeto's notifications for this person go here." })}
        <div className="grid gap-1 sm:col-span-2">
          <Label htmlFor="c-group">Group</Label>
          <select id="c-group" className={select} value={v.group} onChange={(e) => set("group", e.target.value)}>
            <option value="">No group</option>
            {groups.map((g) => (
              <option key={g.value} value={g.value}>
                {g.label}
              </option>
            ))}
          </select>
        </div>
      </Section>
      <Section title="Classifications">
        {check("is_operator", "Operator", "Allow this Contact to be assigned to assets")}
        {check("is_employee", "Employee", "Current or former employee, for identification purposes only")}
        {check("is_technician", "Technician", "Allow this Contact to be selected in labor line items on work orders")}
      </Section>
      <Section title="Contact Information">
        {text("mobile_phone", "Mobile Phone Number", { type: "tel" })}
        {text("home_phone", "Home Phone Number", { type: "tel" })}
        {text("work_phone", "Work Phone Number", { type: "tel" })}
        {text("other_phone", "Other Phone Number", { type: "tel" })}
        {text("street_address", "Address", { wide: true })}
        {text("street_address_2", "Address Line 2", { wide: true })}
        {text("city", "City")}
        {text("region", "State/Province/Region")}
        {text("postal_code", "Zip/Postal Code")}
        <div className="grid gap-1">
          <Label htmlFor="c-country">Country</Label>
          <select id="c-country" className={select} value={v.country} onChange={(e) => set("country", e.target.value)}>
            <option value="">Please select</option>
            {COUNTRIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      </Section>
      <Section title="Personal Details">
        {text("job_title", "Job Title")}
        {text("birth_date", "Date of Birth", { type: "date" })}
        {text("employee_number", "Employee Number")}
        {text("start_date", "Start Date", { type: "date" })}
        {text("leave_date", "Leave Date", { type: "date" })}
        {text("license_number", "License Number")}
        {text("license_class", "License Class")}
        {text("license_region", "License State/Province/Region")}
        {text("hourly_labor_rate", "Hourly Labor Rate (€)", { help: "Used for labour on work orders." })}
      </Section>
      {error && (
        <p role="alert" className="rounded-md bg-red-50 p-2 text-red-800">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2 pb-6">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save Contact"}
        </Button>
      </div>
    </form>
  );
}
