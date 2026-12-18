// Run from the project root with pnpm exec node script/frontend-map.cjs
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const endpoints = {};
const files = {};
function parse(file) {
  return ts.createSourceFile(
    file,
    fs.readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
  );
}
function walk(node, visit) {
  visit(node);
  ts.forEachChild(node, (child) => walk(child, visit));
}
walk(parse("lib/config/api-endpoints.ts"), (node) => {
  if (ts.isPropertyAssignment(node) && ts.isStringLiteral(node.initializer))
    endpoints[node.name.text] = node.initializer.text;
});
function scan(file) {
  if (files[file]) return;
  const source = parse(file);
  const imports = new Set(),
    api = new Set(),
    ui = new Set();
  walk(source, (node) => {
    const spec =
      ts.isImportDeclaration(node) || ts.isExportDeclaration(node)
        ? node.moduleSpecifier
        : ts.isCallExpression(node) &&
            node.expression.kind === ts.SyntaxKind.ImportKeyword
          ? node.arguments[0]
          : null;
    if (
      spec &&
      ts.isStringLiteral(spec) &&
      /^(?:@\/|\.\.?\/)/.test(spec.text)
    ) {
      const base = spec.text.startsWith("@/")
        ? spec.text.slice(2)
        : path.join(path.dirname(file), spec.text);
      const target = [".tsx", ".ts", "/index.tsx", "/index.ts"]
        .map((ext) => base + ext)
        .find((f) => fs.existsSync(f));
      if (target) imports.add(target);
    }
    if (
      ts.isPropertyAccessExpression(node) &&
      node.expression.text === "apiEndpoints" &&
      endpoints[node.name.text]
    )
      api.add(endpoints[node.name.text]);
    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      /^[A-Z]/.test(node.tagName.getText(source))
    )
      ui.add(node.tagName.getText(source));
  });
  files[file] = {
    imports: [...imports],
    api: [...api],
    ui: [...ui],
    client: source.statements[0]?.expression?.text === "use client",
  };
  imports.forEach(scan);
}
const pages = fs.globSync("app/**/page.tsx").sort();
pages.forEach(scan);
fs.mkdirSync("docs", { recursive: true });
fs.writeFileSync(
  "docs/frontend-map.html",
  fs
    .readFileSync("script/frontend-map.html", "utf8")
    .replace("/*GRAPH*/ null", () =>
      JSON.stringify({ pages, files }).replaceAll("<", "\\u003c"),
    ),
);
console.log(pages.length, "pages,", Object.keys(files).length, "files");
