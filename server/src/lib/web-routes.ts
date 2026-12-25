import { readFileSync } from "node:fs"
import { matchPath } from "react-router-dom"

let paths: string[] | undefined
export function isWebRoute(path: string) {
  paths ??= JSON.parse(readFileSync(new URL("../web-routes.json", import.meta.url), "utf8")) as string[]
  return paths.some(pattern => matchPath(pattern, path))
}
