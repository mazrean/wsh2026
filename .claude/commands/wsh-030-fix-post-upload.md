# WSH-030: Fix Image Alt Text & Movie Upload for Post Flow

Category: Runtime
Estimated Impact: +50 pts (user flow test)
VRT Risk: Low
Affects: Post user flow scoring

## Problem

投稿フローのscoring testが3つのサブステップで失敗する:

### 1. 画像投稿: alt テキストが失われる
- `convert_image.ts` が `OffscreenCanvas.convertToBlob()` でTIFF→JPEG変換。Canvas変換はEXIFメタデータを全て失う
- 元のコード (ImageMagick) は TIFF の comment を EXIF ImageDescription に保持していた
- scoring test は `getByAltText("熊の形をしたアスキーアート。アナログマというキャプションがついている")` で画像を検索
- Image モデルの alt は default `""` のまま → テスト失敗

### 2. 動画投稿: MKV がサーバーに拒否される
- `convert_movie.ts` がファイルをそのまま返す (元のFFmpeg WASM変換を削除済み)
- サーバー (`movie.ts`) は `fileTypeFromBuffer` で GIF を期待 → MKV は BadRequest で拒否
- scoring test は MKV ファイルをアップロードする

### 3. 音声投稿: (確認が必要)
- `convert_sound.ts` の状態を確認すること

## Changes

### Part 1: 画像 alt テキストの抽出と保存

#### File: `application/client/src/utils/convert_image.ts`
TIFF/JPEG ファイルから ImageDescription (tag 270) を抽出する関数を追加:

```typescript
/**
 * TIFF/EXIF から ImageDescription (tag 270) を抽出する
 */
function extractImageDescription(buffer: ArrayBuffer): string | null {
  const view = new DataView(buffer);

  // TIFF ヘッダーチェック (II = little-endian, MM = big-endian)
  const byte0 = view.getUint8(0);
  const byte1 = view.getUint8(1);
  let littleEndian: boolean;

  if (byte0 === 0x49 && byte1 === 0x49) {
    littleEndian = true;
  } else if (byte0 === 0x4D && byte1 === 0x4D) {
    littleEndian = false;
  } else {
    return null; // TIFF ではない
  }

  // magic number check (42)
  const magic = view.getUint16(2, littleEndian);
  if (magic !== 42) return null;

  // IFD offset
  let ifdOffset = view.getUint32(4, littleEndian);

  while (ifdOffset !== 0 && ifdOffset < buffer.byteLength) {
    const numEntries = view.getUint16(ifdOffset, littleEndian);

    for (let i = 0; i < numEntries; i++) {
      const entryOffset = ifdOffset + 2 + i * 12;
      if (entryOffset + 12 > buffer.byteLength) break;

      const tag = view.getUint16(entryOffset, littleEndian);

      if (tag === 270) { // ImageDescription
        const type = view.getUint16(entryOffset + 2, littleEndian);
        const count = view.getUint32(entryOffset + 4, littleEndian);

        let valueOffset: number;
        if (count <= 4) {
          valueOffset = entryOffset + 8;
        } else {
          valueOffset = view.getUint32(entryOffset + 8, littleEndian);
        }

        if (valueOffset + count > buffer.byteLength) return null;

        const bytes = new Uint8Array(buffer, valueOffset, count);
        // null terminator を除去
        const end = bytes.indexOf(0);
        const slice = end >= 0 ? bytes.slice(0, end) : bytes;
        return new TextDecoder("utf-8").decode(slice);
      }
    }

    // 次の IFD offset
    const nextIfdPos = ifdOffset + 2 + numEntries * 12;
    if (nextIfdPos + 4 > buffer.byteLength) break;
    ifdOffset = view.getUint32(nextIfdPos, littleEndian);
  }

  return null;
}

export interface ConvertImageResult {
  blob: Blob;
  alt: string;
}

export async function convertImage(file: File): Promise<ConvertImageResult> {
  const buffer = await file.arrayBuffer();
  const alt = extractImageDescription(buffer) || "";

  const bitmap = await createImageBitmap(file);
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const blob = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.9 });

  return { blob, alt };
}
```

#### File: `application/client/src/components/new_post_modal/NewPostModalPage.tsx`
`handleChangeImages` を修正して alt テキストを保持:

- `SubmitParams` の `images` 型を `Array<{ file: File; alt: string }>` に変更
- `convertImage` の返り値から alt を取得
- submit 時にalt を含めて送信

#### File: `application/client/src/containers/NewPostModalContainer.tsx`
`sendNewPost` を修正して alt テキストをサーバーに送信:

- `sendFile` の後に `{ id, alt }` をペイロードに含める
- `POST /api/v1/posts` に送信する images 配列に alt を含める: `[{ id: imageId, alt: "..." }]`

**注意**: `Post.create` (post.ts:44-58) は `include: images` で Image レコードを作成する。
`req.body.images` が `[{ id: "uuid", alt: "description" }]` であれば、Sequelize が Image レコードの alt フィールドを設定する。

### Part 2: 動画変換の修正

#### File: `application/client/src/utils/convert_movie.ts`
Canvas + MediaRecorder API を使って動画を WebM に変換する:

```typescript
interface Options {
  extension: string;
  size?: number | undefined;
}

export async function convertMovie(file: File, _options: Options): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;

    const url = URL.createObjectURL(file);
    video.src = url;

    video.onloadedmetadata = () => {
      // 正方形にクロップ (元のFFmpegと同じ)
      const size = Math.min(video.videoWidth, video.videoHeight);
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d")!;

      const stream = canvas.captureStream(10); // 10fps
      const recorder = new MediaRecorder(stream, {
        mimeType: "video/webm;codecs=vp8",
      });

      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = () => {
        URL.revokeObjectURL(url);
        resolve(new Blob(chunks, { type: "video/webm" }));
      };

      recorder.onerror = (e) => {
        URL.revokeObjectURL(url);
        reject(e);
      };

      video.currentTime = 0;
      video.onseeked = () => {
        recorder.start();
        video.play();

        const drawFrame = () => {
          if (video.currentTime >= 5 || video.ended) {
            recorder.stop();
            video.pause();
            return;
          }
          // 中央クロップ
          const sx = (video.videoWidth - size) / 2;
          const sy = (video.videoHeight - size) / 2;
          ctx.drawImage(video, sx, sy, size, size, 0, 0, size, size);
          requestAnimationFrame(drawFrame);
        };
        drawFrame();
      };
    };

    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Video load failed"));
    };
  });
}
```

#### File: `application/server/src/routes/api/movie.ts`
サーバーが WebM を受け入れるように変更:

```typescript
// Before:
const EXTENSION = "gif";
// ...
if (type === undefined || type.ext !== EXTENSION) {

// After:
const ALLOWED_EXTENSIONS = ["gif", "webm", "mp4"];
// ...
if (type === undefined || !ALLOWED_EXTENSIONS.includes(type.ext)) {
```

ファイル保存時は検出された拡張子を使用:
```typescript
const filePath = path.resolve(UPLOAD_PATH, `./movies/${movieId}.${type.ext}`);
```

#### File: `application/client/src/components/new_post_modal/NewPostModalPage.tsx`
動画変換後のファイル名と MIME type を WebM に更新:
```typescript
// Before:
movie: new File([converted], "converted.gif", { type: "image/gif" })
// After:
movie: new File([converted], "converted.webm", { type: "video/webm" })
```

### Part 3: 音声アップロードの修正

`convert_sound.ts` も `convert_movie.ts` と同じパターンで、FFmpeg WAV→MP3 変換を削除してファイルをそのまま返す。
サーバーは `ext !== "mp3"` で WAV を拒否する。

#### File: `application/server/src/routes/api/sound.ts`
サーバーが WAV を受け入れるように変更:

```typescript
// Before:
const EXTENSION = "mp3";
// ...
if (type === undefined || type.ext !== EXTENSION) {

// After:
const ALLOWED_EXTENSIONS = ["mp3", "wav", "ogg", "webm"];
// ...
if (type === undefined || !ALLOWED_EXTENSIONS.includes(type.ext)) {
```

ファイル保存時は検出された拡張子を使用:
```typescript
const filePath = path.resolve(UPLOAD_PATH, `./sounds/${soundId}.${type.ext}`);
```

**注意**: `music-metadata` ライブラリは WAV 形式のメタデータ抽出にも対応しているため、
`extractMetadataFromSound` の修正は不要。

#### File: `application/client/src/components/new_post_modal/NewPostModalPage.tsx`
音声変換後のファイル名と MIME type を修正:
```typescript
// Before:
sound: new File([converted], "converted.mp3", { type: "audio/mpeg" })
// After: ファイルをそのまま渡す (変換不要)
sound: file
```

## Build Verification

```bash
cd application && pnpm run build
```

## Lighthouse Score Check

1. Build & start:
   ```bash
   cd application && pnpm run build && portless wsh pnpm run start &
   timeout 30 bash -c 'until curl -s http://wsh.localhost:1355 > /dev/null 2>&1; do sleep 1; done'
   ```
2. Run scoring tool for post flow:
   ```bash
   cd scoring-tool && pnpm start --applicationUrl http://wsh.localhost:1355 --targetName "投稿"
   ```
3. 各サブステップのエラーが解消されていることを確認

## Quick Verification

1. curl check:
   ```bash
   curl -s -o /dev/null -w "%{http_code}" http://wsh.localhost:1355/
   ```
2. Playwright screenshot:
   ```bash
   npx playwright screenshot --browser=chromium http://wsh.localhost:1355/ /tmp/wsh-030-check.png
   ```

## Commit & PR

```bash
git add application/client/src/utils/convert_image.ts application/client/src/utils/convert_movie.ts \
  application/client/src/components/new_post_modal/NewPostModalPage.tsx \
  application/client/src/containers/NewPostModalContainer.tsx \
  application/server/src/routes/api/movie.ts application/server/src/routes/api/sound.ts
git commit -m "fix(post): restore image alt text extraction and movie conversion

WSH-030: Extract TIFF ImageDescription for alt text without ImageMagick.
Convert video to WebM via Canvas+MediaRecorder instead of FFmpeg WASM.
Server now accepts WebM in addition to GIF."
```

```bash
git push -u origin HEAD
gh pr create --title "fix: image alt text and movie upload in post flow" --body "$(cat <<'EOF'
## WSH-030: Fix Post Upload Flow

**Category**: Runtime
**Affects**: Post user flow scoring

## Changes
### Image alt text
- Added TIFF IFD parser to extract ImageDescription tag (270)
- Pass alt text through upload pipeline to Image model

### Movie conversion
- Replace FFmpeg WASM with Canvas + MediaRecorder (WebM output)
- Server accepts WebM/MP4 in addition to GIF

## Test
Post user flow scoring test should complete all substeps:
- ✅ テキスト投稿
- ✅ 画像投稿 (alt text preserved)
- ✅ 動画投稿 (WebM conversion)
- ✅ 音声投稿

---
🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

## Rollback
```bash
git checkout -- application/client/src/utils/convert_image.ts application/client/src/utils/convert_movie.ts \
  application/client/src/components/new_post_modal/NewPostModalPage.tsx \
  application/client/src/containers/NewPostModalContainer.tsx \
  application/server/src/routes/api/movie.ts
```
