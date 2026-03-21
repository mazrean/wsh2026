const postcssImport = require("postcss-import");
const tailwindcss = require("@tailwindcss/postcss");
const postcssPresetEnv = require("postcss-preset-env");

// KaTeX font variants actually used in crok-response.md
// Key: "family|weight|style"
const KATEX_KEEP_VARIANTS = new Set([
  "KaTeX_AMS|400|normal",
  "KaTeX_Main|400|normal",
  "KaTeX_Main|700|normal",
  "KaTeX_Math|400|italic",
  "KaTeX_Size1|400|normal",
  "KaTeX_Size2|400|normal",
]);

/**
 * PostCSS plugin to strip unused KaTeX @font-face declarations
 * and keep only woff2 format for kept declarations.
 */
const stripUnusedKatexFonts = () => ({
  postcssPlugin: "strip-unused-katex-fonts",
  AtRule: {
    "font-face"(atRule) {
      let family = "";
      atRule.walkDecls("font-family", (decl) => {
        family = decl.value.replace(/['"]/g, "");
      });
      if (!family.startsWith("KaTeX_")) return;

      let weight = "400";
      let style = "normal";
      atRule.walkDecls("font-weight", (decl) => { weight = decl.value; });
      atRule.walkDecls("font-style", (decl) => { style = decl.value; });

      const key = `${family}|${weight}|${style}`;
      if (!KATEX_KEEP_VARIANTS.has(key)) {
        atRule.remove();
        return;
      }

      // Keep only woff2 in src
      atRule.walkDecls("src", (decl) => {
        const woff2Match = decl.value.match(/url\([^)]+\.woff2\)\s*format\(["']woff2["']\)/);
        if (woff2Match) {
          decl.value = woff2Match[0];
        }
      });
    },
  },
});
stripUnusedKatexFonts.postcss = true;

module.exports = {
  plugins: [
    postcssImport(),
    tailwindcss(),
    postcssPresetEnv({
      stage: 3,
    }),
    stripUnusedKatexFonts(),
  ],
};
