import { test } from "node:test";
import assert from "node:assert/strict";
import {
  classify,
  computeAccount,
  currentAcademicYear,
  decideSubmission,
  detectUploadKind,
  dhakaToday,
  formatBDT,
  formatStudentNumber,
  isValidAcademicYear,
  parseDhakaLocalDateTime,
  parseMoney,
  ageOn,
} from "./rules";

const day = (s: string) => new Date(`${s}T00:00:00.000Z`);

test("student number is zero-padded and never truncated", () => {
  assert.equal(formatStudentNumber(2026, 1), "SMS-2026-0001");
  assert.equal(formatStudentNumber(2026, 123), "SMS-2026-0123");
  assert.equal(formatStudentNumber(2026, 10000), "SMS-2026-10000");
  assert.throws(() => formatStudentNumber(2026, 0));
});

test("classification boundaries are inclusive", () => {
  assert.equal(classify(0), "Fail");
  assert.equal(classify(39), "Fail");
  assert.equal(classify(40), "Pass");
  assert.equal(classify(59), "Pass");
  assert.equal(classify(60), "Merit");
  assert.equal(classify(69), "Merit");
  assert.equal(classify(70), "Distinction");
  assert.equal(classify(100), "Distinction");
  assert.throws(() => classify(101));
  assert.throws(() => classify(-1));
  assert.throws(() => classify(55.5));
});

test("account: fully paid is not overdue", () => {
  const a = computeAccount([{ amount: "1000", dueDate: day("2026-01-01") }], [{ amount: "1000" }], day("2026-06-01"));
  assert.equal(a.balance.toString(), "0");
  assert.equal(a.isOverdue, false);
});

test("account: unpaid charge past due is overdue with days count", () => {
  const a = computeAccount([{ amount: "1000", dueDate: day("2026-05-01") }], [{ amount: "400" }], day("2026-05-31"));
  assert.equal(a.balance.toString(), "600");
  assert.equal(a.overdueAmount.toString(), "600");
  assert.equal(a.isOverdue, true);
  assert.equal(a.daysOverdue, 30);
});

test("account: outstanding but not yet due is NOT overdue", () => {
  const a = computeAccount([{ amount: "1000", dueDate: day("2026-12-31") }], [], day("2026-06-01"));
  assert.equal(a.balance.toString(), "1000");
  assert.equal(a.isOverdue, false);
});

test("account: due today is not yet overdue", () => {
  const a = computeAccount([{ amount: "1000", dueDate: day("2026-06-01") }], [], day("2026-06-01"));
  assert.equal(a.isOverdue, false);
});

test("account: payments clear the oldest charge first (FIFO)", () => {
  const a = computeAccount(
    [
      { amount: "1000", dueDate: day("2026-12-31") }, // future
      { amount: "1000", dueDate: day("2026-01-01") }, // past
    ],
    [{ amount: "1000" }],
    day("2026-06-01"),
  );
  assert.equal(a.balance.toString(), "1000");
  assert.equal(a.isOverdue, false, "payment should have cleared the past-due charge");
});

test("account: overpayment shows as credit, never overdue", () => {
  const a = computeAccount([{ amount: "1000", dueDate: day("2026-01-01") }], [{ amount: "1200" }], day("2026-06-01"));
  assert.equal(a.balance.toString(), "-200");
  assert.equal(a.inCredit, true);
  assert.equal(a.isOverdue, false);
});

test("account: decimal money does not drift", () => {
  const a = computeAccount(
    [{ amount: "0.30", dueDate: day("2026-01-01") }],
    [{ amount: "0.10" }, { amount: "0.20" }],
    day("2026-06-01"),
  );
  assert.equal(a.balance.toString(), "0");
});

test("money parsing", () => {
  assert.equal(parseMoney("1,20,000.50").toString(), "120000.5");
  assert.throws(() => parseMoney("0"));
  assert.throws(() => parseMoney("-5"));
  assert.throws(() => parseMoney("10.123"));
  assert.throws(() => parseMoney("abc"));
});

test("BDT formatting uses lakh grouping", () => {
  assert.equal(formatBDT("120000"), "৳1,20,000.00");
  assert.equal(formatBDT("950"), "৳950.00");
  assert.equal(formatBDT("12345678.9"), "৳1,23,45,678.90");
  assert.equal(formatBDT("-200"), "−৳200.00");
});

const deadline = new Date("2026-06-10T17:59:59.000Z"); // 23:59:59 Dhaka

test("submission before deadline: allowed, not late; resubmission allowed", () => {
  const base = { deadline, closedAt: null, studentStatus: "ENROLLED" as const };
  const early = new Date("2026-06-10T10:00:00Z");
  assert.deepEqual(decideSubmission({ ...base, now: early, hasExistingSubmission: false }), {
    allowed: true,
    isLate: false,
    isResubmission: false,
  });
  assert.deepEqual(decideSubmission({ ...base, now: early, hasExistingSubmission: true }), {
    allowed: true,
    isLate: false,
    isResubmission: true,
  });
});

test("first submission after deadline: accepted and flagged late", () => {
  const d = decideSubmission({
    now: new Date("2026-06-11T00:00:00Z"),
    deadline,
    closedAt: null,
    hasExistingSubmission: false,
    studentStatus: "ENROLLED",
  });
  assert.deepEqual(d, { allowed: true, isLate: true, isResubmission: false });
});

test("resubmission after deadline: rejected", () => {
  const d = decideSubmission({
    now: new Date("2026-06-11T00:00:00Z"),
    deadline,
    closedAt: null,
    hasExistingSubmission: true,
    studentStatus: "ENROLLED",
  });
  assert.equal(d.allowed, false);
  if (!d.allowed) assert.equal(d.code, "RESUBMISSION_AFTER_DEADLINE");
});

test("closed assessment or non-enrolled student: rejected", () => {
  const now = new Date("2026-06-01T00:00:00Z");
  const closed = decideSubmission({ now, deadline, closedAt: new Date("2026-05-01"), hasExistingSubmission: false, studentStatus: "ENROLLED" });
  assert.equal(closed.allowed, false);
  for (const s of ["DEFERRED", "WITHDRAWN", "COMPLETED"] as const) {
    const d = decideSubmission({ now, deadline, closedAt: null, hasExistingSubmission: false, studentStatus: s });
    assert.equal(d.allowed, false);
  }
});

test("upload detection checks content, not just extension", () => {
  const pdf = new TextEncoder().encode("%PDF-1.4 ...");
  assert.equal(detectUploadKind(pdf, "essay.pdf"), "pdf");
  assert.equal(detectUploadKind(pdf, "essay.docx"), null);
  const fakePdf = new TextEncoder().encode("MZ\x90\x00 this is an exe");
  assert.equal(detectUploadKind(fakePdf, "essay.pdf"), null);
  const docx = new Uint8Array([0x50, 0x4b, 0x03, 0x04, ...new TextEncoder().encode("....word/document.xml....")]);
  assert.equal(detectUploadKind(docx, "Essay.DOCX"), "docx");
  const plainZip = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]);
  assert.equal(detectUploadKind(plainZip, "x.docx"), null);
});

test("Dhaka time helpers", () => {
  // 20:00 UTC on 31 Dec is already 1 Jan in Dhaka.
  assert.equal(dhakaToday(new Date("2026-12-31T20:00:00Z")).toISOString(), "2027-01-01T00:00:00.000Z");
  assert.equal(parseDhakaLocalDateTime("2026-06-10T23:59").toISOString(), "2026-06-10T17:59:00.000Z");
  assert.equal(currentAcademicYear(new Date("2026-09-01T00:00:00Z")), "2026/27");
  assert.equal(currentAcademicYear(new Date("2026-08-31T00:00:00Z")), "2025/26");
  assert.equal(isValidAcademicYear("2026/27"), true);
  assert.equal(isValidAcademicYear("2026/28"), false);
  assert.equal(isValidAcademicYear("1999/00"), true);
});

test("age calculation respects birthdays", () => {
  assert.equal(ageOn(day("2008-06-15"), day("2026-06-14")), 17);
  assert.equal(ageOn(day("2008-06-15"), day("2026-06-15")), 18);
});
