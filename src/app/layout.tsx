import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "D.A.V Inter College — School Management System",
  description:
    "Official School Management Portal for D.A.V Inter College: Admin Panel, Teacher Panel, Student Management, and Attendance Analytics.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col font-sans bg-[#f4f6fb] text-slate-900">
        {children}
      </body>
    </html>
  );
}
