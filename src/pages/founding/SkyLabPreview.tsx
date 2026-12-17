import "./SkyLabPreview.css"

// A static, selectable example. The link below opens the interactive workspace.
const query = [
  <><b>SELECT</b> city,</>,
  <>  <i>COUNT</i>(*) <b>AS</b> orders</>,
  <><b>FROM</b> northwind_sales</>,
  <><b>WHERE</b> returned = <mark>'no'</mark></>,
  <><b>GROUP BY</b> city</>,
  <><b>ORDER BY</b> orders <b>DESC</b>, city</>,
  <><b>LIMIT</b> <mark>3</mark>;</>,
]

export function SkyLabPreview() {
  return (
    <figure className="lab-preview" aria-label="SkyLab example of SQL analysis and a senior engineer review">
      <figcaption>
        <img alt="" src="/skylent-purple-mark.svg" width="28" height="28" />
        <strong>SkyLab <span><span className="lab-separator">· </span>Retail sales</span></strong>
        <span className="lab-sample">Sample project review</span>
      </figcaption>
      <div className="lab-panes">
        <div>
          <div className="lab-tab">
            <svg aria-hidden="true" viewBox="0 0 20 20">
              <path d="m6 5-5 5 5 5m8-10 5 5-5 5M12 2 8 18" />
            </svg>
            orders.sql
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
          <table aria-label="Sample order counts by city excluding returns">
            <thead><tr><th scope="col">city</th><th scope="col">orders</th></tr></thead>
            <tbody>
              <tr><td>Ahmedabad</td><td>19</td></tr>
              <tr><td>Chennai</td><td>19</td></tr>
              <tr><td>Mumbai</td><td>19</td></tr>
            </tbody>
          </table>
        </div>
      </div>
      <div className="lab-ai">
        <svg aria-hidden="true" viewBox="0 0 20 20">
          <path d="M8 4Q8 11 1 12Q8 13 8 19Q9 13 15 12Q9 11 8 4ZM16 1v6m-3-3h6" />
        </svg>
        <strong>SkyAI</strong> Check how returns affect the totals.
      </div>
      <div className="lab-review">
        <svg aria-hidden="true" viewBox="0 0 20 20">
          <path d="m5 10 3 3 7-7" />
        </svg>
        <div>
          <div className="lab-review-label">Senior Engineer PR Review</div>
          Add a test for a returned order.
        </div>
      </div>
    </figure>
  )
}
