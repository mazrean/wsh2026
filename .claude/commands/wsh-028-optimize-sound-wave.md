# WSH-028: Optimize SoundWaveSVG AudioContext Usage

Category: Runtime
Estimated Impact: +5-10 pts
VRT Risk: Low
Affects: TBT

## Problem

`client/src/components/foundation/SoundWaveSVG.tsx` の9行目:
```typescript
const audioCtx = new AudioContext();
```

音声ポスト表示のたびに `new AudioContext()` + `decodeAudioData` を実行。
メインスレッドで音声データの完全デコードが走る。

## Changes

WSH-022でSoundPlayerを変更する場合、SoundWaveSVGは不要になる可能性がある。
単独で対応する場合: AudioContextをシングルトン化し、Web Workerへのオフロードを検討。

## Rollback
```bash
git checkout -- application/client/src/components/foundation/SoundWaveSVG.tsx
```
