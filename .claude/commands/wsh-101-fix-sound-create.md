# WSH-101: Fix Sound Upload — Sound.create() Missing

Category: Runtime (Critical Bug)
Estimated Impact: +50 pts (投稿フロー全体が計測不可→計測可能に)
VRT Risk: Low
Affects: ユーザーフロー: 投稿 (currently "計測できません")

## Problem

`POST /api/v1/sounds` でファイル保存・メタデータ抽出・peaks計算は行うが、**`Sound.create()` を呼んでいない**。DBにSoundレコードが作られないため、`POST /api/v1/posts` の nested create (`include: [{ association: "sound" }]`) でsound紐付けが失敗する。

結果: 投稿詳細ページで「シャイニングスター」「魔王魂」が表示されず、スコアリングが失敗。

### 現在のコード

**`server/src/routes/api/sound.ts:17-44`:**
```typescript
soundRouter.post("/sounds", async (req, res) => {
  // ... validation ...
  const soundId = uuidv4();
  const { artist, title } = await extractMetadataFromSound(req.body);
  // ファイル保存、peaks計算...
  // ← Sound.create() が無い！
  return res.status(200).type("application/json").send({ artist, id: soundId, title });
});
```

**`server/src/models/index.ts:142-144`:**
```typescript
Post.belongsTo(Sound, {
  as: "sound",
});
// ← foreignKey 指定がない！Sequelizeデフォルトは "SoundId" (大文字S)
```

## Changes

### File 1: `server/src/routes/api/sound.ts`

peaks計算の後、レスポンス返却の前に `Sound.create()` を追加:

```typescript
import { Sound } from "@web-speed-hackathon-2026/server/src/models";

// ... (既存コード: ファイル保存、peaks計算の後)

// DBにSoundレコードを作成
await Sound.create({
  id: soundId,
  title: title ?? "Unknown",
  artist: artist ?? "Unknown",
});

return res.status(200).type("application/json").send({ artist, id: soundId, title });
```

**注意:** Sound モデルのカラム定義を確認してから実装すること。`Sound.init()` の定義を読んで、必要なカラム（id, title, artist 等）を把握する。

### File 2: `server/src/models/index.ts`

`Post.belongsTo(Sound)` に `foreignKey` を明示:

```typescript
Post.belongsTo(Sound, {
  as: "sound",
  foreignKey: {
    name: "soundId",
  },
});
```

同様に `Post.belongsTo(Movie)` も確認し、必要であれば `foreignKey: { name: "movieId" }` を追加。

## Build Verification

```bash
cd application && pnpm run build
```

## Manual Verification

1. サーバー起動後、ログインして投稿作成モーダルを開く
2. テキスト入力 → 音声ファイル添付 → 投稿
3. 投稿詳細ページで音声プレイヤーとメタデータ（タイトル・アーティスト）が表示されることを確認

## VRT Verification

```bash
cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test
```

## Commit & PR

```bash
git add application/server/src/routes/api/sound.ts application/server/src/models/index.ts
git commit -m "$(cat <<'EOF'
fix(sound): add Sound.create() to persist sound records in DB

WSH-101: POST /api/v1/sounds was saving files but not creating DB
records. This broke the post upload flow — sound metadata (title,
artist) was lost, causing scoring to fail.
Also adds explicit foreignKey to Post.belongsTo(Sound).
EOF
)"
```

## Rollback
```bash
git checkout -- application/server/src/routes/api/sound.ts application/server/src/models/index.ts
```
