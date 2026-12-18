// New and edit contact (chunk 02): the form saves through the save_contact action.
import { useMemo } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { observer, useCollection, useRecord } from "@vantage-ui/client/react";
import { useDb } from "@/data";
import { CONTACT_FORM, ContactForm, emptyContact, type ContactValues } from "@/components/ContactForm";
import { Button } from "@/components/ui/button";
import { ErrorNote, Loading, PageHeader } from "@/components/fleet";
import type { Contacts } from "@/vantage.gen";

const day = (v: string | null | undefined) => (v ? String(v).slice(0, 10) : "");

function valuesOf(c: Contacts): ContactValues {
  const s = (v: string | null | undefined) => v ?? "";
  return {
    first_name: s(c.first_name), middle_name: s(c.middle_name), last_name: s(c.last_name), email: s(c.email),
    group: c.group.id ?? "", is_operator: c.is_operator === true, is_technician: c.is_technician === true,
    is_employee: c.is_employee === true, mobile_phone: s(c.mobile_phone), home_phone: s(c.home_phone),
    work_phone: s(c.work_phone), other_phone: s(c.other_phone), street_address: s(c.street_address),
    street_address_2: s(c.street_address_2), city: s(c.city), region: s(c.region), postal_code: s(c.postal_code),
    country: s(c.country), job_title: s(c.job_title), employee_number: s(c.employee_number),
    birth_date: day(c.birth_date), start_date: day(c.start_date), leave_date: day(c.leave_date),
    license_number: s(c.license_number), license_class: s(c.license_class), license_region: s(c.license_region),
    hourly_labor_rate: c.hourly_labor_rate != null ? String(c.hourly_labor_rate) : "",
  };
}

const Editor = observer(({ id, initial }: { id?: string; initial: ContactValues }) => {
  const db = useDb();
  const navigate = useNavigate();
  const groups = useCollection(db.vehicle_groups.all).items.map((g) => ({ value: g.id, label: g.path ?? g.name ?? g.id }));
  return (
    <ContactForm
      initial={initial}
      groups={groups}
      onCancel={() => navigate(id ? `/contacts/${encodeURIComponent(id)}` : "/contacts")}
      onSubmit={async (v) => {
        const rate = v.hourly_labor_rate.trim() ? Number(v.hourly_labor_rate.replace(",", ".")) : undefined;
        const out = await db.run.save_contact.start({ ...v, id, hourly_labor_rate: rate }).done;
        if (!out.ok) return out.error?.message ?? "The contact could not be saved";
        const saved = (out.value as { id?: string } | null)?.id ?? id;
        navigate(saved ? `/contacts/${encodeURIComponent(saved)}` : "/contacts");
        return null;
      }}
    />
  );
});

// Fleetio's form header: Cancel · Save Contact at the top right (the copy under the form stays).
function SaveButtons({ back }: { back: string }) {
  return (
    <>
      <Button size="sm" variant="outline" asChild>
        <Link to={back}>Cancel</Link>
      </Button>
      <Button size="sm" type="submit" form={CONTACT_FORM}>
        Save Contact
      </Button>
    </>
  );
}

export function ContactEdit() {
  const { id } = useParams();
  if (id) return <EditExisting id={id} />;
  return (
    <div>
      <PageHeader title="New Contact">
        <SaveButtons back="/contacts" />
      </PageHeader>
      <div className="px-4 md:px-6">
        <Editor initial={emptyContact} />
      </div>
    </div>
  );
}

const EditExisting = observer(({ id }: { id: string }) => {
  const db = useDb();
  const ref = useMemo(() => db.contacts.ref(id), [db, id]);
  const rec = useRecord(ref);
  if (rec.status === "error") return <ErrorNote message={rec.error ?? "This contact can't be opened"} />;
  if (!rec.value) return <Loading label="Loading contact…" />;
  return (
    <div>
      <PageHeader title={`Edit ${rec.value.name ?? "contact"}`}>
        <SaveButtons back={`/contacts/${encodeURIComponent(id)}`} />
      </PageHeader>
      <div className="px-4 md:px-6">
        <Editor id={id} initial={valuesOf(rec.value)} />
      </div>
    </div>
  );
});
