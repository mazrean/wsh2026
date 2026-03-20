# WSH-008: Remove Web LLM

Category: Bundle
Estimated Impact: +20-50 pts
VRT Risk: Low
Affects: TBT, SI, FCP
Related Skill: wsh-dependency-cleanup

## Background Knowledge

Before starting, read the related skill for implementation details and pitfalls:
- Read `.claude/skills/wsh-dependency-cleanup/SKILL.md`

## Problem

`@mlc-ai/web-llm` downloads and runs an LLM model in the browser for text translation. It's massive and only used in `TranslatableText.tsx`. The translation can be faked, stubbed, or moved server-side.

## Changes

### Step 1: Analyze usage
- Read `application/client/src/utils/create_translator.ts`
- Read `application/client/src/components/post/TranslatableText.tsx`
- Understand: where is translation triggered and how is the result used?

### Step 2: Replace with simple passthrough or server-side
- Option A: Return original text without translation (simplest — check if translation is scored)
- Option B: Move translation to a server endpoint
- Option C: Use a lightweight translation approach

### Step 3: Remove dependency
```bash
cd application/client && pnpm remove @mlc-ai/web-llm
```

### Step 4: Clean up
- Simplify or remove `application/client/src/utils/create_translator.ts`
- Update `TranslatableText.tsx` to use the replacement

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
1. TranslatableText renders text — if translation is removed, original text appears
2. Check if any VRT expects translated text (unlikely)
3. If unable to fix: `git checkout -- .`

## Commit & PR

### 1. Commit
```bash
git add -A
git commit -m "perf: remove @mlc-ai/web-llm, stub translation

WSH-008: Remove Web LLM
Score delta: {score change}
VRT: PASS"
```

### 2. Push and Create PR
```bash
git push -u origin HEAD
gh pr create --title "perf: remove Web LLM dependency" --body "$(cat <<'EOF'
## WSH-008: Remove Web LLM

**Category**: Bundle
**Estimated Impact**: +20-50 pts
**Affects**: TBT, SI, FCP

## Changes
- Removed @mlc-ai/web-llm dependency
- Stubbed or simplified translation functionality
- Removed create_translator.ts utility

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
