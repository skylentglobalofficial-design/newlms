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
  return <header className="career-header" ref={ref}><div className="career-utility"><div className="career-width"><nav aria-label="Who we serve"><Link to="/sprint">For Individuals</Link><Link to="/colleges">For Colleges</Link><Link to="/business">For Businesses</Link></nav><a href={whatsappUrl()} target="_blank" rel="noopener noreferrer">WhatsApp enquiry</a></div></div><div className="career-width career-mainnav"><Link to="/" className="career-brand" aria-label="Skylent home"><img src="/skylent-teal-mark.svg" width="30" height="30" alt=""/>Skylent</Link><button ref={button} type="button" className="career-menu" aria-expanded={open} aria-controls="career-navigation" onClick={()=>setOpen(v=>!v)}>Menu</button><nav id="career-navigation" className={"career-links"+(open?" is-open":"")} aria-label="Main navigation"><Link to="/programmes">Education</Link><Link to="/sprint">Live Work</Link><Link to="/labs">SkyLab</Link><Link className="career-mobile-only" to={account}>{user?"My workspace":"Sign in"}</Link><Link className="career-mobile-only career-action" to="/diagnostic">Start Free Diagnostic</Link></nav><div className="career-nav-actions"><Link to={account}>{user?"My workspace":"Sign in"}</Link><Link className="career-action" to="/diagnostic">Start Free Diagnostic</Link></div></div></header>
}
export function CareerFooter(){return <footer className="career-footer"><div className="career-width career-footer-grid"><div><Link to="/" className="career-brand"><img src="/skylent-teal-mark.svg" width="25" height="25" alt=""/>Skylent</Link><p>Education-led. Execution-driven. Evidence-backed.</p><p>{CONTACT.address}</p></div><div><h2>Learn & work</h2><Link to="/programmes">Education</Link><Link to="/sprint">Live Work</Link><Link to="/diagnostic">Skill Diagnostic</Link><Link to="/labs">SkyLab</Link></div><div><h2>Partner</h2><Link to="/colleges">For Colleges</Link><Link to="/business">For Businesses</Link><Link to="/about">About Skylent</Link><Link to="/contact">Contact</Link></div><div><h2>Contact</h2><a href={"mailto:"+CONTACT.support}>{CONTACT.support}</a><a href={"mailto:"+CONTACT.ceo}>{CONTACT.ceo}</a><a href={"tel:+91"+CONTACT.phone}>+91 {CONTACT.phone}</a><a href={whatsappUrl()} target="_blank" rel="noopener noreferrer">WhatsApp enquiry</a></div></div><div className="career-width career-footer-bottom"><span>Skylent Global Pvt. Ltd. · Built in India.</span><div><Link to="/terms">Terms</Link><Link to="/privacy">Privacy</Link></div></div></footer>}
