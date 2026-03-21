import { build } from "esbuild";
import path from "path";
import { fileURLToPath } from "url";
import { builtinModules } from "module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const nodeExternals = builtinModules.flatMap((m) => [m, `node:${m}`]);

await build({
  entryPoints: [path.resolve(__dirname, "src/entry-ssr.tsx")],
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node24",
  outfile: path.resolve(__dirname, "../dist/ssr/entry-ssr.mjs"),
  jsx: "automatic",
  conditions: ["module"],
  external: nodeExternals,
  alias: {
    "@web-speed-hackathon-2026/client": path.resolve(__dirname),
    "react": path.resolve(__dirname, "src/preact-compat-shim.js"),
    "react-dom": "preact/compat",
    "react-dom/client": "preact/compat/client",
    "react-dom/test-utils": "preact/test-utils",
    "react/jsx-runtime": "preact/jsx-runtime",
    "react/jsx-dev-runtime": "preact/jsx-runtime",
  },
  jsxImportSource: "preact",
  loader: {
    ".css": "empty",
  },
  logLevel: "info",
  banner: {
    js: [
      `import { createRequire } from 'module'; const require = createRequire(import.meta.url);`,
      `if (typeof globalThis.window === 'undefined') { globalThis.window = { location: new URL('http://localhost'), addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false, navigator: { userAgent: '' }, document: { createElement: () => ({}), createTextNode: () => ({}), querySelector: () => null } }; }`,
      `if (typeof globalThis.document === 'undefined') { globalThis.document = globalThis.window.document; }`,
      `if (typeof globalThis.navigator === 'undefined') { globalThis.navigator = globalThis.window.navigator; }`,
    ].join("\n"),
  },
});
