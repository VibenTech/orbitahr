/// <reference types="bun-types" />
import { describe, expect, it } from "bun:test";
import type { FieldDef } from "@/components/shared/form-field";
import { getDateBounds, validateDateConstraints } from "../form-date-validation";

const fields: FieldDef[] = [
  { name: "dateOfBirth", label: "Date of birth", type: "date", dateMax: "today" },
  {
    name: "startDate",
    label: "Start date",
    type: "date",
    dateMin: { field: "dateOfBirth", label: "Date of birth", inclusive: false },
  },
  {
    name: "probationEndDate",
    label: "Probation end date",
    type: "date",
    dateMin: { field: "startDate", label: "Start date", inclusive: true },
  },
  {
    name: "contractEndDate",
    label: "Contract end date",
    type: "date",
    dateMin: { field: "startDate", label: "Start date", inclusive: true },
  },
];

const TODAY = new Date(2026, 9, 14);

describe("validateDateConstraints", () => {
  it("rejects a future date of birth but accepts today", () => {
    expect(validateDateConstraints(fields, { dateOfBirth: "2026-10-15" }, TODAY)).toEqual({
      dateOfBirth: "Date of birth cannot be in the future",
    });
    expect(validateDateConstraints(fields, { dateOfBirth: "2026-10-14" }, TODAY)).toEqual({});
  });

  it("requires start date to be strictly after date of birth", () => {
    expect(
      validateDateConstraints(
        fields,
        { dateOfBirth: "2000-01-01", startDate: "2000-01-01" },
        TODAY,
      ),
    ).toEqual({ startDate: "Start date must be after Date of birth" });
    expect(
      validateDateConstraints(
        fields,
        { dateOfBirth: "2000-01-01", startDate: "2000-01-02" },
        TODAY,
      ),
    ).toEqual({});
  });

  it("allows end dates on the start date and rejects earlier dates independently", () => {
    expect(
      validateDateConstraints(
        fields,
        {
          startDate: "2027-01-10",
          probationEndDate: "2027-01-09",
          contractEndDate: "2027-01-08",
        },
        TODAY,
      ),
    ).toEqual({
      probationEndDate: "Probation end date must be on or after Start date",
      contractEndDate: "Contract end date must be on or after Start date",
    });
    expect(
      validateDateConstraints(
        fields,
        {
          startDate: "2027-01-10",
          probationEndDate: "2027-01-10",
          contractEndDate: "2027-01-10",
        },
        TODAY,
      ),
    ).toEqual({});
  });

  it("does not impose a minimum age or probation-versus-contract ordering", () => {
    expect(
      validateDateConstraints(
        fields,
        {
          dateOfBirth: "2026-10-13",
          startDate: "2026-10-14",
          probationEndDate: "2027-12-01",
          contractEndDate: "2027-01-01",
        },
        TODAY,
      ),
    ).toEqual({});
  });
});

describe("getDateBounds", () => {
  it("turns exclusive and inclusive relationships into calendar bounds", () => {
    expect(getDateBounds(fields[0]!, {}, TODAY).max).toEqual(TODAY);
    expect(
      getDateBounds(fields[1]!, { dateOfBirth: "2000-01-01" }, TODAY).min,
    ).toEqual(new Date(2000, 0, 2));
    expect(
      getDateBounds(fields[2]!, { startDate: "2027-01-10" }, TODAY).min,
    ).toEqual(new Date(2027, 0, 10));
  });
});
