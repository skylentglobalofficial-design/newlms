/**
 * Presentation scope, never an access decision. Admin and curriculum routes keep
 * their existing design. The public homepage continues to own its approved scope.
 */
const EDITORIAL_ROOTS = [
  "/dashboard/student", "/dashboard/faculty", "/dashboard/organisation", "/dashboard/college", "/dashboard/recruiter",
  "/learn", "/os", "/career-os", "/labs", "/account/password",
] as const
export function usesEditorialWorkspace(pathname: string): boolean {
  const path = pathname.toLowerCase().replace(/\/+$/, "") || "/"
  return EDITORIAL_ROOTS.some(root => path === root || path.startsWith(root + "/"))
}
