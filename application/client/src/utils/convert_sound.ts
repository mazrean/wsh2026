interface Options {
  extension: string;
}

/**
 * 音声ファイルをそのまま返します（サーバー側で変換）
 */
export async function convertSound(file: File, _options: Options): Promise<Blob> {
  return file;
}
