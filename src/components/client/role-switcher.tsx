"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { GraduationCap, ShieldCheck } from "lucide-react";
import { Button } from "../ui/button";
import { Select } from "../ui/input";
import { callApi } from "./api-client";
import { FormAlert } from "./form-alert";

type StudentOption = { id: string; studentNumber: string; fullName: string; status: string };

export function RoleSwitcher({ students }: { students: StudentOption[] }) {
  const router = useRouter();
  const [studentId, setStudentId] = useState(students[0]?.id ?? "");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function enter(role: "staff" | "student") {
    setBusy(role);
    setError(null);
    const r = await callApi("/api/session", { json: role === "staff" ? { role } : { role, studentId } });
    if (!r.ok) {
      setError(r.error.message);
      setBusy(null);
      return;
    }
    router.push(role === "staff" ? "/staff" : "/student");
    router.refresh();
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="flex flex-col rounded-lg border border-border bg-card p-6">
        <ShieldCheck className="size-8 text-primary" />
        <h2 className="mt-3 text-lg font-semibold">Registry staff</h2>
        <p className="mt-1 flex-1 text-sm text-muted-foreground">
          Enrol students, record payments, set assessments, enter marks and control result release.
        </p>
        <Button className="mt-5" onClick={() => enter("staff")} disabled={!!busy}>
          {busy === "staff" ? "Opening…" : "Continue as Staff"}
        </Button>
      </div>
      <div className="flex flex-col rounded-lg border border-border bg-card p-6">
        <GraduationCap className="size-8 text-primary" />
        <h2 className="mt-3 text-lg font-semibold">Student</h2>
        <p className="mt-1 text-sm text-muted-foreground">View fees, submit coursework and see published results.</p>
        <label htmlFor="student-pick" className="mt-4 text-xs font-medium text-muted-foreground">Act as</label>
        <Select id="student-pick" className="mt-1" value={studentId} onChange={(e) => setStudentId(e.target.value)}>
          {students.map((s) => (
            <option key={s.id} value={s.id}>
              {s.studentNumber} — {s.fullName} ({s.status.toLowerCase()})
            </option>
          ))}
        </Select>
        <Button className="mt-4" variant="outline" onClick={() => enter("student")} disabled={!!busy || !studentId}>
          {busy === "student" ? "Opening…" : "Continue as Student"}
        </Button>
      </div>
      <div className="sm:col-span-2"><FormAlert error={error} /></div>
    </div>
  );
}

export function SignOutButton() {
  const router = useRouter();
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={async () => {
        await callApi("/api/session", { method: "DELETE" });
        router.push("/");
        router.refresh();
      }}
    >
      Switch role
    </Button>
  );
}
