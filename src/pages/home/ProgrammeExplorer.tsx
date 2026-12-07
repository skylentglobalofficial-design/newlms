import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { ExplorerCase } from "./ExplorerCase"
import { ExplorerIcon, ExplorerPaper } from "./ExplorerPaper"
import {
  families,
  legacyListingId,
  readExplorerRoute,
  type ExplorerItem,
  type Family,
} from "./explorer-catalogue"
import "./ProgrammeExplorer.css"

type Props = {
  items: ExplorerItem[]
  loading: Record<Family, boolean>
  notices: Record<Family, ReactNode>
  courseTotals: ReactNode
}

function Outline({ item }: { item: ExplorerItem }) {
  const degree = item.family === "degrees"
  const label = degree
    ? "Degree"
    : item.family === "courses"
      ? "Course"
      : "Programme"
  const planned = degree && item.status === "Planned pathway"
  return (
    <div className="pe-spread">
      <div className="pe-brief">
        <span className={item.open ? "pe-open" : "pe-listing-status"}>
          {item.status}
        </span>
        <h3>{item.title}</h3>
        {item.summary && <p>{item.summary}</p>}
        <div className="pe-facts">
          {item.facts.map((fact, i) => (
            <span key={i}>{fact}</span>
          ))}
        </div>
        <Link className="pe-primary" to={item.href} data-clear-launcher>
          {degree
            ? "View degree pathway"
            : `View ${label.toLowerCase()} details`}
          <span className="pe-sr"> · {item.title}</span>
        </Link>
      </div>
      <ExplorerPaper
        label={label + " outline"}
        title={degree ? "Study areas" : "Areas of focus"}
        footer={
          planned
            ? "Sample pathway · subject to partner confirmation"
            : undefined
        }
      >
        {item.topics.length ? (
          <ul className="pe-topic-list">
            {item.topics.map((topic) => (
              <li key={topic}>{topic}</li>
            ))}
          </ul>
        ) : (
          <p>See the listing for the available outline.</p>
        )}
      </ExplorerPaper>
    </div>
  )
}

export function ProgrammeExplorer({
  items,
  loading,
  notices,
  courseTotals,
}: Props) {
  const location = useLocation()
  const navigate = useNavigate()
  const params = new URLSearchParams(location.search)
  const legacy = readExplorerRoute(location.hash.slice(1))
  const route = legacy ?? readExplorerRoute(params.get("explore") ?? "")
  const family =
    families.find((group) => group.id === route?.family) ?? families[0]
  const listings = items.filter((item) => item.family === family.id)
  const active =
    listings.find((item) => item.id === route?.id) ??
    (legacy &&
      listings.find(
        (item) => item.id === legacyListingId(legacy.family, legacy.id),
      )) ??
    listings[0]
  const remembered = useRef<Partial<Record<Family, string>>>({})
  const drawer = useRef<HTMLDialogElement>(null)
  const chooser = useRef<HTMLButtonElement>(null)
  const rail = useRef<HTMLElement>(null)
  const tabBar = useRef<HTMLDivElement>(null)
  const busy = loading[family.id]

  useEffect(() => {
    if (active && !busy) remembered.current[family.id] = active.id
  }, [family.id, active?.id, busy])

  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 700px)")
    function onResize() {
      if (!mobile.matches && drawer.current?.open) drawer.current.close()
    }
    mobile.addEventListener("change", onResize)
    return () => mobile.removeEventListener("change", onResize)
  }, [])

  function select(familyId: Family, id?: string) {
    const target =
      id ??
      remembered.current[familyId] ??
      items.find((item) => item.family === familyId)?.id
    const search = new URLSearchParams(location.search)
    search.set("explore", target ? familyId + "/" + target : familyId)
    if (
      search.toString() !== params.toString() ||
      location.hash !== "#programmes"
    ) {
      navigate(
        {
          pathname: location.pathname,
          search: search.toString(),
          hash: "#programmes",
        },
        { preventScrollReset: true },
      )
    }
    if (drawer.current?.open) drawer.current.close()
  }

  function changeTab(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = families.length - 1
    const next: Record<string, number> = {
      Home: 0,
      End: last,
      ArrowRight: (index + 1) % families.length,
      ArrowLeft: (index + last) % families.length,
    }
    if (!Object.prototype.hasOwnProperty.call(next, event.key)) return
    event.preventDefault()
    const target = next[event.key]
    select(families[target].id)
    tabBar.current
      ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
      [target]?.focus()
  }

  function list() {
    return (
      <div className="pe-listings" role="group" aria-label={family.choose}>
        {listings.map((item) => (
          <button
            type="button"
            key={item.id}
            className="pe-listing"
            aria-controls="pe-detail"
            aria-pressed={item.id === active?.id}
            onClick={() => select(family.id, item.id)}
          >
            <span>{item.menuTitle ?? item.title}</span>
            <ExplorerIcon name="next" />
          </button>
        ))}
      </div>
    )
  }

  return (
    <section className="sk-explorer" id="programmes" aria-labelledby="pe-title">
      {legacy && <span id={location.hash.slice(1)} aria-hidden="true" />}
      <div className="pe-wrap">
        <div className="pe-intro">
          <div>
            <h2 id="pe-title">
              Find your <em>next learning path.</em>
            </h2>
            <p>
              Compare courses, professional programmes and degree pathways. Select a listing to see what you will work on.
            </p>
          </div>
          <Link className="pe-catalogue" to={family.href}>
            Full catalogue<span className="pe-sr"> · {family.label}</span> ↗
          </Link>
        </div>
        <div className="pe-switch-row">
          <div
            ref={tabBar}
            className="pe-path-tabs"
            role="tablist"
            aria-label="Learning paths"
          >
            {families.map((group, i) => (
              <button
                key={group.id}
                id={"pe-tab-" + group.id}
                type="button"
                role="tab"
                className="pe-path-tab"
                aria-controls={"pe-family-" + group.id}
                aria-selected={family.id === group.id}
                tabIndex={family.id === group.id ? 0 : -1}
                onClick={() => select(group.id)}
                onKeyDown={(event) => changeTab(event, i)}
              >
                <span className="pe-path-icon">
                  <ExplorerIcon name={group.icon} />
                </span>
                <span className="pe-path-title">{group.label}</span>
              </button>
            ))}
          </div>
        </div>
        {families.map((group) => (
          <div
            key={group.id}
            role="tabpanel"
            id={"pe-family-" + group.id}
            aria-labelledby={"pe-tab-" + group.id}
            hidden={group.id !== family.id}
          >
            {group.id === family.id && (
              <>
                <div className="pe-notice">{notices[family.id]}</div>
                {!busy &&
                  (active ? (
                    <>
                      <button
                        ref={chooser}
                        type="button"
                        className="pe-rail-launcher"
                        aria-haspopup="dialog"
                        aria-controls="pe-drawer"
                        onClick={() => {
                          drawer.current?.showModal()
                          drawer.current
                            ?.querySelector<HTMLButtonElement>(
                              '[aria-pressed="true"]',
                            )
                            ?.focus()
                        }}
                      >
                        <ExplorerIcon name="menu" />
                        <span>{family.choose}</span>
                        <ExplorerIcon name="next" />
                      </button>
                      <div className="pe-browser-grid">
                        <aside
                          ref={rail}
                          className="pe-listing-rail"
                          aria-label={family.choose}
                        >
                          <p className="pe-sidebar-label">{family.choose}</p>
                          {list()}
                        </aside>
                        <article
                          className="pe-details-area"
                          id="pe-detail"
                          aria-label={active.title}
                          key={active.id}
                        >
                          {active.caseKind ? (
                            <ExplorerCase
                              item={active}
                              kind={active.caseKind}
                            />
                          ) : (
                            <Outline item={active} />
                          )}
                        </article>
                      </div>
                      <dialog
                        ref={drawer}
                        id="pe-drawer"
                        className="pe-listing-drawer"
                        aria-label={family.choose}
                        onClose={() => {
                          const target = window.matchMedia("(max-width: 700px)")
                            .matches
                            ? chooser.current
                            : rail.current?.querySelector<HTMLButtonElement>(
                                '[aria-pressed="true"]',
                              )
                          target?.focus({ preventScroll: true })
                        }}
                        onClick={(event) => {
                          if (
                            event.target === event.currentTarget &&
                            event.clientX >
                              event.currentTarget.getBoundingClientRect().right
                          )
                            event.currentTarget.close()
                        }}
                      >
                        <div className="pe-drawer-head">
                          <span>{family.choose}</span>
                          <button
                            type="button"
                            className="pe-close"
                            aria-label="Close list"
                            onClick={() => drawer.current?.close()}
                          >
                            <ExplorerIcon name="close" />
                          </button>
                        </div>
                        <div className="pe-drawer-body">{list()}</div>
                      </dialog>
                    </>
                  ) : (
                    !notices[family.id] && (
                      <p>No listings in this section yet.</p>
                    )
                  ))}
                {family.id !== "degrees" && (
                  <div className="pe-totals">{courseTotals}</div>
                )}
              </>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}
