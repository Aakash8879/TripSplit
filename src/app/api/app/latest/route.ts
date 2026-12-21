import { getLatestAppRelease } from "@/lib/app-release.server";

/** The newest Android build, for the in-app update prompt. Public. */
export async function GET() {
  const release = await getLatestAppRelease();
  return Response.json({ release });
}
