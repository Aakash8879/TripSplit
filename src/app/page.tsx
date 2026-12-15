import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

async function RootRedirect() {
  const user = await getCurrentUser();
  if (user) {
    return redirect("/dashboard");
  }
  return redirect("/login");
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <div className="h-8 w-8 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
        </div>
      }
    >
      <RootRedirect />
    </Suspense>
  );
}
