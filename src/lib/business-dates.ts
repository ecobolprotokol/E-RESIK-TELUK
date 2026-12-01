export interface MonthlyPeriod {
  start: string;
  end: string;
  year: number;
  month: number;
}

export function getBusinessDate(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: "year" | "month" | "day") =>
    parts.find((value) => value.type === type)?.value;
  const year = part("year");
  const month = part("month");
  const day = part("day");

  if (!year || !month || !day) {
    throw new Error("Tanggal bisnis WIB tidak dapat ditentukan.");
  }

  return `${year}-${month}-${day}`;
}

export function getMonthlyPeriod(value: string): MonthlyPeriod | null {
  const match = /^([0-9]{4})-(0[1-9]|1[0-2])$/.exec(value);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  if (year < 1) {
    return null;
  }
  const isLeapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysPerMonth = [
    31,
    isLeapYear ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];
  const days = daysPerMonth[month - 1];

  if (days === undefined) {
    return null;
  }

  return {
    start: `${value}-01`,
    end: `${value}-${days.toString().padStart(2, "0")}`,
    year,
    month,
  };
}

export function getDueDate(period: MonthlyPeriod, dueDay: number): string {
  if (!Number.isSafeInteger(dueDay) || dueDay < 1 || dueDay > 31) {
    throw new RangeError("Tanggal jatuh tempo harus antara 1 dan 31.");
  }

  const periodEndDay = Number(period.end.slice(-2));
  const day = Math.min(dueDay, periodEndDay).toString().padStart(2, "0");

  return `${period.start.slice(0, 7)}-${day}`;
}
