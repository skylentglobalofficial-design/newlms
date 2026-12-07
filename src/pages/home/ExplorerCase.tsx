import { useRef, useState } from "react"
import { Link } from "react-router-dom"
import {
  HARBOR,
  HARBOR_EXCEPTIONS,
  NORTHWIND,
  NORTHWIND_MONTHS,
} from "@/components/programme/programme-content"
import { formatInr } from "@/lib/northwind-preview"
import type { CaseKind, ExplorerItem } from "./explorer-catalogue"
import { ExplorerIcon, ExplorerPaper } from "./ExplorerPaper"

const cases = {
  sales: {
    title: "Retail Sales Review",
    paper: "SkyLab · SQL worksheet",
    action: "Try the sales case",
    summary:
      "Which category earns the most after returns? Use a retail sales extract to make a stock recommendation.",
    steps: [
      `${NORTHWIND.rows} order lines from six months of retail sales.`,
      "Clean the records, then compare net revenue in SQL.",
      "A sales review with a chart and a stock recommendation.",
    ],
  },
  product: {
    title: "Operations Inbox",
    paper: "Skylent · case file",
    action: "Try the product case",
    summary:
      "A weekend delivery fails. Who owns the follow-up? Use store incident notes to decide what the team should build first.",
    steps: [
      `${HARBOR.interviews} staff interviews and a log of ${HARBOR.exceptions} weekend incidents.`,
      "Choose one problem two engineers can tackle in six weeks.",
      "A priority memo explaining the first fix and how to test it.",
    ],
  },
}

const questions = {
  category: {
    prompt:
      "Electronics leads on revenue. What else would you check before buying more stock?",
    options: [
      [
        "Profit margin",
        "Sales after returns show which category earned the most revenue. Compare costs and profit margins before increasing the order.",
      ],
      [
        "Revenue rank alone",
        "The rank shows which category sells more. Compare costs as well to see how much profit the extra stock could earn.",
      ],
    ],
  },
  month: {
    prompt:
      "Revenue fell between March and April. What would help explain the change?",
    options: [
      [
        "Only the monthly ranking",
        "The ranking shows the drop. Compare units sold and discounts to investigate what caused it.",
      ],
      [
        "Units sold and discounts",
        "Compare March and April order lines. Fewer units, deeper discounts or a different product mix could each lower revenue.",
      ],
    ],
  },
  product: {
    prompt:
      "One failure was forgotten on a walkie and another was buried in a chat. What would you test first?",
    options: [
      [
        "Send another group alert",
        "Messages already get buried in the group chat. Try giving each failed delivery one named owner.",
      ],
      [
        "Assign one owner per failure",
        "A named owner gives the cashier someone to follow up with. On Monday, check how many weekend failures still have no owner.",
      ],
    ],
  },
}

const stepLabels = [
  ["file", "Start with"],
  ["focus", "Work through"],
  ["pencil", "Hand in"],
] as const

export function ExplorerCase({
  item,
  kind,
}: {
  item: ExplorerItem
  kind: CaseKind
}) {
  const [alternate, setAlternate] = useState(false)
  const [choice, setChoice] = useState<number | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const content = cases[kind]
  const sales = kind === "sales"
  const labels = sales
    ? ["By category", "By month"]
    : ["Delivery failures", "All exceptions"]
  const totals = alternate ? NORTHWIND_MONTHS : NORTHWIND.categories
  const peak = Math.max(...totals.map((row) => row.value))
  const incidents = HARBOR_EXCEPTIONS.filter((row) => alternate || row.delivery)
  const question =
    questions[sales ? (alternate ? "month" : "category") : "product"]

  function openCase() {
    setChoice(null)
    dialog.current?.showModal()
    dialog.current?.querySelector(".pe-dialog-body")?.scrollTo(0, 0)
  }

  return (
    <>
      <div className="pe-spread">
        <div className="pe-brief">
          <span className={item.open ? "pe-open" : "pe-listing-status"}>
            {item.status}
          </span>
          <h3>{item.title}</h3>
          <p>{content.summary}</p>
          <div className="pe-facts">
            {item.facts.slice(0, 2).map((f) => (
              <span key={f}>{f}</span>
            ))}
          </div>
          <div className="pe-actions" data-clear-launcher>
            <button
              type="button"
              className="pe-primary"
              onClick={openCase}
              aria-haspopup="dialog"
            >
              {content.action}
            </button>
            <Link className="pe-sample-link" to={item.href}>
              View course<span className="pe-sr"> · {item.title}</span>
            </Link>
          </div>
        </div>
        <ExplorerPaper
          label={content.paper}
          title={content.title}
          footer={
            <>
              <span>
                {sales
                  ? "Net revenue · ₹ lakh"
                  : `${Math.min(3, incidents.length)} of ${incidents.length} incidents shown`}
              </span>
              <span>{sales ? NORTHWIND.window : HARBOR.weekend}</span>
            </>
          }
        >
          <div
            className="pe-sheet-choices"
            role="group"
            aria-label={sales ? "Group net revenue" : "Filter incident log"}
          >
            {labels.map((label, i) => (
              <button
                type="button"
                key={label}
                className="pe-mini-option"
                aria-pressed={alternate === Boolean(i)}
                onClick={() => setAlternate(Boolean(i))}
              >
                {label}
              </button>
            ))}
          </div>
          {sales ? (
            <ul className="pe-graph" aria-label="Net revenue in Indian rupees">
              {totals.map(({ name, value }) => (
                <li className={value === peak ? "pe-peak" : ""} key={name}>
                  <div className="pe-stem" aria-hidden="true">
                    <span className="pe-value">
                      ₹{(value / 100000).toFixed(2)}L
                    </span>
                    <span
                      className="pe-bar"
                      style={{ height: (75 * value) / peak + "%" }}
                    />
                  </div>
                  <span className="pe-graph-name">
                    {name}
                    <span className="pe-sr">, {formatInr(value)}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="pe-log" aria-label="Incident log excerpt">
              {incidents.slice(0, 3).map((row) => (
                <li key={row.id}>
                  <b>{row.type}</b>
                  <small>{row.store}</small>
                </li>
              ))}
            </ul>
          )}
        </ExplorerPaper>
      </div>
      <div className="pe-inside">
        <h4>Inside the project</h4>
        <dl className="pe-steps">
          {stepLabels.map(([icon, name], i) => (
            <div key={name} className="pe-step">
              <dt>
                <ExplorerIcon name={icon} />
                {name}
              </dt>
              <dd>{content.steps[i]}</dd>
            </div>
          ))}
        </dl>
      </div>
      <dialog
        ref={dialog}
        aria-labelledby="pe-case-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close()
        }}
      >
        <div className="pe-dialog-top">
          <span className="pe-meta-label">{item.title} · course sample</span>
          <button
            type="button"
            className="pe-close"
            aria-label="Close sample"
            autoFocus
            onClick={() => dialog.current?.close()}
          >
            <ExplorerIcon name="close" />
          </button>
        </div>
        <div className="pe-dialog-body">
          <h2 id="pe-case-title">
            {sales ? content.title : "Who owns a failed delivery?"}
          </h2>
          {sales ? (
            <>
              <p>
                In this fictional course dataset, {NORTHWIND.validRows} of{" "}
                {NORTHWIND.rows} order lines have positive units, a positive
                price and no return. Net revenue includes discounts.
              </p>
              <table className="pe-numeric">
                <caption>
                  {NORTHWIND.window} · {alternate ? "monthly" : "category"}{" "}
                  totals
                </caption>
                <thead>
                  <tr>
                    <th scope="col">{alternate ? "Month" : "Category"}</th>
                    <th scope="col">Net revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {totals.map((row) => (
                    <tr key={row.name}>
                      <td>{row.name}</td>
                      <td>{formatInr(row.value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ) : (
            <p>
              In this fictional retail case, three weekend delivery failures
              surfaced through different channels. All three needed a written
              handover.
            </p>
          )}
          <fieldset className="pe-decision">
            <legend>{question.prompt}</legend>
            <div className="pe-decision-options">
              {question.options.map(([label], i) => (
                <button
                  key={label}
                  type="button"
                  className="pe-decision-option"
                  aria-pressed={choice === i}
                  onClick={() => setChoice(i)}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="pe-case-feedback" role="status">
              {choice !== null && question.options[choice][1]}
            </p>
          </fieldset>
          {!sales && (
            <>
              <h3 className="pe-evidence-title">
                Evidence · {incidents.length}{" "}
                {alternate ? "weekend exceptions" : "delivery failures"}
              </h3>
              <ul className="pe-case-list">
                {incidents.map((row) => (
                  <li key={row.id}>
                    <span className="pe-case-id">{row.id}</span>
                    <div>
                      <b>
                        {row.store} · {row.type}
                      </b>
                      <p>{row.lived}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <p>
                Keep the first test small enough for two engineers in six weeks.
              </p>
            </>
          )}
        </div>
      </dialog>
    </>
  )
}
