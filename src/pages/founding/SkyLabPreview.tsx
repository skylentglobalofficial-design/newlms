import "./SkyLabPreview.css"

// A static, selectable example. The walkthrough below opens the existing interactive tour.
const query = [
  <><b>SELECT</b> city,</>,
  <>  <i>COUNT</i>(*) <b>AS</b> leads</>,
  <><b>FROM</b> ai_scores</>,
  <><b>WHERE</b> score &gt;= <mark>0.9</mark></>,
  <><b>GROUP BY</b> city</>,
  <><b>ORDER BY</b> leads <b>DESC</b>;</>,
]

export function SkyLabPreview() {
  return (
    <figure className="lab-preview" aria-label="SkyLab example of SQL analysis and a senior engineer review">
      <figcaption>
        <img alt="" src="/skylent-purple-mark.svg" width="28" height="28" />
        <strong>SkyLab <span><span className="lab-separator">· </span>Production Workspace</span></strong>
        <span className="lab-live">Live Cohort</span>
      </figcaption>
      <div className="lab-panes">
        <div>
          <div className="lab-tab">
            <svg aria-hidden="true" viewBox="0 0 20 20">
              <path d="m6 5-5 5 5 5m8-10 5 5-5 5M12 2 8 18" />
            </svg>
            leads.sql
          </div>
          <pre><code>{query.map((line, index) => (
            <span className="lab-line" key={index}>{line}{index < query.length - 1 && "\n"}</span>
          ))}</code></pre>
        </div>
        <div>
          <div className="lab-tab">
            <svg aria-hidden="true" viewBox="0 0 20 20">
              <rect x="2" y="3" width="16" height="14" rx="2" />
              <path d="M2 8h16M2 12.5h16M10 8v9" />
            </svg>
            Output
          </div>
          <table aria-label="Leads by city with an AI score of at least 0.9">
            <thead><tr><th scope="col">city</th><th scope="col">leads</th></tr></thead>
            <tbody>
              <tr><td>Pune</td><td>128</td></tr>
              <tr><td>Delhi</td><td>96</td></tr>
              <tr><td>Mumbai</td><td>72</td></tr>
            </tbody>
          </table>
        </div>
      </div>
      <div className="lab-ai">
        <svg aria-hidden="true" viewBox="0 0 20 20">
          <path d="M8 4Q8 11 1 12Q8 13 8 19Q9 13 15 12Q9 11 8 4ZM16 1v6m-3-3h6" />
        </svg>
        <strong>SkyAI</strong> Index score to speed up filtering.
      </div>
      <div className="lab-review">
        <svg aria-hidden="true" viewBox="0 0 20 20">
          <path d="m5 10 3 3 7-7" />
        </svg>
        <div>
          <div className="lab-review-label">Senior Engineer PR Review</div>
          <strong>PR #14 Approved</strong><span className="lab-separator"> ·</span> <span>Query latency -64%</span> · <span>Ready for prod</span>
        </div>
      </div>
    </figure>
  )
}
