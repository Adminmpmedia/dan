import Link from "next/link";
import { Clock } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

export default function TeacherPendingPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f4f6fb] p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-[#e4e9f2] overflow-hidden text-center">
        <div className="bg-[#0b1f4b] px-6 py-5 border-b-4 border-[#f5b400]">
          <BrandLogo size="md" dark subtitle="Account Verification" />
        </div>
        <div className="p-8 space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 mx-auto flex items-center justify-center">
            <Clock className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-extrabold text-[#0b1f4b]">
            Pending Admin Approval
          </h1>
          <p className="text-sm font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-4">
            Your registration is waiting for Admin approval.
          </p>
          <Link
            href="/teacher/login"
            className="inline-block px-5 py-2.5 rounded-xl bg-[#0b1f4b] text-white font-bold text-sm"
          >
            Back to Teacher Login
          </Link>
        </div>
      </div>
    </div>
  );
}
