// Public constants shared by Express, Vite and the browser. Keep server dependencies out.
export const CONTACT = {
  company: "Skylent Global Private Limited",
  phone: "6370044001",
  support: "support@skylent.live",
  ceo: "ceo@skylent.in",
  address: "Patia, Bhubaneswar, Odisha 751024",
} as const
export const FOUNDER_WHATSAPP = "https://wa.me/91" + CONTACT.phone

export const PORTAL_META = {
  title: "Skylent — Practical Tech, Data & AI Career Programmes",
  desc: "Practical tech, data and AI career programmes for grad students and working professionals, plus campus workshops for colleges and TPOs. Explore published curricula, projects and confirmed batches.",
  image: "/images/hero-studio.jpg",
  alt: "Sunlit studio with a laptop and notebook",
}
export const CAMPUS_META = {
  title: "AI & Data Bootcamps for Colleges and Universities | Skylent",
  desc: "Host a two-day AI and data bootcamp at ₹0 cost to your college. Students build and deploy a project. TPOs receive a department-wise skill report and evidence for NAAC documentation.",
  image: "/images/campus-innovation-hall.jpg",
  alt: "Daylight in a university innovation hall",
}

export function portalForPath(pathname: string) {
  const route = pathname.replace(/\/$/, "")
  if (route === "") return PORTAL_META
  if (route === "/colleges") return CAMPUS_META
}
