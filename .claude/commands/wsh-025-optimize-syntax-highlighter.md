# WSH-025: Optimize react-syntax-highlighter (Light Build)

Category: Bundle
Estimated Impact: +10-20 pts
VRT Risk: Low
Affects: TBT

## Problem

`client/src/components/crok/CodeBlock.tsx` の2行目:
```typescript
import SyntaxHighlighter from "react-syntax-highlighter";
```

全HLJS言語定義 (1.3MB chunk) がバンドルされる。Crokチャットでしか使用されない。

## Changes

### File: `client/src/components/crok/CodeBlock.tsx`

Light buildを使用し、必要な言語のみ登録:
```typescript
import { Light as SyntaxHighlighter } from "react-syntax-highlighter";
import js from "react-syntax-highlighter/dist/esm/languages/hljs/javascript";
import python from "react-syntax-highlighter/dist/esm/languages/hljs/python";
import { atomOneLight } from "react-syntax-highlighter/dist/esm/styles/hljs";

SyntaxHighlighter.registerLanguage("javascript", js);
SyntaxHighlighter.registerLanguage("python", python);
// 必要に応じて追加
```

## Rollback
```bash
git checkout -- application/client/src/components/crok/CodeBlock.tsx
```
