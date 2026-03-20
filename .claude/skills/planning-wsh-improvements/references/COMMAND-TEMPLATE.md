# Command Template

Every generated WSH improvement command MUST follow this template structure.

## File Location

`.claude/commands/wsh-{NNN}-{short-name}.md`

## Template

```markdown
# WSH-{NNN}: {Title}

Category: {Bundle | Image | Font | Network | Server | CSS | Runtime | SSR | Advanced}
Estimated Impact: +{X}-{Y} pts
VRT Risk: {Low | Medium | High}
Affects: {LCP | TBT | CLS | FCP | SI | INP} (list all affected metrics)
Related Skill: wsh-{topic}

## Background Knowledge

Before starting, read the related skill for implementation details and pitfalls:
- Read `.claude/skills/wsh-{topic}/SKILL.md`

## Problem

{1-2 sentences describing the performance issue found in the codebase.
Include specific file paths and line numbers.}

## Changes

{Precise list of changes to make. Be specific — name files, functions, line numbers.
Each change should be unambiguous.}

### File: `{path/to/file}`
- Line {N}: Change `{old}` to `{new}`
- Line {M}: Remove `{code}`

### File: `{path/to/another/file}` (if applicable)
- {changes}

### Dependencies (if applicable)
- Run: `cd application && pnpm install {package}` or `cd application && pnpm uninstall {package}`

## Build Verification

After making changes:
```bash
cd application && pnpm run build
```

Expected: Build succeeds with no errors.
If build fails: {specific guidance on common build errors for this change}

## Score Check (Scoring Tool)

After build verification passes, measure the score impact using the in-repo scoring tool.

1. Start the server (kill any existing process first):
   ```bash
   lsof -ti:3000 | xargs kill -9 2>/dev/null || true
   cd application && pnpm run start &
   timeout 60 bash -c 'until curl -s http://localhost:3000 > /dev/null 2>&1; do sleep 1; done'
   ```

2. Run scoring tool on affected targets:
   ```bash
   # Single target (use partial name match)
   cd scoring-tool && pnpm start http://localhost:3000 --targetName "{target name}"

   # Or run all targets for full picture
   cd scoring-tool && pnpm start http://localhost:3000
   ```

   Available target names:
   - 通常テスト: ホームを開く, 投稿詳細ページを開く, 写真つき投稿詳細ページを開く, 動画つき投稿詳細ページを開く, 音声つき投稿詳細ページを開く, 検索ページを開く, DM一覧ページを開く, DM詳細ページを開く, 利用規約ページを開く
   - ユーザーフロー: ユーザーフロー: ユーザー登録 → サインアウト → サインイン, ユーザーフロー: DM送信, ユーザーフロー: 検索 → 結果表示, ユーザーフロー: Crok AIチャット, ユーザーフロー: 投稿

3. **Compare scores** against the baseline recorded in `wsh-plan.md`:
   - If score **improved or unchanged**: proceed to VRT
   - If score **regressed unexpectedly**: investigate before proceeding

**Note**: Scores can fluctuate ±3-5 pts between runs. Focus on clear trends, not noise.

## VRT Verification

This step is **mandatory**. Do not skip. Run VRT after confirming the score is acceptable.

1. Run VRT (server should still be running from the scoring step):
   ```bash
   cd application/e2e && pnpm exec playwright test
   ```

2. Run specific test if you know which pages are affected:
   ```bash
   cd application/e2e && pnpm exec playwright test src/{test-file}.test.ts
   ```

   Test files: home, post-detail, user-profile, search, dm, posting, responsive, crok-chat, terms

### If VRT Passes

Proceed to Commit & PR.

### If VRT Fails
1. Open the report:
   ```bash
   cd application/e2e && pnpm exec playwright show-report
   ```
2. Analyze the diffs — determine if failure is:
   - **Caused by this change**: Fix the issue and re-run VRT
   - **Pre-existing / flaky**: Document and investigate
3. {Specific VRT risks for this particular optimization and how to fix them}
4. After fixing, re-run scoring tool again to confirm scores, then re-run VRT
5. If unable to fix: revert changes with `git checkout -- .` and report the failure

## Commit & PR

After both scoring and VRT pass, commit and create a pull request.

### 1. Commit

```bash
git add -A
git commit -m "perf: {short description of optimization}

WSH-{NNN}: {Title}
Score delta: {score change}
VRT: PASS"
```

### 2. Push and Create PR

```bash
git push -u origin HEAD
```

Create a PR with `gh pr create`:

```bash
gh pr create --title "perf: {short description}" --body "$(cat <<'EOF'
## WSH-{NNN}: {Title}

**Category**: {category}
**Estimated Impact**: +{X}-{Y} pts
**Affects**: {metrics}

## Changes
{brief summary of what was changed and why}

## Scoring Results

{paste scoring tool output table here}

## VRT
PASS — no visual regressions detected.

---
🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

### 3. Report

Report: "WSH-{NNN} complete. Score delta: {change}. VRT passed. PR created: {PR URL}. Ready for next improvement."

## Rollback

If this optimization causes unfixable issues:
```bash
git checkout -- .
```
```

## Rules for Command Generation

1. **One file per improvement** — Never combine multiple unrelated optimizations
2. **Concrete, not abstract** — "Change line 42 of webpack.config.js from `mode: 'development'` to `mode: 'production'`" not "fix the build mode"
3. **Include VRT risk notes** — Every command must note what specific VRT failures this change might cause
4. **Use pnpm** — This project uses pnpm, not npm
5. **VRT section is mandatory** — Copy the VRT verification section structure exactly
6. **Use the in-repo scoring tool** — NOT standalone Lighthouse. The scoring tool at `scoring-tool/` measures scores exactly as the competition does
7. **Commit message format**: `perf: {short description of optimization}`
8. **PR is mandatory** — Every command must create a PR with scoring results and VRT status via `gh pr create`
9. **Include rollback** — Every command must have a rollback section
10. **Correct paths** — All commands run from the repo root. Use `cd application` for app commands, `cd scoring-tool` for scoring, `cd application/e2e` for VRT

## VRT Risk Categories

| Risk Level | Meaning | Examples |
|------------|---------|---------|
| Low | Very unlikely to affect visuals | Build mode, source maps, compression, caching headers |
| Medium | May affect rendering subtly | Image format conversion, font subsetting, CSS changes |
| High | Likely to cause visual differences | SSR, library replacement, layout restructuring |

Commands with High VRT risk should include extra-detailed VRT failure guidance specific to the optimization.

## Project-Specific Commands Reference

| Action | Command |
|--------|---------|
| Install deps | `cd application && pnpm install --frozen-lockfile` |
| Build | `cd application && pnpm run build` |
| Start server | `cd application && pnpm run start` |
| Type check | `cd application && pnpm run typecheck` |
| Format | `cd application && pnpm run format` |
| Run all VRT | `cd application/e2e && pnpm exec playwright test` |
| Run single VRT | `cd application/e2e && pnpm exec playwright test src/{name}.test.ts` |
| Update VRT baselines | `cd application/e2e && pnpm exec playwright test --update-snapshots` |
| VRT report | `cd application/e2e && pnpm exec playwright show-report` |
| Full scoring | `cd scoring-tool && pnpm start http://localhost:3000` |
| Single target scoring | `cd scoring-tool && pnpm start http://localhost:3000 --targetName "{name}"` |
