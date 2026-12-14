// Lets `node --test` import the demo's TypeScript, JSON and CSS modules without a bundler.
// A CSS module's class names resolve to their own names.
import { readFile } from "node:fs/promises";
import ts from "typescript";

export async function resolve(specifier, context, nextResolve) {
  if (specifier.endsWith(".module.css") || (specifier.startsWith(".") && specifier.endsWith(".json"))) {
    return { url: new URL(specifier, context.parentURL).href, shortCircuit: true };
  }
  if (/\.tsx?$/.test(specifier) && !specifier.includes("node_modules")) {
    return {
      url: new URL(specifier, context.parentURL).href,
      format: "module",
      shortCircuit: true,
    };
  }
  if (specifier.startsWith(".") && !specifier.split("/").at(-1).includes(".")) {
    for (const extension of [".tsx", ".ts"]) {
      const url = new URL(specifier + extension, context.parentURL);
      try {
        await readFile(url);
        return { url: url.href, format: "module", shortCircuit: true };
      } catch {}
    }
  }
  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (url.endsWith(".module.css")) {
    return {
      format: "module",
      source: "export default new Proxy({}, { get: (_, name) => String(name) });",
      shortCircuit: true,
    };
  }
  if (url.endsWith(".json")) {
    const source = await readFile(new URL(url), "utf8");
    return { format: "module", source: `export default ${source};`, shortCircuit: true };
  }
  if (/\.tsx?$/.test(new URL(url).pathname)) {
    const source = await readFile(new URL(url), "utf8");
    const output = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
      fileName: new URL(url).pathname,
    }).outputText;
    return { format: "module", source: output, shortCircuit: true };
  }
  return nextLoad(url, context);
}
