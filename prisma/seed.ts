/**
 * Demo data that exercises every edge case the Registry cares about.
 * All dates are RELATIVE to the moment the seed runs, so the demo always shows live overdue
 * balances, upcoming deadlines and late submissions — no matter when a reviewer runs it.
 *
 * ⚠ Resets the database contents and the upload directory.
 */
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { PrismaClient, type EnrolmentStatus, type PaymentMethod } from "@prisma/client";
import { currentAcademicYear, dhakaToday, formatStudentNumber } from "../src/lib/domain/rules";

const prisma = new PrismaClient();
const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || "./uploads");

const DAY = 86_400_000;
const now = new Date();
const today = dhakaToday(now);
const daysFromToday = (n: number) => new Date(today.getTime() + n * DAY); // DATE columns
const at = (days: number, hours = 0) => new Date(now.getTime() + days * DAY + hours * 3_600_000); // instants
const session = currentAcademicYear(now); // e.g. "2026/27"
const prevSession = (() => {
  const start = Number(session.slice(0, 4)) - 1;
  return `${start}/${String((start + 1) % 100).padStart(2, "0")}`;
})();

/** A tiny but valid single-page PDF, so downloaded demo files actually open. */
function demoPdf(title: string, author: string): Buffer {
  const text = `${title} - ${author}`.replace(/[()\\]/g, "");
  const stream = `BT /F1 14 Tf 72 720 Td (${text}) Tj ET`;
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let body = "%PDF-1.4\n";
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(Buffer.byteLength(body));
    body += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = Buffer.byteLength(body);
  body += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  body += offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  body += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(body);
}

async function main() {
  console.log("Resetting data…");
  await prisma.$transaction([
    prisma.grade.deleteMany(),
    prisma.submission.deleteMany(),
    prisma.resultRelease.deleteMany(),
    prisma.payment.deleteMany(),
    prisma.feeCharge.deleteMany(),
    prisma.assessment.deleteMany(),
    prisma.module.deleteMany(),
    prisma.student.deleteMany(),
    prisma.programme.deleteMany(),
    prisma.studentIdCounter.deleteMany(),
  ]);
  await rm(UPLOAD_DIR, { recursive: true, force: true });

  /* ---------------- Programmes & modules ---------------- */
  const cse = await prisma.programme.create({
    data: { code: "CSE", name: "BSc (Hons) Computer Science & Engineering", annualFee: "120000.00", durationYears: 4 },
  });
  const bba = await prisma.programme.create({
    data: { code: "BBA", name: "Bachelor of Business Administration", annualFee: "95000.00", durationYears: 4 },
  });
  const mds = await prisma.programme.create({
    data: { code: "MDS", name: "MSc Data Science", annualFee: "150000.00", durationYears: 1 },
  });

  const [cse101, cse210, bba110, bba220, mds501] = await Promise.all([
    prisma.module.create({ data: { code: "CSE101", title: "Programming Fundamentals", programmeId: cse.id } }),
    prisma.module.create({ data: { code: "CSE210", title: "Database Systems", programmeId: cse.id } }),
    prisma.module.create({ data: { code: "BBA110", title: "Principles of Marketing", programmeId: bba.id } }),
    prisma.module.create({ data: { code: "BBA220", title: "Financial Accounting", programmeId: bba.id } }),
    prisma.module.create({ data: { code: "MDS501", title: "Machine Learning", programmeId: mds.id } }),
  ]);

  /* ---------------- Students ---------------- */
  type Seed = {
    key: string;
    name: string;
    dob: string;
    programme: typeof cse;
    year: number; // enrolment year (drives the Student ID)
    academicYear: string;
    yearOfStudy: number;
    status: EnrolmentStatus;
  };
  const thisYear = Number(session.slice(0, 4));
  const seeds: Seed[] = [
    { key: "ayesha", name: "Ayesha Rahman", dob: "2006-03-14", programme: cse, year: thisYear, academicYear: session, yearOfStudy: 1, status: "ENROLLED" },
    { key: "tanvir", name: "Tanvir Hasan", dob: "2005-07-22", programme: cse, year: thisYear - 1, academicYear: session, yearOfStudy: 2, status: "ENROLLED" },
    { key: "nusrat", name: "Nusrat Jahan", dob: "2006-11-02", programme: cse, year: thisYear, academicYear: session, yearOfStudy: 1, status: "ENROLLED" },
    { key: "farhan", name: "Farhan Ahmed", dob: "2004-01-30", programme: cse, year: thisYear - 2, academicYear: session, yearOfStudy: 3, status: "DEFERRED" },
    { key: "arif", name: "Arif Mahmud", dob: "2006-05-09", programme: cse, year: thisYear, academicYear: session, yearOfStudy: 1, status: "ENROLLED" },
    { key: "sadia", name: "Sadia Islam", dob: "2006-09-18", programme: bba, year: thisYear, academicYear: session, yearOfStudy: 1, status: "ENROLLED" },
    { key: "rafiq", name: "Rafiq Chowdhury", dob: "2005-02-11", programme: bba, year: thisYear - 1, academicYear: session, yearOfStudy: 2, status: "ENROLLED" },
    { key: "mehnaz", name: "Mehnaz Karim", dob: "2006-12-25", programme: bba, year: thisYear, academicYear: session, yearOfStudy: 1, status: "WITHDRAWN" },
    { key: "imran", name: "Imran Hossain", dob: "2001-08-03", programme: mds, year: thisYear, academicYear: session, yearOfStudy: 1, status: "ENROLLED" },
    { key: "lamia", name: "Lamia Sultana", dob: "2000-04-27", programme: mds, year: thisYear - 1, academicYear: prevSession, yearOfStudy: 1, status: "COMPLETED" },
  ];

  const seqByYear = new Map<number, number>();
  const S: Record<string, { id: string; name: string }> = {};
  for (const s of seeds.sort((a, b) => a.year - b.year)) {
    const seq = (seqByYear.get(s.year) ?? 0) + 1;
    seqByYear.set(s.year, seq);
    const created = await prisma.student.create({
      data: {
        studentNumber: formatStudentNumber(s.year, seq),
        fullName: s.name,
        email: `${s.name.toLowerCase().replace(/[^a-z]+/g, ".")}@student.example.edu`,
        dateOfBirth: new Date(`${s.dob}T00:00:00.000Z`),
        programmeId: s.programme.id,
        academicYear: s.academicYear,
        yearOfStudy: s.yearOfStudy,
        status: s.status,
        statusChangedAt: s.status === "ENROLLED" ? at(-90) : at(-20),
        createdAt: at(-90),
      },
    });
    S[s.key] = { id: created.id, name: s.name };
  }
  // Counters continue from the seeded sequence, so the next enrolment gets the next free ID.
  for (const [year, lastSeq] of seqByYear) await prisma.studentIdCounter.create({ data: { year, lastSeq } });

  /* ---------------- Fees & payments ---------------- */
  const charge = (key: string, amount: string, dueInDays: number, academicYear = session, description?: string) =>
    prisma.feeCharge.create({
      data: {
        studentId: S[key].id,
        academicYear,
        amount,
        dueDate: daysFromToday(dueInDays),
        description: description ?? `Tuition — ${seeds.find((x) => x.key === key)!.programme.code} ${academicYear}`,
      },
    });
  let refN = 1000;
  const pay = (key: string, amount: string, paidDaysAgo: number, method: PaymentMethod = "BANK_TRANSFER", note?: string) =>
    prisma.payment.create({
      data: { studentId: S[key].id, amount, paidOn: daysFromToday(-paidDaysAgo), reference: `TRX-${++refN}`, method, note },
    });

  // Fully paid.
  await charge("ayesha", "120000.00", -40);
  await pay("ayesha", "60000.00", 55, "BANK_TRANSFER", "First instalment");
  await pay("ayesha", "60000.00", 42, "MOBILE_BANKING", "bKash — second instalment");
  // Partial payment, overdue ~45 days.
  await charge("tanvir", "120000.00", -45);
  await pay("tanvir", "50000.00", 60);
  // Nothing paid yet but NOT overdue (due in 20 days) — outstanding ≠ overdue.
  await charge("nusrat", "120000.00", 20);
  // Deferred with an overdue debt — deferral doesn't cancel what is owed.
  await charge("farhan", "120000.00", -75);
  await pay("farhan", "30000.00", 80);
  // Fully paid, no grades yet.
  await charge("arif", "120000.00", -10);
  await pay("arif", "120000.00", 15, "CARD");
  // Overpaid → credit.
  await charge("sadia", "95000.00", -30);
  await pay("sadia", "100000.00", 35, "BANK_TRANSFER", "Paid in full plus advance");
  // Overdue 10 days, part-paid.
  await charge("rafiq", "95000.00", -10);
  await pay("rafiq", "45000.00", 25, "CASH");
  // Withdrawn but still owes.
  await charge("mehnaz", "95000.00", -50);
  await pay("mehnaz", "20000.00", 55, "MOBILE_BANKING");
  // Scholarship — fee adjusted from the programme rate, paid in full.
  await charge("imran", "75000.00", -20, session, "Tuition — MDS (50% merit scholarship)");
  await pay("imran", "75000.00", 22);
  // Completed last session, settled.
  await charge("lamia", "150000.00", -400, prevSession);
  await pay("lamia", "150000.00", 410);

  /* ---------------- Assessments ---------------- */
  const mk = (moduleId: string, title: string, deadline: Date, description: string, closedAt: Date | null = null) =>
    prisma.assessment.create({ data: { moduleId, title, deadline, description, closedAt, createdAt: at(-60) } });

  const cw1 = await mk(cse101.id, "Coursework 1: Algorithms Portfolio", at(-14), "Five solved problems with complexity analysis.");
  const mid = await mk(cse101.id, "Mid-term Project", at(-30), "Console application with unit tests.", at(-20));
  const erd = await mk(cse210.id, "ER Modelling Report", at(5), "Design and normalise a schema for a library system.");
  const mkt = await mk(bba110.id, "Market Analysis Essay", at(-10), "2,000-word analysis of a Bangladeshi FMCG brand.");
  await mk(bba220.id, "Accounting Case Study", at(12), "Prepare financial statements from the provided trial balance.");
  const mlp = await mk(mds501.id, "ML Project Proposal", at(-7), "Two-page proposal with dataset and evaluation plan.");
  const mlf = await mk(mds501.id, `ML Final Project (${prevSession})`, at(-200), "Final project report.", at(-190));

  /* ---------------- Submissions (with real files) ---------------- */
  const submit = async (key: string, a: { id: string; title: string; deadline: Date }, offsetHours: number, attempt = 1) => {
    const storedPath = `${a.id}/${S[key].id}-${randomUUID()}.pdf`;
    const bytes = demoPdf(a.title, S[key].name);
    await mkdir(path.join(UPLOAD_DIR, a.id), { recursive: true });
    await writeFile(path.join(UPLOAD_DIR, storedPath), bytes);
    const submittedAt = new Date(a.deadline.getTime() + offsetHours * 3_600_000);
    await prisma.submission.create({
      data: {
        studentId: S[key].id,
        assessmentId: a.id,
        originalName: `${S[key].name.split(" ")[0]}_${a.title.split(":")[0].replace(/\W+/g, "_")}.pdf`,
        storedPath,
        mimeType: "application/pdf",
        sizeBytes: bytes.length,
        submittedAt,
        isLate: submittedAt.getTime() > a.deadline.getTime(),
        attempt,
      },
    });
  };
  await submit("ayesha", cw1, -30);
  await submit("tanvir", cw1, -3, 2); // resubmitted before deadline
  await submit("nusrat", cw1, 40); // late
  await submit("arif", cw1, -1, 2);
  await submit("ayesha", mid, -48);
  await submit("tanvir", mid, -12);
  await submit("nusrat", mid, 5); // late
  await submit("arif", mid, -20);
  await submit("ayesha", erd, -24 * 4); // early, deadline still ahead
  await submit("sadia", mkt, -6);
  await submit("rafiq", mkt, 26); // late
  await submit("mehnaz", mkt, -50); // submitted before withdrawing
  await submit("imran", mlp, -2);
  await submit("lamia", mlf, -10);

  /* ---------------- Grades ---------------- */
  const grade = (key: string, assessmentId: string, mark: number) =>
    prisma.grade.create({ data: { studentId: S[key].id, assessmentId, mark } });
  await grade("ayesha", cw1.id, 78);
  await grade("ayesha", mid.id, 72);
  await grade("tanvir", cw1.id, 58);
  await grade("tanvir", mid.id, 64);
  await grade("nusrat", cw1.id, 45);
  await grade("nusrat", mid.id, 38);
  await grade("arif", mid.id, 66);
  await grade("sadia", mkt.id, 81);
  await grade("rafiq", mkt.id, 35);
  await grade("mehnaz", mkt.id, 52);
  await grade("imran", mlp.id, 69);
  await grade("lamia", mlf.id, 74);

  /* ---------------- Result release ---------------- */
  const release = (key: string, published: boolean, withheldReason?: string) =>
    prisma.resultRelease.create({
      data: { studentId: S[key].id, published, publishedAt: published ? at(-3) : null, withheldReason: withheldReason ?? null },
    });
  await release("ayesha", true);
  await release("sadia", true);
  await release("lamia", true);
  await release("tanvir", false, "Outstanding tuition balance");
  await release("rafiq", false, "Awaiting exam board review");
  await release("nusrat", false);
  await release("arif", false);
  await release("mehnaz", false, "Withdrawn. Pending Registry review");
  await release("imran", false);
  await release("farhan", false);

  const counts = {
    programmes: await prisma.programme.count(),
    students: await prisma.student.count(),
    feeCharges: await prisma.feeCharge.count(),
    payments: await prisma.payment.count(),
    assessments: await prisma.assessment.count(),
    submissions: await prisma.submission.count(),
    grades: await prisma.grade.count(),
  };
  console.log("Seeded:", counts);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
