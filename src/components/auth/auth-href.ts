/** Builds a link between auth pages that keeps the post-login destination. */
export function authHref(
  path: "/login" | "/register" | "/forgot-password",
  redirectTo: string
): string {
  return redirectTo === "/dashboard"
    ? path
    : `${path}?redirect=${encodeURIComponent(redirectTo)}`;
}
