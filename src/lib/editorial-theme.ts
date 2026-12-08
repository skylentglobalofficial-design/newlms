/**
 * Presentation scope, never an access decision. Admin and curriculum routes keep
 * their existing design. The public homepage continues to own its approved scope.
 */
const EDITORIAL_ROOTS = [
  "/dashboard/student", "/dashboard/faculty", "/dashboard/college",
  "/dashboard/organisation", "/dashboard/recruiter", "/learn", "/os",
  "/career-os", "/account/password", "/checkout", "/path", "/skills",
  "/education/school", "/education/exams", "/exams", "/labs", "/institutions",
  "/universities", "/employers", "/workshops", "/events", "/about", "/stories",
  "/blog", "/contact", "/terms", "/privacy", "/verify", "/reset-password",
] as const
export function usesEditorialWorkspace(pathname: string): boolean {
  const path = pathname.toLowerCase().replace(/\/+$/, "") || "/"
  return EDITORIAL_ROOTS.some(root => path === root || path.startsWith(root + "/"))
}
