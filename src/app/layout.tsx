import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Registry — Student Management System", template: "%s · Registry" },
  description: "Registry module: enrolment, fees, assessment submission and results.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
