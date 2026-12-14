import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { Link, useLocation } from "react-router-dom"
import { useAuth } from "../context/AuthContext"
import { isNativeAppShell } from "../lib/api-base"
import "./CareerPublicChrome.css"
export const CONTACT={phone:"9114441122",support:"support@skylent.live",ceo:"ceo@skylent.in",address:"Patia, Bhubaneswar, Odisha 751024"} as const
export const whatsappUrl=(message="Hello Skylent, I would like to know more.")=>"https://wa.me/91"+CONTACT.phone+"?text="+encodeURIComponent(message)
export function useLegacyPublicChrome(){
  const {pathname}=useLocation()
  return isNativeAppShell() || pathname==="/preview/homepage" || (import.meta.env.DEV&&(import.meta.env.VITE_SKYLENT_LEGACY_HOME_TEST==="1"||import.meta.env.VITE_SKYLENT_TEAL_HOME_TEST==="1"))
}
export function CareerHeader(){
  const {user}=useAuth()
  const location=useLocation()
  const [open,setOpen]=useState(false)
  const ref=useRef<HTMLElement>(null),button=useRef<HTMLButtonElement>(null)
  const account=user?(user.role==="admin"?"/dashboard/curriculum":user.role==="superadmin"?"/dashboard/admin":"/dashboard/"+user.role):"/login"
  useEffect(()=>setOpen(false),[location.key])
  useEffect(()=>{if(!open)return;const fn=(e:KeyboardEvent)=>{if(e.key==="Escape"){setOpen(false);button.current?.focus()}};document.addEventListener("keydown",fn);return()=>document.removeEventListener("keydown",fn)},[open])
  useLayoutEffect(()=>{const node=ref.current;const canvas=node?.closest<HTMLElement>(".skylent-public-canvas");if(!node||!canvas)return;const update=()=>canvas.style.setProperty("--site-header-h",Math.ceil(node.getBoundingClientRect().height)+"px");update();const ro=new ResizeObserver(update);ro.observe(node);return()=>{ro.disconnect();canvas.style.removeProperty("--site-header-h")}},[])
  return <header className="career-header" ref={ref}><PortalSwitcher/><div className="career-width career-mainnav"><Link to="/" className="career-brand" aria-label="Skylent home"><img src="/skylent-purple-mark.svg" width="30" height="30" alt=""/>Skylent</Link><button ref={button} type="button" className="career-menu" aria-expanded={open} aria-controls="career-navigation" onClick={()=>setOpen(v=>!v)}>Menu</button><nav id="career-navigation" className={"career-links"+(open?" is-open":"")} aria-label="Main navigation"><Link to="/programmes">Career Programmes</Link><Link to="/sprint">Workshops</Link><Link to="/labs">SkyLab</Link><Link className="career-mobile-only" to={account}>{user?"My workspace":"Sign in"}</Link><Link className="career-mobile-only career-action" to="/diagnostic">Free Skill Test</Link></nav><div className="career-nav-actions"><Link to={account}>{user?"My workspace":"Sign in"}</Link><Link className="career-action" to="/diagnostic">Free Skill Test</Link></div></div></header>
}
export function CareerFooter(){
  const {user}=useAuth()
  const account=user?(user.role==="admin"?"/dashboard/curriculum":user.role==="superadmin"?"/dashboard/admin":"/dashboard/"+user.role):"/login"
  return <footer className="career-footer"><div className="career-width career-footer-grid"><div><Link to="/" className="career-brand"><img src="/skylent-purple-mark.svg" width="25" height="25" alt=""/>Skylent</Link><p>Practical tech, data and AI skills for your next career step.</p><p>{CONTACT.address}</p></div><div><h2>Learn & work</h2><Link to={account}>{user?"My workspace":"Sign in"}</Link><Link to="/programmes">Career Programmes</Link><Link to="/sprint">Workshops</Link><Link to="/diagnostic">Skill Assessment</Link><Link to="/labs">SkyLab</Link></div><div><h2>Who we serve</h2><Link to="/?audience=grad#programmes">For Grad Students</Link><Link to="/?audience=working#programmes">For Working Professionals</Link><Link to="/colleges">For Colleges &amp; TPOs</Link><Link to="/about">About Skylent</Link><Link to="/contact">Contact</Link></div><div><h2>Contact</h2><a href={"mailto:"+CONTACT.support}>{CONTACT.support}</a><a href={"mailto:"+CONTACT.ceo}>{CONTACT.ceo}</a><a href={"tel:+91"+CONTACT.phone}>+91 {CONTACT.phone}</a><a href={whatsappUrl()} target="_blank" rel="noopener noreferrer">WhatsApp enquiry</a></div></div><div className="career-width career-footer-bottom"><span>Skylent Global Private Limited · Built in India.</span><div><Link to="/terms">Terms</Link><Link to="/privacy">Privacy</Link></div></div></footer>}

export const FOUNDER_WHATSAPP = "https://wa.me/919114441122"
export const CAMPUS_PROPOSAL = "/skylent-college-pilot.pdf"

const individualLinks = [
  ["How It Works", "#how-it-works"], ["What You Get", "#what-you-get"],
  ["Modules", "#modules"], ["SkyLab", "#skylab"], ["Tuition", "#tuition"],
]
const campusLinks = [
  ["2-Day Blueprint", "#blueprint"], ["TPO & NAAC Report", "#report"], ["Campus FAQ", "#campus-faq"],
]

function PortalSwitcher() {
  const {pathname} = useLocation()
  const campus = pathname.replace(/\/$/, "") === "/colleges"
  return <div className="portal-strip">
    <div className="portal-width">
      <nav aria-label="Choose a portal">
        <Link to="/" aria-current={!campus ? "page" : undefined}>For Individuals<span> (Graduates &amp; Working Pros)</span></Link>
        <Link to="/colleges" aria-current={campus ? "page" : undefined}>For Colleges &amp; Universities</Link>
      </nav>
      <div className="portal-contact"><span>Bhubaneswar · Live Online</span><a href={FOUNDER_WHATSAPP} target="_blank" rel="noopener noreferrer">+91 {CONTACT.phone}</a></div>
    </div>
  </div>
}

export function PortalHeader({ campus, onSearch }: { campus: boolean; onSearch?: () => void }) {
  const [open, setOpen] = useState(false)
  const menu = useRef<HTMLButtonElement>(null)
  const location = useLocation()
  useEffect(() => setOpen(false), [location.key])
  useEffect(() => {
    if (!open) return
    function close(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false)
        menu.current?.focus()
      }
    }
    document.addEventListener("keydown", close)
    return () => document.removeEventListener("keydown", close)
  }, [open])
  return <>
    <PortalSwitcher />
    <header className="portal-nav">
      <div className="portal-width">
        <Link className="portal-brand" to={campus ? "/colleges" : "/"}>
          <img src="/skylent-purple-mark.svg" alt="" width="32" height="32" />SKYLENT
          <span>{campus ? "For campuses" : "Individuals"}</span>
        </Link>
        <button ref={menu} className="portal-menu" type="button" aria-label="Menu" aria-expanded={open} aria-controls="portal-links" onClick={()=>setOpen(v=>!v)}>
          <svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d={open ? "M3 3L17 17M17 3L3 17" : "M1 5H19M1 10H19M1 15H19"}/></svg>
        </button>
        <nav id="portal-links" aria-label={campus ? "Campus navigation" : "Individual navigation"} className={open ? "is-open" : ""} onClick={()=>setOpen(false)}>
          {(campus ? campusLinks : individualLinks).map(([label, href]) => <Link key={href} to={href}>{label}</Link>)}
          {campus ? <a href={FOUNDER_WHATSAPP} target="_blank" rel="noopener noreferrer">WhatsApp Founder</a> : <>
            <button type="button" aria-label="Search modules" aria-keyshortcuts="Meta+k Control+k" onClick={onSearch}>
              <svg width="15" height="15" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="1.8" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="M13 13l5 5"/></svg>⌘K
            </button>
            <Link to="/diagnostic">Skill Check</Link>
          </>}
        </nav>
        {campus ? <a className="portal-button" href={CAMPUS_PROPOSAL} download>Campus Proposal</a> : <Link className="portal-button" to="/sprint">Reserve · ₹499</Link>}
      </div>
    </header>
  </>
}
