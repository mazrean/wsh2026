interface SoundMetadata {
  artist?: string;
  title?: string;
}

/**
 * RIFF WAV の LIST/INFO チャンクから INAM (title) と IART (artist) を抽出する。
 * Shift-JIS エンコードに対応。
 */
function extractRiffInfo(data: Buffer): SoundMetadata {
  const result: SoundMetadata = {};

  // RIFF ヘッダー確認
  if (data.subarray(0, 4).toString("ascii") !== "RIFF") return result;
  if (data.subarray(8, 12).toString("ascii") !== "WAVE") return result;

  let offset = 12;
  while (offset + 8 <= data.length) {
    const chunkId = data.subarray(offset, offset + 4).toString("ascii");
    const chunkSize = data.readUInt32LE(offset + 4);

    if (chunkId === "LIST") {
      const listType = data.subarray(offset + 8, offset + 12).toString("ascii");
      if (listType === "INFO") {
        let infoOffset = offset + 12;
        const infoEnd = offset + 8 + chunkSize;

        while (infoOffset + 8 <= infoEnd) {
          const subId = data.subarray(infoOffset, infoOffset + 4).toString("ascii");
          const subSize = data.readUInt32LE(infoOffset + 4);
          const valueBytes = data.subarray(infoOffset + 8, infoOffset + 8 + subSize);

          // null 終端を除去
          let end = valueBytes.indexOf(0);
          if (end < 0) end = valueBytes.length;
          const raw = valueBytes.subarray(0, end);

          // Shift-JIS デコード
          const decoded = new TextDecoder("shift-jis").decode(raw);

          if (subId === "INAM") result.title = decoded;
          if (subId === "IART") result.artist = decoded;

          // 2バイトアラインメント
          infoOffset += 8 + subSize + (subSize % 2);
        }
      }
    }

    offset += 8 + chunkSize + (chunkSize % 2);
  }

  return result;
}

export async function extractMetadataFromSound(data: Buffer): Promise<SoundMetadata> {
  // まず RIFF INFO チャンクからメタデータ取得を試みる
  const riffInfo = extractRiffInfo(data);
  if (riffInfo.title || riffInfo.artist) {
    return riffInfo;
  }

  // フォールバック: music-metadata を使用
  try {
    const MusicMetadata = await import("music-metadata");
    const metadata = await MusicMetadata.parseBuffer(data);
    return {
      artist: metadata.common.artist,
      title: metadata.common.title,
    };
  } catch {
    return { artist: undefined, title: undefined };
  }
}
