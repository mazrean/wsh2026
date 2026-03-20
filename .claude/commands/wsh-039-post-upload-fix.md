# WSH-039: Fix Post Upload Flow (Updated)

Category: Runtime
Estimated Impact: +50 pts (user flow currently scores 0 / "計測できません")
VRT Risk: Medium
Affects: Post user flow scoring
Related Skill: (none — see WSH-030 for prior analysis)

## Background Knowledge

This is an updated version of WSH-030. Read `.claude/commands/wsh-030-fix-post-upload.md` for the original analysis. This command addresses the CURRENT codebase state where:
- `convert_image.ts` returns the file as-is (no alt text extraction)
- `convert_movie.ts` uses canvas capture + MediaRecorder (already implemented)
- The scoring test fails because "画像投稿の完了を確認できませんでした"

## Problem

The post upload flow test reports "画像投稿の完了を確認できませんでした". This means the scoring tool cannot verify that image upload completed successfully.

Potential causes (investigate in order):
1. **Image alt text**: The scoring test may search for an image by alt text. `convert_image.ts` returns `file` as-is, so TIFF ImageDescription is lost during canvas conversion
2. **Server-side movie handling**: `movie.ts` may not accept the browser's WebM output format
3. **Sound upload**: `convert_sound.ts` may have similar issues

### Current code state:
- `convert_image.ts:3-5`: `export async function convertImage(file: File): Promise<File> { return file; }` — returns file as-is, no EXIF extraction
- `convert_movie.ts`: Canvas capture + MediaRecorder, produces WebM
- Server `movie.ts`: Need to check if it accepts WebM

## Changes

Follow the detailed implementation in WSH-030. The key changes are:

### 1. Image alt text extraction (`convert_image.ts`)
Extract TIFF ImageDescription (tag 270) from the file's binary data and return it alongside the converted file.

### 2. Pass alt text through upload pipeline
- `NewPostModalPage.tsx`: Update `SubmitParams.images` type to include `alt`
- `NewPostModalContainer.tsx`: Include alt in POST /api/v1/posts body

### 3. Server movie format acceptance
- Check and fix `movie.ts` to accept WebM format

### 4. Server sound format acceptance
- Check and fix `sound.ts` to accept WAV format (if `convert_sound.ts` was simplified)

**IMPORTANT**: Before implementing, investigate the actual failure:
1. Check the scoring test expectations by running the post flow manually with playwright-cli
2. Check server logs for upload errors
3. Confirm which substep fails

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

2. Run scoring tool for post flow:
   ```bash
   cd scoring-tool && pnpm start --applicationUrl http://wsh.localhost:1355 --targetName "ユーザーフロー: 投稿"
   ```

3. Expected: Post flow should complete and score > 0.

## VRT Verification

```bash
cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test src/posting.test.ts
```

### If VRT Passes
Proceed to Commit & PR.

### If VRT Fails
1. Check if alt text appears correctly in rendered post
2. Check if movie playback works after conversion
3. If unable to fix: `git checkout -- .`

## Commit & PR

### 1. Commit
```bash
git add -A
git commit -m "$(cat <<'EOF'
fix(post): fix image upload flow for scoring test

WSH-039: Extract TIFF ImageDescription for alt text, fix server
format acceptance for WebM/WAV uploads.
Score delta: {score change}
VRT: PASS
EOF
)"
```

### 2. Push and Create PR
```bash
git push -u origin HEAD
gh pr create --title "fix: restore post upload flow for scoring" --body "$(cat <<'EOF'
## WSH-039: Fix Post Upload Flow

**Category**: Runtime
**Estimated Impact**: +50 pts
**Affects**: Post user flow scoring

## Changes
- Extract TIFF ImageDescription for image alt text
- Pass alt text through upload pipeline to server
- Fix server format acceptance for WebM/WAV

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
