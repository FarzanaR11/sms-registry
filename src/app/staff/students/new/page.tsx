import { listProgrammes } from "@/lib/services/students";
import { currentAcademicYear, dhakaToday } from "@/lib/domain/rules";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { StudentForm } from "@/components/client/student-form";

export const metadata = { title: "Enrol student" };

export default async function NewStudentPage() {
  const programmes = await listProgrammes();
  const due = new Date(dhakaToday().getTime() + 30 * 86_400_000).toISOString().slice(0, 10);
  return (
    <>
      <PageHeader title="Enrol a student" description="Creates the student record, issues a Student ID and (optionally) charges the programme's tuition fee." />
      <Card className="max-w-3xl">
        <CardContent className="pt-5">
          <StudentForm
            programmes={programmes.map((p) => ({ id: p.id, code: p.code, name: p.name, annualFee: p.annualFee.toFixed(2), durationYears: p.durationYears }))}
            defaultAcademicYear={currentAcademicYear()}
            defaultFeeDueDate={due}
          />
        </CardContent>
      </Card>
    </>
  );
}
