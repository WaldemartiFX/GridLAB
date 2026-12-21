import { build } from "vite";
import { writeFileSync, readFileSync } from "node:fs";
const { output } = await build({
  logLevel: "warn",
  plugins: [
    {
      name: "offline",
      enforce: "pre",
      transform(s, id) {
        if (id.endsWith("Swing.tsx"))
          return (
            'import OfflineWorker from "../workers/stability.ts?worker&inline";\n' +
            s.replace(/new Worker\([\s\S]*?\n    \);/, "new OfflineWorker();")
          );
      },
    },
  ],
  build: {
    write: false,
    assetsInlineLimit: 10000000,
    cssCodeSplit: false,
    modulePreload: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
console.log(output.map((o) => o.fileName));
const code = output
  .find((o) => o.type === "chunk")
  .code.replace(/<\/script/gi, "<\\/script");
const css = output.find((o) => o.fileName.endsWith(".css")).source;
writeFileSync(
  "GRIDLAB-Offline.html",
  readFileSync("index.html", "utf8")
    .replace(/\s*<link rel="(?:apple-touch-icon|manifest)"[^>]*>/g, "")
    .replace(
      "./bolt.svg",
      "data:image/svg+xml;base64," +
        readFileSync("public/bolt.svg").toString("base64"),
    )
    .replace(
      /<script.*<\/script>/,
      () =>
        "<style>" +
        css +
        '</style><script type="module">if(!location.hash)location.hash="book/16";\n' +
        code +
        "</script>",
    ),
);
