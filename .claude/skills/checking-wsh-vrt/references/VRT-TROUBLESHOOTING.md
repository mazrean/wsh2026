# VRT Troubleshooting

Common VRT failures in Web Speed Hackathon 2026 and how to fix them.

## Project-Specific Context

This project's VRT uses:
- **Playwright config**: `application/e2e/playwright.config.ts`
- **Threshold**: `maxDiffPixelRatio: 0.03` (3% tolerance)
- **Device**: Desktop Chrome (1920x1080)
- **Global setup**: DB initialized via `POST /api/v1/initialize` before all tests
- **Test utilities**: `application/e2e/src/utils.ts` — contains `waitForVisibleMedia`, `dynamicMediaMask`, `scrollEntire`, `waitForAllImagesToLoad`, `waitForImageToLoad`, `login`

## Flaky Tests

### Animations Not Settled

**Symptom**: Screenshots differ in animation frames (e.g., carousel position, fade-in opacity).

**Fix**: The test suite uses `dynamicMediaMask(page)` to mask canvas/video/GIF elements. If a new animated element is introduced, ensure it's masked or settled before capture.

### Lazy-Loaded Images Not Visible

**Symptom**: Below-fold images appear as blank placeholders in screenshots.

**Fix**: Tests use `scrollEntire(page)` and `waitForVisibleMedia(page)` utilities. If you add `loading="lazy"` to images, verify these utilities still trigger loading correctly. The `waitForVisibleMedia` function waits for all `<img>`, `<video>`, and audio elements in the viewport to load.

### Dynamic Content (Timestamps, Ads, Random)

**Symptom**: Content changes between runs (dates, randomized elements).

**Fix**: Tests use `dynamicMediaMask(page)` to mask volatile elements. The `maxDiffPixelRatio: 0.03` threshold provides some tolerance.

### Web Font Loading Race

**Symptom**: Text renders in fallback font in some runs.

**Fix**: Wait for fonts to load:
```typescript
await page.waitForFunction(() => document.fonts.ready);
```

## Environment Issues

### Server Not Ready

**Symptom**: `net::ERR_CONNECTION_REFUSED` or blank page screenshots.

**Fix**: Wait for the server to be ready before running tests:
```bash
# Wait for server to respond
timeout 60 bash -c 'until curl -s http://localhost:3000 > /dev/null 2>&1; do sleep 1; done'
cd application/e2e && pnpm exec playwright test
```

### Port Conflicts

**Symptom**: Server fails to start, tests hit wrong application.

**Fix**: Kill existing processes and use consistent port:
```bash
lsof -ti:3000 | xargs kill -9 2>/dev/null
cd application && pnpm run start &
```

### Missing Chromium

**Symptom**: `browserType.launch: Executable doesn't exist`

**Fix**:
```bash
cd application/e2e && pnpm exec playwright install --with-deps chromium
```

### Workers Causing Instability

**Symptom**: Tests pass individually but fail when run in parallel.

**Fix**: Reduce worker count:
```bash
E2E_WORKERS=1 cd application/e2e && pnpm exec playwright test
```

## Diff Analysis

### Reading the HTML Report

```bash
cd application/e2e && pnpm exec playwright show-report
```

The report shows three images per failed test:
1. **Expected** — The baseline (what it should look like)
2. **Actual** — What was captured this run
3. **Diff** — Highlighted pixel differences (pink/red areas)

### Common Diff Patterns

| Diff Pattern | Likely Cause |
|---|---|
| Entire page is different | Wrong page loaded, server error, hydration failure |
| Text shifted slightly | Font metrics changed (subsetting, swap) |
| Images look different | Format conversion quality, missing images |
| Small colored rectangles | Anti-aliasing differences (usually OK if < 3% threshold) |
| Layout shifted | CSS changes, removed styles, CLS fix side effects |
| Bottom of page different | Content reflow from changes above |

## Baseline Management

### When to Update Baselines

Update baselines (`--update-snapshots`) ONLY when:
1. You made an intentional visual change that regulation permits
2. You verified the new appearance is correct
3. You can explain exactly what changed and why

```bash
# Update snapshots
cd application/e2e && pnpm exec playwright test --update-snapshots

# Re-run to confirm pass
cd application/e2e && pnpm exec playwright test

# Check which baselines changed
git diff --stat
```

### Never Update Baselines When:
- You don't understand why the diff occurred
- The change looks like a regression
- You haven't checked the regulation for that visual element
