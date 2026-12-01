import { describe, expect, it } from "vitest";
import {
  getBusinessDate,
  getDueDate,
  getMonthlyPeriod,
} from "./business-dates";

describe("business dates", () => {
  it("formats timestamps in WIB rather than the runtime timezone", () => {
    expect(getBusinessDate(new Date("2026-12-31T17:30:00.000Z"))).toBe(
      "2027-01-01",
    );
  });

  it("builds valid monthly boundaries including leap years", () => {
    expect(getMonthlyPeriod("2028-02")).toEqual({
      start: "2028-02-01",
      end: "2028-02-29",
      year: 2028,
      month: 2,
    });
    expect(getMonthlyPeriod("2027-02")?.end).toBe("2027-02-28");
    expect(getMonthlyPeriod("2027-13")).toBeNull();
  });

  it("clamps the due day to the last day of the month", () => {
    const period = getMonthlyPeriod("2027-02");
    if (!period) {
      throw new Error("Expected a valid test period.");
    }

    expect(getDueDate(period, 31)).toBe("2027-02-28");
    expect(getDueDate(period, 10)).toBe("2027-02-10");
  });
});
