const paths: Record<string,string> = {
  "workspace": "M3 4h18v16H3zM3 9h18M7 12l2 2-2 2m5 0h4",
  "dataset": "M3 4h18v16H3zM3 9h18M3 15h18M10 9v11",
  "weekend-workshop": "M4 5h16v16H4z M8 3v4m8-4v4M4 10h16m-12 5 2.5 2.5L16 13",
  "analytics-sql": "M3 3v18h18 M8 16v-4m5 4V6m5 10V9",
  "analytics-generative-ai": "M10 3q0 8 8 8-8 0-8 9 0-9-8-9 8 0 8-8ZM19 2v5m-2.5-2.5h5M18 17v5m-2.5-2.5h5",
  "full-stack-engineering": "m7 6-5 6 5 6m10-12 5 6-5 6M14 3l-4 18",
  "product-management-foundations": "M3 4h18v16H3zM9 4v16M3 9h18m-9 4h5m-5 3h3",
  "full-career-track": "M3 7h18v14H3zM8 7V3h8v4M3 12q9 4 18 0m-9 1v3",
  "campus": "M2 9l10-6 10 6-10 5zM6 12v6q6 4 12 0v-6m4-3v8",
  "ship": "m3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10M8 4l9 5",
  "credential": "M19 9a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-10 0 2 2 4-4m-7 8-1 7 5-3 5 3-1-7",
  "review": "M7 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm0 14a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM5 7v10m16 2a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm-2-2V9q0-4-4-4h-4m3-3-3 3 3 3",
}

export function ProgrammeIcon({name}:{name:string}) {
  return <svg className="programme-icon" viewBox="0 0 24 24" width="24" height="24" fill="none"
    stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={paths[name] ?? paths.ship}/>
  </svg>
}
