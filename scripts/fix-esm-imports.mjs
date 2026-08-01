import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, extname, join, relative, resolve } from "node:path";

const workspace = resolve(process.cwd());
const outputRoot = resolve(workspace, "dist");

if (relative(workspace, outputRoot) !== "dist" || !existsSync(outputRoot)) {
  throw new Error("Refusing to rewrite imports outside the dist directory");
}

const files = [];
const visit = (directory) => {
  for (const name of readdirSync(directory)) {
    const target = join(directory, name);
    if (statSync(target).isDirectory()) visit(target);
    else if (extname(target) === ".js") files.push(target);
  }
};
visit(outputRoot);

const resolveSpecifier = (sourceFile, specifier) => {
  if (!specifier.startsWith(".")) return specifier;

  // A dotted TypeScript basename (for example `health.route`) is not a
  // runtime extension. Only preserve specifiers that already use an
  // extension Node's ESM loader can execute directly.
  if (/\.(?:[cm]?js|json|node)$/i.test(specifier)) return specifier;

  const target = resolve(dirname(sourceFile), specifier);
  if (existsSync(`${target}.js`)) return `${specifier}.js`;
  if (existsSync(join(target, "index.js"))) return `${specifier}/index.js`;
  throw new Error(`Unable to resolve compiled ESM import '${specifier}' in ${sourceFile}`);
};

for (const file of files) {
  const source = readFileSync(file, "utf8");
  const rewritten = source.replace(/(from\s+|import\s*\(|import\s+)(["'])(\.{1,2}\/[^"']+)\2/g, (match, prefix, quote, specifier) => {
    const resolved = resolveSpecifier(file, specifier);
    return `${prefix}${quote}${resolved}${quote}`;
  });
  writeFileSync(file, rewritten, "utf8");
}
