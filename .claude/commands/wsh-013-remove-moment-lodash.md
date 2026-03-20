# WSH-013: Replace Moment.js and Lodash

Category: Bundle
Estimated Impact: +10-25 pts
VRT Risk: Low
Affects: TBT, SI
Related Skill: wsh-dependency-cleanup

## Background Knowledge

Before starting, read the related skill for implementation details and pitfalls:
- Read `.claude/skills/wsh-dependency-cleanup/SKILL.md`

## Problem

`moment` (67KB) and `lodash` (72KB) are large utility libraries that can be replaced with native JavaScript or tree-shakeable alternatives.

## Changes

### Step 1: Find all moment usages
- Search for `import moment` or `from "moment"` in client code
- Replace each usage:
  - `moment(date).format("YYYY/MM/DD")` → `new Intl.DateTimeFormat('ja-JP', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(date))`
  - `moment(date).fromNow()` → Custom relative time function or `Intl.RelativeTimeFormat`
  - Adapt exact format strings to match original output

### Step 2: Find all lodash usages
- Search for `import _ from "lodash"` or `import { xxx } from "lodash"` in client code
- Replace each function with native equivalent:
  - `_.debounce` → custom debounce or `lodash-es/debounce`
  - `_.throttle` → custom throttle
  - `_.groupBy` → `Object.groupBy()` (modern browsers)
  - `_.sortBy` → `Array.sort()`
  - etc.

### Step 3: Remove dependencies
```bash
cd application/client && pnpm remove moment lodash
```

## Build Verification

```bash
cd application && pnpm run build
```

## Score Check (Scoring Tool)

1. Start the server via portless:
   ```bash
   portless proxy start 2>/dev/null || true
   cd application && portless wsh pnpm run start &
   timeout 60 bash -c 'until curl -s http://wsh.localhost:1355 > /dev/null 2>&1; do sleep 1; done'
   ```

2. Run scoring tool:
   ```bash
   cd scoring-tool && pnpm start --applicationUrl http://wsh.localhost:1355
   ```

## VRT Verification

```bash
cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test
```

### If VRT Passes
Proceed to Commit & PR.

### If VRT Fails
1. Check date formatting — ensure output matches exactly
2. Verify lodash replacement functions produce identical results
3. If unable to fix: `git checkout -- .`

## Commit & PR

### 1. Commit
```bash
git add -A
git commit -m "perf: replace moment.js and lodash with native alternatives

WSH-013: Replace Moment.js and Lodash
Score delta: {score change}
VRT: PASS"
```

### 2. Push and Create PR
```bash
git push -u origin HEAD
gh pr create --title "perf: replace moment.js and lodash with native JS" --body "$(cat <<'EOF'
## WSH-013: Replace Moment.js and Lodash

**Category**: Bundle
**Estimated Impact**: +10-25 pts
**Affects**: TBT, SI

## Changes
- Replaced moment.js with Intl.DateTimeFormat/native Date
- Replaced lodash with native JavaScript equivalents
- Removed both dependencies

## Scoring Results
{paste scoring tool output}

## VRT
PASS — no visual regressions detected.

---
🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

## Rollback
```bash
git checkout -- .
```
