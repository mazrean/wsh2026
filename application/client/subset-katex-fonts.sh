#!/usr/bin/env bash
set -euo pipefail

# Subset KaTeX fonts to only include characters actually used in crok-response.md
# Run BEFORE webpack so PostCSS can inline them as data URIs

KATEX_FONTS="node_modules/katex/dist/fonts"
OUT_DIR="src/fonts/katex-subset"

mkdir -p "$OUT_DIR"

# Characters used per font (determined by rendering crok-response.md with KaTeX)
MAIN_REGULAR="U+0028-002B,U+002C-002F,U+0030-0039,U+003D,U+004B,U+004C,U+004E,U+0054,U+005B,U+005D,U+0061,U+0064-0066,U+0068,U+006B,U+006D,U+006F,U+0073,U+0074,U+0078,U+007C,U+2113,U+2192,U+2202,U+2207,U+2208,U+2211,U+2212,U+2225,U+222B,U+223C,U+2248,U+2265,U+226A,U+22C5"
MAIN_BOLD="U+0054"
MATH_ITALIC="U+0044,U+004E,U+0054,U+0061-0066,U+0069,U+006A,U+006B,U+006E,U+0073,U+0074,U+0076,U+0078,U+007A,U+03B1-03B3,U+03B8,U+03C0"
AMS_REGULAR="U+0045,U+0052"
SIZE1_REGULAR="U+2211"
SIZE2_REGULAR="U+222B,U+2211"

subset_font() {
  local name="$1"
  local unicodes="$2"
  local src="$KATEX_FONTS/${name}.woff2"
  local dst="$OUT_DIR/${name}.woff2"

  if [ ! -f "$src" ]; then
    echo "Skip (not found): $src" >&2
    return
  fi

  pyftsubset "$src" \
    --output-file="$dst" \
    --unicodes="$unicodes" \
    --flavor=woff2 \
    --no-hinting \
    --desubroutinize \
    2>/dev/null

  local orig_size=$(stat -c%s "$src" 2>/dev/null || stat -f%z "$src")
  local new_size=$(stat -c%s "$dst" 2>/dev/null || stat -f%z "$dst")
  echo "Subset: ${name}.woff2 ${orig_size} -> ${new_size} bytes" >&2
}

subset_font "KaTeX_Main-Regular" "$MAIN_REGULAR"
subset_font "KaTeX_Main-Bold" "$MAIN_BOLD"
subset_font "KaTeX_Math-Italic" "$MATH_ITALIC"
subset_font "KaTeX_AMS-Regular" "$AMS_REGULAR"
subset_font "KaTeX_Size1-Regular" "$SIZE1_REGULAR"
subset_font "KaTeX_Size2-Regular" "$SIZE2_REGULAR"

echo "KaTeX font subsetting complete." >&2
