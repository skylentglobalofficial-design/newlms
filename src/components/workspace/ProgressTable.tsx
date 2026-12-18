import { type ReactNode } from "react"
import "./ProgressTable.css"

export function ProgressTable({ title, headings, rows, empty }: {
  title: string
  headings: string[]
  rows: ReactNode[][]
  empty: string
}) {
  if (!rows.length) return <p role="status">{empty}</p>
  return (
    <table className="folio-table progress-table" aria-label={title}>
      <thead>
        <tr>{headings.map(heading => <th key={heading} scope="col">{heading}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map(([name, ...cells], i) => (
          <tr key={i}>
            <th scope="row">{name}</th>
            {cells.map((cell, index) => (
              <td key={headings[index + 1]} data-label={headings[index + 1]}><span>{cell}</span></td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
