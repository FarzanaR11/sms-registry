import { notFound } from "next/navigation";
import { getStudentDetail, listProgrammes } from "@/lib/services/students";
import { currentAcademicYear } from "@/lib/domain/rules";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { StudentForm } from "@/components/client/student-form";

export const metadata = { title: "Edit student" };

export default async function EditStudentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [s, programmes] = await Promise.all([getStudentDetail(id), listProgrammes()]);
  if (!s) notFound();
  return (
    <>
      <PageHeader title={`Edit ${s.fullName}`} description={<span className="font-mono">{s.studentNumber}</span>} />
      <Card className="max-w-3xl">
        <CardContent className="pt-5">
          <StudentForm
            studentId={s.id}
            hasFeeCharges={s.feeCharges.length > 0}
            programmes={programmes.map((p) => ({ id: p.id, code: p.code, name: p.name, annualFee: p.annualFee.toFixed(2), durationYears: p.durationYears }))}
            defaultAcademicYear={currentAcademicYear()}
            defaultFeeDueDate=""
            initial={{
              fullName: s.fullName,
              email: s.email,
              dateOfBirth: s.dateOfBirth.toISOString().slice(0, 10),
              programmeId: s.programmeId,
              academicYear: s.academicYear,
              yearOfStudy: s.yearOfStudy,
              status: s.status,
            }}
          />
        </CardContent>
      </Card>
    </>
  );
}
