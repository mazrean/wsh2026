interface Options {
  extension: string;
  size?: number | undefined;
}

export async function convertMovie(file: File, _options: Options): Promise<Blob> {
  return file;
}
