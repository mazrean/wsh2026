# WSH-019: Convert GIF to MP4/WebM Video

Category: Image
Estimated Impact: +50-100 pts
VRT Risk: Medium (VRTではGIF/videoの差をdynamicMediaMaskで対応)
Affects: LCP, SI

## Background Knowledge

Read `.claude/skills/wsh-image-optimization/SKILL.md` for GIF→video conversion details.

## Problem

`public/movies/` に15個のGIFファイル (合計180MB、最大26MB/ファイル)。
ホームページだけで5本のGIF (74MB) がダウンロードされる。
`PausableMovie.tsx` が `<img src={gif}>` で表示。

MP4に変換すれば1/10以下のサイズになる。

## Changes

1. ffmpeg で全GIFをMP4に変換:
```bash
for f in public/movies/*.gif; do
  ffmpeg -i "$f" -movflags faststart -pix_fmt yuv420p -vf "scale=trunc(iw/2)*2:trunc(ih/2)*2" "${f%.gif}.mp4"
done
```

2. `PausableMovie.tsx`: `<img>` を `<video autoPlay loop muted playsInline>` に変更

3. `client/src/utils/get_path.ts`: `getMoviePath()` の拡張子を `.gif` → `.mp4` に変更

4. 元のGIFファイルを削除

## VRT Risk Notes
- VRTテストではdynamicMediaMaskでvideo要素をマスクするため、影響は限定的
- ただし初期フレームの色が異なる可能性あり

## Rollback
```bash
git checkout -- application/client/src/components/foundation/PausableMovie.tsx application/client/src/utils/get_path.ts application/public/movies/
```
