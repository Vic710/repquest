import { Suspense } from "react";
import { ResetForm } from "@/components/release/ResetForm";

export default function ResetPage() {
  return (
    <Suspense fallback={<main className="min-h-dvh bg-[#111110]" />}>
      <ResetForm />
    </Suspense>
  );
}
