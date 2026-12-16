// Presentation only. Role permissions are checked separately.
const EDITORIAL_ROOTS = [
  "/dashboard/admin", "/dashboard/student", "/dashboard/faculty", "/dashboard/organisation", "/dashboard/college", "/dashboard/recruiter",
  "/learn", "/os", "/career-os", "/labs", "/account/password",
] as const
export function usesEditorialWorkspace(pathname: string): boolean {
  const path = pathname.toLowerCase().replace(/\/+$/, "") || "/"
  return EDITORIAL_ROOTS.some(root => path === root || path.startsWith(root + "/"))
}
