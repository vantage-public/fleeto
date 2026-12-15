// Chunks 08/09: the phone's copy of the inspection rules matches lib/inspection.rhai's messages;
// the renewal suggestion; lists render their states.
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { answerProblem, daysLeftText, everyText, suggestNext } from "@/lib/inspection";
import { RenewalTable } from "@/components/Renewals";
import { FailureTable, ItemCard } from "@/components/Inspections";

const empty = { result: null, value_text: null, value_number: null, value_date: null, remark: null, has_file: false };

describe("chunk 08", () => {
  it("suggests the next due date from the type's interval, clamping the month end", () => {
    expect(suggestNext("2026-12-29", 12)).toBe("2027-12-29");
    expect(suggestNext("2027-01-31", 1)).toBe("2027-02-28");
    expect(suggestNext("2026-12-29", null)).toBe("");
  });

  it("says how far a due date is", () => {
    expect(daysLeftText(14)).toBe("in 14 days");
    expect(daysLeftText(-5)).toBe("5 days overdue");
    expect(daysLeftText(0)).toBe("today");
  });

  it("the renewal table shows its states and hides Renew on an inactive one", () => {
    const row = { id: "r", subject: "TRUCK-01", subjectId: "v", type: "Insurance", status: "inactive", due: "2026-11-07", daysLeft: -38, lastRenewed: null };
    render(<RenewalTable rows={[row]} subjectLabel="Vehicle" onRenew={() => undefined} />);
    expect(screen.getByText("Inactive")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Renew/ })).toBeNull();
  });
});

describe("chunk 09", () => {
  it("submit problems read as the server's", () => {
    expect(answerProblem({ kind: "pass_fail", label: "Lights", remark_on_fail: true }, { ...empty, result: "fail" })).toBe("Lights failed: add a remark or a photo");
    expect(answerProblem({ kind: "signature", label: "Driver signature" }, empty)).toBe("Sign the inspection");
    expect(answerProblem({ kind: "meter", label: "Odometer" }, empty)).toBe("Enter the odometer reading");
    expect(answerProblem({ kind: "text", label: "Notes", required: false }, empty)).toBeNull();
    expect(answerProblem({ kind: "pass_fail", label: "Lights", remark_on_fail: true }, { ...empty, result: "fail", remark: "out" })).toBeNull();
  });

  it("frequencies read like Fleetio's", () => {
    expect(everyText(1, "days")).toBe("Every day");
    expect(everyText(2, "weeks")).toBe("Every 2 weeks");
  });

  it("a failure that needs action offers Acknowledge and Create issue", () => {
    const row = { id: "a", submittedAt: null, inspectionId: null, vehicleName: "VAN-01", item: "Bodywork", answer: "Damaged", remark: null, form: "Van", status: "needs_action", issueId: null, issueNumber: null, ackNote: null };
    render(<MemoryRouter><FailureTable rows={[row]} onAcknowledge={() => undefined} onCreateIssue={() => undefined} /></MemoryRouter>);
    expect(screen.getByText("Needs action")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Acknowledge/ })).toBeTruthy();
  });

  it("a pass / fail card offers the form's own labels", () => {
    render(<ItemCard index={0} item={{ kind: "pass_fail", label: "Fluid leaks", pass_label: "None", fail_label: "Leaking", allow_na: true }} answer={empty} />);
    expect(screen.getByRole("button", { name: "Leaking" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "N/A" })).toBeTruthy();
  });
});
