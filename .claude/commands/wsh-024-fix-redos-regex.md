# WSH-024: Fix ReDoS Regex Patterns

Category: Runtime
Estimated Impact: +10-30 pts
VRT Risk: Low
Affects: TBT, INP

## Problem

### search/services.ts (13-14行目):
```typescript
const sincePattern = /since:((\d|\d\d|\d\d\d\d-\d\d-\d\d)+)+$/;
const untilPattern = /until:((\d|\d\d|\d\d\d\d-\d\d-\d\d)+)+$/;
```
ネストした `+` 量指定子 → catastrophic backtracking

### search/services.ts (41行目):
```typescript
const slowDateLike = /^(\d+)+-(\d+)+-(\d+)+$/;
```
`(\d+)+` のネスト → catastrophic backtracking

### auth/validation.ts (16行目):
```typescript
if (/^(?:[^\P{Letter}&&\P{Number}]*){16,}$/v.test(normalizedPassword))
```
Unicode集合演算 + 量指定子ネスト

これらはredux-formのvalidateで**キー入力のたびに**実行される。

## Changes

### File: `client/src/search/services.ts`
- Line 13: `/since:((\d|\d\d|\d\d\d\d-\d\d-\d\d)+)+$/` → `/since:(\d{4}-\d{2}-\d{2})$/`
- Line 14: `/until:((\d|\d\d|\d\d\d\d-\d\d-\d\d)+)+$/` → `/until:(\d{4}-\d{2}-\d{2})$/`
- Line 41: `/^(\d+)+-(\d+)+-(\d+)+$/` → `/^\d{4}-\d{2}-\d{2}$/`

### File: `client/src/auth/validation.ts`
- Line 16: Unicode regex をシンプルな文字クラスチェックに置き換え

## Rollback
```bash
git checkout -- application/client/src/search/services.ts application/client/src/auth/validation.ts
```
