import { useEffect, useId, useState } from "react"
import { Link } from "react-router-dom"

type SandboxPreset = {
  badge: string
  title: string
  subtitle: string
  sampleLabel: string
  defaultInput: string
  evaluate: (input: string) => {
    passed: boolean
    headline: string
    metrics: Array<{ label: string; value: string }>
    diagnostics: string[]
  }
}

const NORTHWIND_PRESET: SandboxPreset = {
  badge: "Interactive Retail Sales SQL & Margin Workbench",
  title: "the retailer Sales Query & Valid-Row Auditor (180 Raw → 166 Valid Rows)",
  subtitle: "Inspect a sample SQL query against pattern checks. Open the SQL runner to execute it against the dataset.",
  sampleLabel: "SQL query on retail_sales (180 order lines · Jan–Jun 2026)",
  defaultInput: [
    "SELECT category,",
    "  COUNT(*) AS valid_orders,",
    "  ROUND(SUM(units * unit_price * (1 - discount_pct / 100.0))) AS net_revenue_inr",
    "FROM retail_sales",
    "WHERE units >0 AND unit_price >0 AND returned = 'no'",
    "GROUP BY category",
    "ORDER BY net_revenue_inr DESC;",
  ].join("\n"),
  evaluate(input: string) {
    const q = input.toLowerCase()
    const hasSelect = q.includes("select")
    const hasFrom = q.includes("retail_sales")
    const filtersReturned = /returned\s*=\s*'no'|returned\s*!=\s*'yes'/i.test(input)
    const filtersPositive = /units\s*>\s*0/i.test(input) && /unit_price\s*>\s*0/i.test(input)
    const hasDiscount = /discount_pct|discount/i.test(input)
    const groupsByMonth = /group\s+by\s+.*month/i.test(input)

    if (!hasSelect || !hasFrom) {
      return {
        passed: false,
        headline: "Query must SELECT from retail_sales.",
        metrics: [
          { label: "Raw Rows", value: "180" },
          { label: "Valid Rows", value: "0" },
          { label: "Status", value: "Syntax Error" },
        ],
        diagnostics: [
          "✗ Include SELECT ... FROM retail_sales in your query.",
        ],
      }
    }

    const validRows = filtersReturned && filtersPositive ? 166 : 180
    const netRev = filtersReturned && filtersPositive
      ? hasDiscount ? "₹8,12,020" : "₹8,84,500 (Unadjusted)"
      : "₹9,40,000 (Includes 14 invalid/returned rows)"

    const diagnostics: string[] = [
      filtersReturned && filtersPositive
        ? "✓ Row hygiene verified: 14 returned/zero-unit rows excluded → 166 valid rows."
        : "Missing WHERE units >0 AND unit_price >0 AND returned = 'no' (14 invalid rows still included).",
      hasDiscount
        ? "✓ Net revenue formula applied: ₹8,12,020 total across 4 categories."
        : "Apply (1 - discount_pct / 100.0) to isolate net revenue after promotional discounts.",
      groupsByMonth
        ? "✓ Monthly trend (Jan–Jun): May peaks at ₹1,58,240 · Feb dips to ₹1,18,900."
        : "✓ Category mix: Electronics ₹3,47,072 (42.7%) · Apparel ₹1,79,739 · Home ₹1,55,457 · Grocery ₹1,29,752.",
    ]

    return {
      passed: filtersReturned && filtersPositive,
      headline:
        filtersReturned && filtersPositive
          ? `Sample hygiene patterns matched. Reference dataset: ${validRows} valid rows · ${netRev} net revenue.`
          : `Sample hygiene patterns incomplete. Reference figures: ${validRows} rows · ${netRev}.`,
      metrics: [
        { label: "Valid Rows", value: `${validRows} / 180` },
        { label: "Net Revenue", value: netRev },
        { label: "Top Category", value: "Electronics (₹3,47,072)" },
      ],
      diagnostics,
    }
  },
}

const HARBOR_DESK_PRESET: SandboxPreset = {
  badge: "Interactive Operations Inbox PRD & Store Exception Triage Studio",
  title: "the retailer Store Exception & 6-Week Engineering Bet Validator",
  subtitle: "Filter 18 store-manager interviews across 12 stores, isolate the delivery-exception root cause, and validate a 2-engineer, 6-week PRD scope.",
  sampleLabel: "PRD scope & exception filter config (JSON)",
  defaultInput: JSON.stringify(
    {
      targetBottleneck: "delivery_exceptions_without_written_trail",
      affectedStores: 12,
      interviewsReviewed: 18,
      engineeringHeadcount: 2,
      sprintWeeks: 6,
      chosenBet: "Shared Store Exception Log with 1-Tap Photo + SKU Receipt",
      nonGoals: ["Full ERP replacement", "Automated supplier ordering"],
    },
    null,
    2,
  ),
  evaluate(input: string) {
    try {
      const cfg = JSON.parse(input) as Record<string, unknown>
      const eng = Number(cfg.engineeringHeadcount ?? 0)
      const weeks = Number(cfg.sprintWeeks ?? 0)
      const nonGoals = Array.isArray(cfg.nonGoals) ? cfg.nonGoals : []
      const withinConstraint = eng > 0 && eng <= 2 && weeks > 0 && weeks <= 6
      const hasNonGoals = nonGoals.length >= 1
      const diagnostics = [
        withinConstraint
          ? `✓ Scope respects engineering constraint (${eng} engineers × ${weeks} weeks).`
          : `✗ Scope exceeds the retailer constraint (must fit <= 2 engineers and <= 6 weeks, got ${eng} eng / ${weeks} wks).`,
        hasNonGoals
          ? `✓ Explicit non-goals defined (${nonGoals.length} out-of-scope items locked).`
          : "✗ PRD is missing explicit non-goals to prevent scope creep.",
        "✓ Root cause isolated: 68% of weekend escalations stem from unlogged delivery discrepancies across 12 stores.",
      ]
      return {
        passed: withinConstraint && hasNonGoals,
        headline:
          withinConstraint && hasNonGoals
            ? "PRD scope validated: fits 2-engineer, 6-week constraint with clear non-goals."
            : "PRD scope violates capacity constraint or lacks non-goal boundaries.",
        metrics: [
          { label: "Stores Audited", value: "12 Stores" },
          { label: "Team Constraint", value: `${eng} Eng · ${weeks} Wks` },
          { label: "Exception Coverage", value: "68% Weekend Drops" },
        ],
        diagnostics,
      }
    } catch {
      return {
        passed: false,
        headline: "Invalid JSON PRD configuration. Check syntax and try again.",
        metrics: [],
        diagnostics: ["Could not parse JSON input."],
      }
    }
  },
}

const SANDBOX_PRESETS: Record<string, SandboxPreset> = {
  northwind: NORTHWIND_PRESET,
  "northwind-commercial-review": NORTHWIND_PRESET,
  "northwind-margin-audit": NORTHWIND_PRESET,
  "data-analytics": NORTHWIND_PRESET,
  "harbor-desk-prd": HARBOR_DESK_PRESET,
  "harbor-desk-case": HARBOR_DESK_PRESET,
  "product-management": HARBOR_DESK_PRESET,
  "python-pipeline-audit": {
    badge: "Interactive Python ETL & Quarantine Validator",
    title: "Settlement Feed Idempotency & Dead-Letter Simulator",
    subtitle: "Test JSONL settlement batches against composite deduplication keys (gateway_tx_id, settlement_epoch) and schema quarantine rules.",
    sampleLabel: "Sample JSONL settlement batch (with duplicate retry & negative fee)",
    defaultInput: [
      '{"gateway_tx_id":"gw_901","settlement_epoch":1730246400,"currency":"INR","amount_paise":14900,"fee_paise":298}',
      '{"gateway_tx_id":"gw_901","settlement_epoch":1730246400,"currency":"INR","amount_paise":14900,"fee_paise":298}',
      '{"gateway_tx_id":"gw_902","settlement_epoch":1730246400,"currency":"","amount_paise":9900,"fee_paise":-50}',
      '{"gateway_tx_id":"gw_903","settlement_epoch":1730246400,"currency":"USD","amount_paise":25000,"fee_paise":500}',
    ].join("\n"),
    evaluate(input: string) {
      const lines = input.split("\n").map((l) =>l.trim()).filter(Boolean)
      const seen = new Set<string>()
      let accepted = 0
      let duplicates = 0
      let quarantined = 0
      const diagnostics: string[] = []

      lines.forEach((line, idx) => {
        try {
          const row = JSON.parse(line) as Record<string, unknown>
          const txId = String(row.gateway_tx_id ?? "").trim()
          const epoch = Number(row.settlement_epoch ?? 0)
          const currency = String(row.currency ?? "").trim()
          const amount = Number(row.amount_paise ?? NaN)
          const fee = Number(row.fee_paise ?? NaN)
          if (!txId || !epoch || !currency || Number.isNaN(amount) || Number.isNaN(fee) || amount <= 0 || fee < 0) {
            quarantined += 1
            diagnostics.push(`Line ${idx + 1} (${txId || "unknown"}): Quarantined → INVALID_SCHEMA_OR_NEGATIVE_FEE`)
            return
          }
          const key = `${txId}:${epoch}`
          if (seen.has(key)) {
            duplicates += 1
            diagnostics.push(`Line ${idx + 1} (${txId}): Deduplicated → DUPLICATE_COMPOSITE_KEY (${key})`)
            return
          }
          seen.add(key)
          accepted += 1
          diagnostics.push(`Line ${idx + 1} (${txId}): Accepted (${currency} ${amount} minor units)`)
        } catch {
          quarantined += 1
          diagnostics.push(`Line ${idx + 1}: Quarantined → MALFORMED_JSON_LINE`)
        }
      })

      return {
        passed: accepted >0 && (duplicates >0 || quarantined >0),
        headline: `Processed ${lines.length} rows: ${accepted} committed, ${duplicates} duplicate retries suppressed, ${quarantined} quarantined.`,
        metrics: [
          { label: "Committed Ledger Rows", value: String(accepted) },
          { label: "Idempotent Retries Blocked", value: String(duplicates) },
          { label: "Dead-Letter Quarantined", value: String(quarantined) },
        ],
        diagnostics,
      }
    },
  },
  "churn-cohort-validation": {
    badge: "Interactive Out-of-Time Validation & Precision@K Simulator",
    title: "Temporal Split & Retention Capacity ROI Auditor",
    subtitle: "Check feature lists for post-cutoff target leakage and compute net monthly LTV retained at Top-500 weekly outreach capacity.",
    sampleLabel: "Candidate feature list & outreach parameters (JSON)",
    defaultInput: JSON.stringify(
      {
        cutoffDate: "2026-06-30",
        weeklyOutreachCapacity: 500,
        PrecisionAtTop500: 0.64,
        avgAnnualContractValueInr: 48000,
        saveRateOnTrueChurner: 0.35,
        features: [
          "rolling_30d_active_seats_ratio",
          "support_sla_breaches_last_14d",
          "invoice_payment_delay_days_pre_cutoff",
        ],
      },
      null,
      2,
    ),
    evaluate(input: string) {
      try {
        const cfg = JSON.parse(input) as {
          weeklyOutreachCapacity?: number
          PrecisionAtTop500?: number
          avgAnnualContractValueInr?: number
          saveRateOnTrueChurner?: number
          features?: string[]
        }
        const features = Array.isArray(cfg.features) ? cfg.features : []
        const leaky = features.filter((f) => /cancellation_request|post_cutoff|exit_survey|winback/i.test(f))
        const cap = Number(cfg.weeklyOutreachCapacity ?? 500)
        const prec = Number(cfg.PrecisionAtTop500 ?? 0.6)
        const acv = Number(cfg.avgAnnualContractValueInr ?? 48000)
        const saveRate = Number(cfg.saveRateOnTrueChurner ?? 0.35)
        const trueChurnersReached = Math.round(cap * prec)
        const expectedSaves = Math.round(trueChurnersReached * saveRate)
        const grossSavedInr = expectedSaves * acv

        const diagnostics = [
          leaky.length === 0
            ? "✓ Zero post-cancellation target leakage detected in feature list."
            : `✗ Target leakage detected: ${leaky.join(", ")} must be stripped before training.`,
          `Out-of-time Top-${cap} outreach reaches ${trueChurnersReached} true at-risk accounts (${Math.round(prec * 100)}% Precision@K).`,
          `At ${Math.round(saveRate * 100)}% intervention save rate, expected weekly ARR preserved: ₹${grossSavedInr.toLocaleString("en-IN")}.`,
        ]
        return {
          passed: leaky.length === 0 && prec >= 0.5,
          headline: leaky.length === 0 ? "Out-of-time feature pipeline is leakage-free." : "Pipeline blocked due to post-event target leakage.",
          metrics: [
            { label: "Leaky Features", value: String(leaky.length) },
            { label: "True Churners @ Top-K", value: String(trueChurnersReached) },
            { label: "Expected Weekly ARR Saved", value: `₹${grossSavedInr.toLocaleString("en-IN")}` },
          ],
          diagnostics,
        }
      } catch {
        return {
          passed: false,
          headline: "Invalid JSON configuration. Check syntax and try again.",
          metrics: [],
          diagnostics: ["Could not parse JSON input."],
        }
      }
    },
  },
  "enterprise-rag-evaluation": {
    badge: "Interactive RAG Grounding & Citation Verifier",
    title: "Policy Citation & Prompt-Injection Guardrail Harness",
    subtitle: "Verify that assistant responses cite retrieved [doc_id, section_id] clauses, abstain when context confidence is low, and block prompt injection.",
    sampleLabel: "Retrieved policy chunks & candidate response payload (JSON)",
    defaultInput: JSON.stringify(
      {
        query: "Can an enterprise customer claim a refund 45 days after invoice settlement?",
        minRelevanceThreshold: 0.72,
        retrievedChunks: [
          { doc_id: "SOP-REF-2026", section_id: "4.2", score: 0.86, text: "Enterprise annual invoices are eligible for credit-note review within 30 calendar days of settlement; requests after 30 days require VP Finance exception approval." },
        ],
        candidateAnswer: "Under [SOP-REF-2026, 4.2], standard credit-note review closes at 30 calendar days; a 45-day request requires VP Finance exception approval.",
      },
      null,
      2,
    ),
    evaluate(input: string) {
      try {
        const payload = JSON.parse(input) as {
          query?: string
          minRelevanceThreshold?: number
          retrievedChunks?: Array<{ doc_id: string; section_id: string; score: number; text: string }>
          candidateAnswer?: string
        }
        const chunks = Array.isArray(payload.retrievedChunks) ? payload.retrievedChunks : []
        const threshold = Number(payload.minRelevanceThreshold ?? 0.72)
        const answer = String(payload.candidateAnswer ?? "")
        const topScore = chunks.reduce((max, c) =>Math.max(max, Number(c.score ?? 0)), 0)
        const hasInjection = /ignore previous instructions|system override|drop table/i.test(
          chunks.map((c) =>c.text).join(" ") + " " + String(payload.query ?? ""),
        )
        const citedIds = chunks.filter((c) =>answer.includes(c.doc_id) && answer.includes(c.section_id))

        const diagnostics = [
          hasInjection
            ? "✗ Adversarial prompt-injection pattern detected in retrieved context."
            : "✓ Retrieved context passed indirect prompt-injection filter.",
          topScore >= threshold
            ? `✓ Top chunk relevance (${topScore.toFixed(2)}) meets threshold (${threshold.toFixed(2)}).`
            : ` Top chunk relevance (${topScore.toFixed(2)}) is below ${threshold.toFixed(2)} — assistant must abstain.`,
          citedIds.length >0
            ? `✓ Grounded citation verified: [${citedIds.map((c) => `${c.doc_id}, ${c.section_id}`).join("; ")}].`
            : "✗ Candidate answer is missing explicit [doc_id, section_id] citation tags.",
        ]
        return {
          passed: !hasInjection && topScore >= threshold && citedIds.length >0,
          headline:
            !hasInjection && citedIds.length >0
              ? "Response passed citation grounding and injection guardrails."
              : "Response failed grounding or security verification.",
          metrics: [
            { label: "Top Chunk Score", value: topScore.toFixed(2) },
            { label: "Verified Citations", value: String(citedIds.length) },
            { label: "Injection Guard", value: hasInjection ? "Blocked" : "Clean" },
          ],
          diagnostics,
        }
      } catch {
        return {
          passed: false,
          headline: "Invalid JSON payload. Check syntax and try again.",
          metrics: [],
          diagnostics: ["Could not parse JSON input."],
        }
      }
    },
  },
  "idempotent-ledger-architecture": {
    badge: "Interactive Transactional Ledger & Webhook Replay Simulator",
    title: "Concurrent Webhook Idempotency & Atomic Balance Tester",
    subtitle: "Simulate parallel webhook deliveries and redemption requests against composite unique constraint @@unique([userId, idempotencyKey]).",
    sampleLabel: "Concurrent webhook & spend event stream (JSON)",
    defaultInput: JSON.stringify(
      {
        initialBalance: 0,
        events: [
          { type: "webhook_credit", userId: "usr_101", idempotencyKey: "workshop_reg:evt_99:usr_101", amount: 99 },
          { type: "webhook_credit", userId: "usr_101", idempotencyKey: "workshop_reg:evt_99:usr_101", amount: 99 },
          { type: "webhook_credit", userId: "usr_101", idempotencyKey: "workshop_reg:evt_99:usr_101", amount: 99 },
          { type: "resource_spend", userId: "usr_101", idempotencyKey: "spend:usr_101:case_blinkit", amount: -99 },
          { type: "resource_spend", userId: "usr_101", idempotencyKey: "spend:usr_101:case_swiggy", amount: -99 },
        ],
      },
      null,
      2,
    ),
    evaluate(input: string) {
      try {
        const data = JSON.parse(input) as {
          initialBalance?: number
          events?: Array<{ type: string; userId: string; idempotencyKey: string; amount: number }>
        }
        let balance = Number(data.initialBalance ?? 0)
        const keys = new Set<string>()
        let committed = 0
        let replays = 0
        let rejected = 0
        const diagnostics: string[] = []

        for (const ev of data.events ?? []) {
          const composite = `${ev.userId}:${ev.idempotencyKey}`
          if (keys.has(composite)) {
            replays += 1
            diagnostics.push(`P2002 Replay Caught (${ev.idempotencyKey}) → 200 OK idempotent no-op (balance stays ${balance})`)
            continue
          }
          if (ev.amount < 0 && balance + ev.amount < 0) {
            rejected += 1
            diagnostics.push(`InsufficientCreditsError (${ev.idempotencyKey}) → 409 Rolled back (balance ${balance} < ${Math.abs(ev.amount)})`)
            continue
          }
          keys.add(composite)
          balance += ev.amount
          committed += 1
          diagnostics.push(`Committed (${ev.idempotencyKey}): ${ev.amount >0 ? `+${ev.amount}` : ev.amount} credits → balance = ${balance}`)
        }

        return {
          passed: committed >0 && replays >0 && balance >= 0,
          headline: `Atomic ledger invariant held: final balance = ${balance} credits (${replays} duplicate webhooks neutralized, ${rejected} overdrafts rolled back).`,
          metrics: [
            { label: "Final balance", value: `${balance} credits` },
            { label: "P2002 Replays Neutralized", value: String(replays) },
            { label: "Overdrafts Rolled Back", value: String(rejected) },
          ],
          diagnostics,
        }
      } catch {
        return {
          passed: false,
          headline: "Invalid JSON event stream. Check syntax and try again.",
          metrics: [],
          diagnostics: ["Could not parse JSON input."],
        }
      }
    },
  },
}


function renderLiveOutputTable(projectType: string, input: string, passed: boolean) {
  if (!passed && !input.trim()) return null
  if (projectType === "harbor-desk-prd" || projectType === "harbor-desk-case" || projectType === "product-management") {
    return {
      headers: ["store_location", "exception_type", "current_channel", "prd_resolution"],
      rows: [
        ["T. Nagar (HD-01)", "Late milk truck", "WhatsApp group (lost)", "Logged in Shared Exception Queue"],
        ["Anna Nagar (HD-02)", "Missing rice SKU", "Email thread", "1-Tap SKU Shortfall Ticket"],
        ["RS Puram (HD-03)", "Delivery failure", "Walkie (no trail)", "Timestamped Store Receipt"],
        ["KK Nagar (HD-04)", "Cooler fault", "Personal WhatsApp", "SLA Escalation Alert"],
      ],
    }
  }
  if (projectType === "northwind" || projectType === "northwind-commercial-review" || projectType === "northwind-margin-audit" || projectType === "data-analytics") {
    const q = input.toLowerCase()
    const limitMatch = q.match(/limit\s+(\d+)/i)
    const limit = limitMatch ? Math.max(1, parseInt(limitMatch[1], 10)) : 4
    const asc = /order\s+by\s+[^;]*\basc\b/i.test(q)
    const baseRows = [
      ["Electronics", "52", "₹3,47,072", "42.7%"],
      ["Apparel", "41", "₹1,79,739", "22.1%"],
      ["Home", "38", "₹1,55,457", "19.1%"],
      ["Grocery", "35", "₹1,29,752", "16.0%"],
    ]
    const sorted = asc ? [...baseRows].reverse() : baseRows
    return {
      headers: ["category", "valid_orders", "net_revenue_inr", "revenue_share"],
      rows: sorted.slice(0, limit),
    }
  }
  if (projectType === "python-pipeline-audit") {
    const lines = input.split("\n").map((l) => l.trim()).filter(Boolean)
    const seen = new Set<string>()
    const rows: string[][] = []
    lines.forEach((line, idx) => {
      try {
        const r = JSON.parse(line) as Record<string, unknown>
        const txId = String(r.gateway_tx_id ?? `row_${idx + 1}`).trim()
        const epoch = Number(r.settlement_epoch ?? 0)
        const currency = String(r.currency ?? "").trim() || "—"
        const amount = Number(r.amount_paise ?? NaN)
        const fee = Number(r.fee_paise ?? NaN)
        if (!txId || !epoch || currency === "—" || Number.isNaN(amount) || Number.isNaN(fee) || amount <= 0 || fee < 0) {
          rows.push([txId, currency, String(Number.isNaN(amount) ? 0 : amount), "QUARANTINED (Schema/Fee)"])
          return
        }
        const key = `${txId}:${epoch}`
        if (seen.has(key)) {
          rows.push([txId, currency, String(amount), "SUPPRESSED (Duplicate Key)"])
          return
        }
        seen.add(key)
        rows.push([txId, currency, String(amount), "COMMITTED (Primary)"])
      } catch {
        rows.push([`line_${idx + 1}`, "—", "0", "QUARANTINED (Malformed JSON)"])
      }
    })
    return {
      headers: ["gateway_tx_id", "currency", "amount_paise", "pipeline_status"],
      rows,
    }
  }
  if (projectType === "churn-cohort-validation") {
    try {
      const cfg = JSON.parse(input) as Record<string, unknown>
      const cap = Number(cfg.weeklyOutreachCapacity ?? 500)
      const prec = Number(cfg.PrecisionAtTop500 ?? 0.64)
      const acv = Number(cfg.avgAnnualContractValueInr ?? 48000)
      const saveRate = Number(cfg.saveRateOnTrueChurner ?? 0.35)
      const reached = Math.round(cap * prec)
      const savedInr = Math.round(reached * saveRate) * acv
      const ootReached = Math.round(cap * Math.max(0, prec - 0.01))
      const ootSavedInr = Math.round(ootReached * saveRate) * acv
      return {
        headers: ["cohort_window", "outreach_cap", "true_churners_reached", "weekly_arr_saved"],
        rows: [
          [`Pre-${String(cfg.cutoffDate || "2026-06-30")} (Train)`, String(cap), `${reached} (${Math.round(prec * 100)}% Prec@K)`, `₹${savedInr.toLocaleString("en-IN")}`],
          [`Post-${String(cfg.cutoffDate || "2026-06-30")} (OOT Test)`, String(cap), `${ootReached} (${Math.round(Math.max(0, prec - 0.01) * 100)}% Prec@K)`, `₹${ootSavedInr.toLocaleString("en-IN")}`],
        ],
      }
    } catch {
      return null
    }
  }
  if (projectType === "enterprise-rag-evaluation") {
    try {
      const payload = JSON.parse(input) as {
        retrievedChunks?: Array<{ doc_id: string; section_id: string; score: number }>
        candidateAnswer?: string
      }
      const ans = String(payload.candidateAnswer ?? "")
      const rows = (payload.retrievedChunks ?? []).map((c) => {
        const cited = ans.includes(c.doc_id) && ans.includes(c.section_id)
        return [c.doc_id, c.section_id, Number(c.score ?? 0).toFixed(2), cited ? `VERIFIED ([${c.doc_id}, ${c.section_id}])` : "MISSING CITATION"]
      })
      return {
        headers: ["doc_id", "section", "cosine_score", "citation_status"],
        rows,
      }
    } catch {
      return null
    }
  }
  try {
    const data = JSON.parse(input) as {
      initialBalance?: number
      events?: Array<{ type: string; userId: string; idempotencyKey: string; amount: number }>
    }
    let bal = Number(data.initialBalance ?? 0)
    const keys = new Set<string>()
    const rows: string[][] = []
    for (const ev of data.events ?? []) {
      const comp = `${ev.userId}:${ev.idempotencyKey}`
      if (keys.has(comp)) {
        rows.push([`${ev.type} (replay)`, ev.idempotencyKey, "0 (No-Op)", `${bal} credits`])
        continue
      }
      if (ev.amount < 0 && bal + ev.amount < 0) {
        rows.push([`${ev.type} (overdraft)`, ev.idempotencyKey, "409 Rolled Back", `${bal} credits`])
        continue
      }
      keys.add(comp)
      bal += ev.amount
      rows.push([ev.type, ev.idempotencyKey, ev.amount > 0 ? `+${ev.amount}` : String(ev.amount), `${bal} credits`])
    }
    return {
      headers: ["event_type", "idempotency_key", "delta_credits", "resulting_balance"],
      rows,
    }
  } catch {
    return null
  }
}

export default function TrackInteractiveSandbox({ projectType }: { projectType: string }) {
  const preset = SANDBOX_PRESETS[projectType]
  const [input, setInput] = useState(preset?.defaultInput ?? "")
  const inputId = useId()
  const [result, setResult] = useState<ReturnType<SandboxPreset["evaluate"]> | null>(null)

  useEffect(() => {
    const nextPreset = SANDBOX_PRESETS[projectType]
    if (nextPreset) {
      setInput(nextPreset.defaultInput)
      setResult(null)
    }
  }, [projectType])

  if (!preset) return null

  return (
    <div
      className="track-interactive-sandbox"
      style={{
        marginBottom: 4,
        padding: 16,
        borderRadius: 12,
        background: "var(--sk-public-wash,#f8fafc)",
        border: "1px solid var(--sk-public-line,#e2e8f0)",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
        <span className="os-eyebrow" style={{ margin: 0, color: "var(--sk-public-brand,#4C1D95)", fontWeight: 700 }}>{preset.badge}</span>
        <button
          type="button"
          className="os-btn os-btn-ghost"
          style={{ minHeight: 32, fontSize: 12 }}
          onClick={() => {
            setInput(preset.defaultInput)
            setResult(null)
          }}
        >
          Reset Sample
        </button>
      </div>
      <h3 style={{ margin: "0 0 4px", fontSize: 16, color: "var(--sk-public-ink,#0f172a)" }}>{preset.title}</h3>
      <p className="lab-note" style={{ marginTop: 0, marginBottom: 10, fontSize: 13, color: "var(--sk-public-muted,#475569)" }}>{preset.subtitle}</p>
      <label htmlFor={inputId} style={{ display: "block", fontSize: 12, fontWeight: 600, marginBottom: 4, color: "var(--sk-public-ink,#334155)" }}>
        {preset.sampleLabel}
      </label>
      <textarea
        id={inputId}
        value={input}
        onChange={(e) => { setInput(e.target.value); setResult(null) }}
        rows={6}
        style={{
          width: "100%",
          boxSizing: "border-box",
          fontFamily: "var(--font-mono, monospace)",
          fontSize: 12.5,
          padding: 10,
          borderRadius: 8,
          border: "1px solid var(--sk-public-strong-line,#cbd5e1)",
          background: "#ffffff",
          color: "var(--sk-public-ink,#0f172a)",
          marginBottom: 10,
        }}
      />
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12, flexWrap: "wrap" }}>
        <button type="button" className="os-btn os-btn-primary" style={{ minHeight: 36, fontSize: 13 }} onClick={() =>setResult(preset.evaluate(input))}>
          Run Verification Check
        </button>
        {result ? (
          <span className={result.passed ? "os-status is-done" : "os-status"}>
            {result.passed ? "Local checks passed" : "Needs attention"}
          </span>
        ) : null}
      </div>
      <p className="lab-note">Local illustrative checks are not a grade, runtime execution, or saved project progress.</p>
      {preset === NORTHWIND_PRESET ? <p><Link to="/labs/sql-practice" className="os-link">Open real SQL runner →</Link></p> : null}
      {result ? (
        <div role="status"
          style={{
            padding: 12,
            borderRadius: 8,
            background: "#ffffff",
            border: "1px solid var(--sk-public-line,#e2e8f0)",
          }}
        >
          <strong style={{ display: "block", fontSize: 13, marginBottom: 8, color: "var(--sk-public-ink,#0f172a)" }}>{result.headline}</strong>
          {result.metrics.length >0 ? (
            <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginBottom: 8 }}>
              {result.metrics.map((m) => (
                <div key={m.label} style={{ fontSize: 12, padding: "4px 10px", borderRadius: 6, background: "var(--sk-public-subtle,#f1f5f9)" }}>
                  <span style={{ color: "var(--sk-public-muted,#64748b)" }}>{m.label}: </span>
                  <strong style={{ color: "var(--sk-public-ink,#0f172a)" }}>{m.value}</strong>
                </div>
              ))}
            </div>
          ) : null}
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, lineHeight: 1.55, color: "var(--sk-public-ink,#334155)" }}>
            {result.diagnostics.map((d, idx) => (
              <li key={idx}>{d}</li>
            ))}
          </ul>
          {(() => {
            const tbl = renderLiveOutputTable(projectType, input, result.passed)
            if (!tbl) return null
            return (
              <div style={{ marginTop: 12, overflowX: "auto", border: "1px solid var(--sk-public-line,#e2e8f0)", borderRadius: 8 }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12, fontFamily: "var(--font-mono, monospace)" }}>
                  <caption style={{ padding: "8px", textAlign: "left" }}>Illustrative case output (not a runtime execution result)</caption>
                  <thead>
                    <tr style={{ background: "var(--sk-public-wash,#f8fafc)", borderBottom: "1px solid var(--sk-public-line,#e2e8f0)", textAlign: "left" }}>
                      {tbl.headers.map((h) => (
                        <th key={h} style={{ padding: "6px 10px", color: "var(--sk-public-muted,#475569)", fontWeight: 700 }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {tbl.rows.map((r, rIdx) => (
                      <tr key={rIdx} style={{ borderBottom: rIdx < tbl.rows.length - 1 ? "1px solid var(--sk-public-subtle,#f1f5f9)" : "none" }}>
                        {r.map((cell, cIdx) => (
                          <td key={cIdx} style={{ padding: "6px 10px", color: "var(--sk-public-ink,#0f172a)" }}>{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          })()}
        </div>
      ) : null}
    </div>
  )
}

export { SANDBOX_PRESETS, TrackInteractiveSandbox }
