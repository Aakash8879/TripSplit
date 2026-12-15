import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { RootLoader } from "@/components/layout/page-skeletons";

async function RootRedirect() {
  const user = await getCurrentUser();
  if (user) {
    return redirect("/dashboard");
  }
  return redirect("/login");
}

export default function HomePage() {
  return (
    <Suspense fallback={<RootLoader />}>
      <RootRedirect />
    </Suspense>
  );
}
