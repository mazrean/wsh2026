# WSH-022: Lazy Load Sound Files

Category: Network
Estimated Impact: +20-40 pts
VRT Risk: Low
Affects: LCP, SI

## Problem

`SoundPlayer.tsx` の15行目:
```typescript
const { data, isLoading } = useFetch(getSoundPath(sound.id), fetchBinary);
```

タイムラインに音声ポストが表示されると、MP3ファイル全体 (2-9MB) を即座にfetchBinaryでダウンロード。
ホームページで4本のMP3 (16MB) が同時ダウンロードされる。

## Changes

### File: `client/src/components/foundation/SoundPlayer.tsx`

1. `useFetch(getSoundPath(...), fetchBinary)` を削除
2. `<audio>` タグに `src` を直接設定（ブラウザが必要分だけストリーミング）:
```tsx
<audio ref={audioRef} loop={true} onTimeUpdate={handleTimeUpdate} src={getSoundPath(sound.id)} preload="metadata" />
```
3. SoundWaveSVGにsoundDataを渡す部分を、audio要素のメタデータから波形を生成する方法に変更。
   もしくはSoundWaveSVGを静的なプレースホルダに置き換え。

## Rollback
```bash
git checkout -- application/client/src/components/foundation/SoundPlayer.tsx
```
