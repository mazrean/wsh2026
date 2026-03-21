# WSH-115: Fix Sound Post Flow for Scoring Tool

Category: Runtime / Server
Estimated Impact: +40-50 pts
VRT Risk: Low
Affects: 投稿 user flow (currently 計測不可)
Related Skill: wsh-home-optimization

## Background Knowledge

The scoring tool reports "音声投稿の完了を確認できませんでした" for the post user flow. This means the scoring tool can't detect that the sound post upload completed successfully, causing the entire 50-point user flow to score 0.

## Problem

The post user flow test attempts to create a post with a sound file. The sound upload endpoint at `server/src/routes/api/sound.ts` performs two heavy operations sequentially:
1. `extractMetadataFromSound()` — uses `music-metadata` library to parse audio metadata
2. `computeSoundPeaks()` — decodes entire audio file with `audio-decode` and computes waveform peaks

These operations can take several seconds for larger audio files, potentially exceeding the scoring tool's timeout.

Additionally, the scoring tool may rely on specific UI elements or states to detect completion. Need to investigate:
1. What the scoring tool looks for to confirm sound post completion
2. Whether the server responds within the expected timeout
3. Whether the client correctly updates UI after sound post succeeds

## Changes

### Step 1: Investigate the actual failure

First, understand what the scoring tool expects:

1. Read the e2e posting test to understand the expected flow:
   ```
   Read application/e2e/src/posting.test.ts
   ```

2. Read the NewPostModalContainer to understand client-side post creation:
   ```
   Read application/client/src/containers/NewPostModalContainer.tsx
   ```

3. Read the post creation endpoint:
   ```
   Read application/server/src/routes/api/post.ts
   ```

4. Check if there's a sound conversion step on the client (like image/movie conversion):
   ```
   Search for convertSound or sound conversion in client code
   ```

### Step 2: Optimize sound upload performance

#### File: `application/server/src/routes/api/sound.ts`

Make metadata extraction and peaks computation parallel instead of sequential:

```typescript
// Current (sequential):
const { artist, title } = await extractMetadataFromSound(req.body);
// ... file write ...
const peaks = await computeSoundPeaks(req.body);

// Optimized (parallel):
const [{ artist, title }, peaks] = await Promise.all([
  extractMetadataFromSound(req.body),
  computeSoundPeaks(req.body),
]);
```

Also, write the file in parallel with the computation:
```typescript
const soundId = uuidv4();
const type = await fileTypeFromBuffer(req.body);

// Run all heavy operations in parallel
const [metadata, peaks] = await Promise.all([
  extractMetadataFromSound(req.body),
  computeSoundPeaks(req.body),
]);

// Write files in parallel
const filePath = path.resolve(UPLOAD_PATH, `./sounds/${soundId}.${type.ext}`);
const peaksDir = path.resolve(UPLOAD_PATH, "sounds/peaks");
await Promise.all([
  fs.mkdir(path.resolve(UPLOAD_PATH, "sounds"), { recursive: true }).then(() =>
    fs.writeFile(filePath, req.body)
  ),
  fs.mkdir(peaksDir, { recursive: true }).then(() =>
    fs.writeFile(path.join(peaksDir, `${soundId}.json`), JSON.stringify(peaks))
  ),
]);

await Sound.create({
  id: soundId,
  title: metadata.title ?? "Unknown",
  artist: metadata.artist ?? "Unknown",
});
```

### Step 3: Investigate client-side issues

If the issue is client-side (e.g., the modal doesn't close, or the post doesn't appear in the timeline), fix accordingly based on investigation in Step 1.

Common issues:
- The client may use FFmpeg WASM to convert audio, which is slow
- The upload progress indicator may not update correctly
- The post creation API may timeout on the client

## Build Verification

```bash
cd application && pnpm run build
```

## Score Check (Scoring Tool)

1. Start server:
   ```bash
   lsof -ti:3000 | xargs kill -9 2>/dev/null || true
   cd application && pnpm run start &
   timeout 60 bash -c 'until curl -s http://localhost:3000 > /dev/null 2>&1; do sleep 1; done'
   ```

2. Run scoring:
   ```bash
   cd scoring-tool && pnpm start http://localhost:3000 --targetName "ユーザーフロー: 投稿"
   ```

3. This should change from "計測できません" to an actual score.

## VRT Verification

1. Run posting VRT:
   ```bash
   cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test src/posting.test.ts
   ```

### If VRT Fails
1. If posting flow itself fails, the sound post creation is still broken — investigate further.
2. Check server logs for errors during sound upload.

## Commit & PR

```bash
git add -A
git commit -m "$(cat <<'EOF'
perf(sound): parallelize sound upload processing for faster post creation

WSH-115: Fix Sound Post Flow for Scoring Tool
- Run metadata extraction and peaks computation in parallel
- Parallelize file writes
Score delta: {score change}
VRT: PASS

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
EOF
)"
git push -u origin HEAD
gh pr create --repo mazrean/wsh2026 --title "perf(sound): parallelize sound upload processing" --body "$(cat <<'EOF'
## WSH-115: Fix Sound Post Flow for Scoring Tool

**Category**: Runtime / Server
**Estimated Impact**: +40-50 pts
**Affects**: 投稿 user flow (currently 計測不可 → scoreable)

## Changes
- Parallelize `extractMetadataFromSound` and `computeSoundPeaks` with `Promise.all`
- Parallelize file writes for sound and peaks data
- Enables scoring tool to detect sound post completion within timeout

## Scoring Results
{paste scoring tool output here}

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
