interface Options {
  extension: string;
  size?: number | undefined;
}

/**
 * 動画ファイルをそのまま返します（サーバー側で変換）
 */
export async function convertMovie(file: File, _options: Options): Promise<Blob> {
  return file;
}
