import { useEffect, useRef, useState } from "react"
import { Link, NavLink, useLocation } from "react-router-dom"
import { useAuth } from "../context/AuthContext"
import { isNativeAppShell } from "../lib/api-base"
import { CONTACT, FOUNDER_WHATSAPP, REFUND_POLICY } from "../../server/src/lib/portal-info"
import { VisitorEnquiry } from "./VisitorEnquiry"
import { loginFor } from "../lib/safe-return"
import "./CareerPublicChrome.css"

export { CONTACT, FOUNDER_WHATSAPP }
export const whatsappUrl=(message="Hello Skylent, I would like to know more.")=>FOUNDER_WHATSAPP+"?text="+encodeURIComponent(message)
export function useLegacyPublicChrome(){
  const {pathname}=useLocation()
  return isNativeAppShell() || pathname==="/preview/homepage" || (import.meta.env.DEV&&(import.meta.env.VITE_SKYLENT_LEGACY_HOME_TEST==="1"||import.meta.env.VITE_SKYLENT_TEAL_HOME_TEST==="1"))
}
function useAccountLink() {
  const {user}=useAuth()
  const location=useLocation()
  return !user ? (location.pathname==="/login" ? "/login"+location.search : loginFor(location)) : user.role==="superadmin" ? "/dashboard/admin"
    : user.role==="admin" ? "/dashboard/curriculum" : "/dashboard/"+user.role
}

export function CareerHeader() {
  return <PortalHeader campus={false}/>
}

const catalogueLinks = [
  ["All programmes","/programmes"], ["Degrees","/education"], ["Career Tracks","/tracks"], ["Advanced Certifications","/certifications"],
]

function FooterCallback({campus,close}:{campus:boolean;close:()=>void}) {
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const dialog=ref.current!
    // StrictMode mounts effects twice in development. Closing in cleanup queues a
    // `close` event that fires after the second mount and dismisses the form, so
    // open only once and let unmounting remove the modal.
    if(!dialog.open)dialog.showModal()
  },[])
  return <dialog className="footer-dialog" ref={ref} aria-labelledby="footer-request-title" onClose={close}>
    <header>
      <strong id="footer-request-title">Request a callback</strong>
      <button type="button" aria-label="Close" onClick={()=>ref.current?.close()}>×</button>
    </header>
    <VisitorEnquiry
      interest={campus?"Campus bootcamp":"Programme information"}
      interestOptions={campus?["Campus rollout","TPO & NAAC report"]:["Weekend workshop","Builder Sprint","Career tracks","Degree pathways"]}
      campus={campus}
    />
  </dialog>
}

export function CareerFooter({focused=false}:{focused?:boolean}={}){
  const account=useAccountLink()
  const campus=useLocation().pathname.startsWith("/colleges")
  const [callbackOpen,setCallbackOpen]=useState(false)
  const copyright=<>© 2026 {CONTACT.company}. All rights reserved.</>
  const policies=<div>
    <Link to="/terms">Terms</Link>
    <Link to={REFUND_POLICY}>Refund Policy</Link>
    <Link to="/privacy">Privacy</Link>
  </div>
  if(focused)return <footer className="career-footer"><div className="portal-width career-footer-bottom"><span>{copyright} · {CONTACT.support}</span>{policies}</div></footer>
  return <footer className="career-footer">
    <div className="portal-width career-footer-grid">
      <div>
        <Link to="/" className="portal-brand"><img src="/skylent-purple-mark.svg" width="28" height="28" alt=""/>SKYLENT</Link>
        <p>{CONTACT.company}</p>
        <p>{CONTACT.address}</p>
        <h2>Company</h2>
        <Link to="/about">About Skylent</Link>
      </div>
      <div>
        <h2>Learn &amp; work</h2>
        {catalogueLinks.map(([name,path])=><NavLink key={path} to={path}>{name}</NavLink>)}
        <Link to="/sprint">Workshops</Link>
        <NavLink to="/skylab">SkyLab</NavLink>
        <Link to="/labs">Practice labs</Link>
      </div>
      <div>
        <h2>Who we serve</h2>
        <Link to="/programmes?audience=College+Student">College students</Link>
        <Link to="/programmes?audience=Graduate">Graduates</Link>
        <Link to="/programmes?audience=Working+Pro">Working professionals</Link>
        <Link to="/colleges">Colleges &amp; universities</Link>
        <Link to="/verify">Verify a certificate</Link>
        <Link to={account}>{account.startsWith("/login")?"Sign in":"My workspace"}</Link>
      </div>
      <div>
        <h2>Contact</h2>
        <a href={FOUNDER_WHATSAPP} target="_blank" rel="noopener noreferrer">WhatsApp +91 {CONTACT.phone}</a>
        <button type="button" className="footer-request" aria-haspopup="dialog" onClick={()=>setCallbackOpen(true)}>Request a callback</button>
        {callbackOpen&&<FooterCallback campus={campus} close={()=>setCallbackOpen(false)}/>}
        <a href={"tel:+91"+CONTACT.phone}>Call +91 {CONTACT.phone}</a>
        <a href={"mailto:"+CONTACT.ceo}>Founder · {CONTACT.ceo}</a>
        <a href={"mailto:"+CONTACT.support}>Support · {CONTACT.support}</a>
      </div>
    </div>
    <div className="portal-width career-footer-bottom">
      <span>{copyright}<br/>No job guarantee — outcomes depend on shipped work and interview readiness</span>
      {policies}
    </div>
  </footer>
}

export const CAMPUS_PROPOSAL = "/skylent-college-pilot.pdf"

const individualLinks = [
  ["Programmes","/programmes"], ["Workshop","/sprint"], ["About","/about"],
]
const campusLinks = [
  ["Overview","/colleges"], ["Bootcamps","/colleges/bootcamps"],
  ["TPO & NAAC Report","/colleges/tpo-report"], ["Rollout","/colleges/rollout"],
  ["Contact","/colleges/contact"],
]

function PortalSwitcher({campus}:{campus:boolean}) {
  const [mobile,setMobile]=useState(()=>typeof window!=="undefined" && window.matchMedia("(max-width: 800px)").matches)
  useEffect(()=>{
    const media=window.matchMedia("(max-width: 800px)")
    const update=()=>setMobile(media.matches)
    media.addEventListener("change",update)
    return ()=>media.removeEventListener("change",update)
  },[])
  return <div className="portal-strip">
    <div className="portal-width">
      <nav aria-label="Choose a portal">
        <Link to="/" aria-current={!campus ? "page" : undefined} aria-label="For Individuals"><span>For </span>Individuals</Link>
        <Link to="/colleges" aria-current={campus ? "page" : undefined} aria-label="For Colleges &amp; Universities"><span>For </span>Colleges<span> &amp; Universities</span></Link>
      </nav>
      <div className="portal-contact"><span>{campus ? "ON-CAMPUS ACROSS INDIA · BHUBANESWAR HQ" : "LIVE ONLINE ACROSS INDIA"}</span><span className="utility-dot"> · </span><a href={mobile?"tel:+91"+CONTACT.phone:FOUNDER_WHATSAPP} target={mobile?undefined:"_blank"} rel="noopener noreferrer">+91 {CONTACT.phone}</a></div>
    </div>
  </div>
}

export function PortalHeader({ campus, focused=false }: { campus: boolean; focused?:boolean }) {
  const [open, setOpen] = useState(false)
  const menu = useRef<HTMLButtonElement>(null)
  const location = useLocation()
  const account=useAccountLink()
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
    <PortalSwitcher campus={campus} />
    <header className="portal-nav career-header">
      <div className="portal-width">
        <Link className="portal-brand" to={campus ? "/colleges" : "/"}>
          <img src="/skylent-purple-mark.svg" alt="" width="32" height="32" />SKYLENT
          <span>{campus ? "For campuses" : "Individuals"}</span>
        </Link>
        {!focused&&<><button ref={menu} className="portal-menu" type="button" aria-label="Menu" aria-expanded={open} aria-controls="portal-links" onClick={()=>setOpen(v=>!v)}>
          <svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d={open ? "M3 3L17 17M17 3L3 17" : "M1 5H19M1 10H19M1 15H19"}/></svg>
        </button>
        <nav id="portal-links" aria-label="Individual navigation" className={open ? "is-open" : ""} onClick={()=>setOpen(false)}>
          {individualLinks.map(([label, href]) =>
            <Link key={href} to={href} aria-current={href===location.pathname.replace(/\/$/,"") ? "page" : undefined}>{label}</Link>)}
        </nav>
        </>}
        <div className="portal-contact-actions">
          <Link className="portal-button secondary" to={account}>{account.startsWith("/login")?"Login":"Dashboard"}</Link>
          <a className="portal-button" href={FOUNDER_WHATSAPP} target="_blank" rel="noopener noreferrer" aria-label="Talk to Team on WhatsApp">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
              <path d="M5.2 18.3 4 22l4.3-1.2A10 10 0 1 0 5.2 18.3Z"/>
              <path fill="currentColor" stroke="none" d="M8.2 6.8c-.6 0-1.6 1.2-1.6 2.5 0 2.5 4.6 7.9 8.6 7.9 1.4 0 2.7-1.1 2.7-2.4 0-.4-2.7-1.8-3.1-1.7l-1.2 1.4a8.4 8.4 0 0 1-4-3.7l1-1.3c.1-.3-1-2.7-1.3-2.7Z"/>
            </svg><span>Talk to Team</span>
          </a>
        </div>
      </div>
    </header>
    {campus && !focused && <nav className="campus-subnav" aria-label="Campus navigation">
      {campusLinks.map(([name,to])=><NavLink key={to} end to={to}>{name}</NavLink>)}
    </nav>}
  </>
}
