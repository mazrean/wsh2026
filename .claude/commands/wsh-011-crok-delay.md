# WSH-011: Remove Crok AI Artificial Delays

Category: Server
Estimated Impact: +20-50 pts
VRT Risk: Low
Affects: INP, TBT (user flow)
Related Skill: wsh-crok-optimization

## Background Knowledge

Before starting, read the related skill for implementation details and pitfalls:
- Read `.claude/skills/wsh-crok-optimization/SKILL.md`

## Problem

The Crok AI SSE endpoint has artificial delays: 3000ms TTFT (Time to First Token) and 10ms per character. For a 200-character response, this adds ~5 seconds of unnecessary waiting. This directly impacts the "Crok AI チャット" user flow score.

## Changes

### File: `application/server/src/routes/api/crok.ts`
- Remove `await sleep(3000)` (TTFT delay)
- Remove `await sleep(10)` in the per-character loop
- Keep the SSE response format intact — just remove the delays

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

2. Run scoring tool for Crok AI:
   ```bash
   cd scoring-tool && pnpm start --applicationUrl http://wsh.localhost:1355 --targetName "ユーザーフロー: Crok AIチャット"
   ```

## VRT Verification

```bash
cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test
```

### If VRT Passes
Proceed to Commit & PR.

### If VRT Fails
1. Faster response should not change visuals
2. If timing-sensitive tests fail: investigate test expectations
3. If unable to fix: `git checkout -- .`

## Commit & PR

### 1. Commit
```bash
git add -A
git commit -m "perf: remove artificial delays in Crok AI endpoint

WSH-011: Remove Crok AI Artificial Delays
Score delta: {score change}
VRT: PASS"
```

### 2. Push and Create PR
```bash
git push -u origin HEAD
gh pr create --title "perf: remove Crok AI artificial delays" --body "$(cat <<'EOF'
## WSH-011: Remove Crok AI Artificial Delays

**Category**: Server
**Estimated Impact**: +20-50 pts
**Affects**: INP, TBT (user flow)

## Changes
- Removed 3000ms TTFT delay
- Removed 10ms per-character delay
- SSE response now streams immediately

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
