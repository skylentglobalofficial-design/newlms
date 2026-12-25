// Generate the production HTML route manifest from the actual React Router tree.
// Exclude the client NotFoundPage wildcard. Express handles the refund aliases.
import { readFileSync, writeFileSync } from "node:fs"
import ts from "typescript"

const app = ts.createSourceFile("App.tsx", readFileSync("src/App.tsx", "utf8"), ts.ScriptTarget.Latest, true)
const paths = []
function visit(node, parent = "") {
  const tag = ts.isJsxElement(node) ? node.openingElement : ts.isJsxSelfClosingElement(node) ? node : null
  if (tag?.tagName.getText() === "Route") {
    const path = tag.attributes.properties.find(attr => ts.isJsxAttribute(attr) && attr.name.getText() === "path")?.initializer
    if (path && ts.isStringLiteral(path) && path.text !== "*") {
      parent = path.text.startsWith("/") ? path.text : parent + "/" + path.text
      paths.push(parent)
    }
  }
  ts.forEachChild(node, child => visit(child, parent))
}
visit(app)
if (!paths.includes("/") || !paths.includes("/career-os/projects/:id")) throw Error("Incomplete SPA routes")
writeFileSync("server/dist/web-routes.json", JSON.stringify(paths))
