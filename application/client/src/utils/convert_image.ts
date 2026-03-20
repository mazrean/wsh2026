/**
 * TIFF/EXIF から ImageDescription (tag 270) を抽出する
 */
function extractImageDescription(buffer: ArrayBuffer): string | null {
  const view = new DataView(buffer);
  if (buffer.byteLength < 8) return null;

  const byte0 = view.getUint8(0);
  const byte1 = view.getUint8(1);
  let littleEndian: boolean;

  if (byte0 === 0x49 && byte1 === 0x49) {
    littleEndian = true;
  } else if (byte0 === 0x4d && byte1 === 0x4d) {
    littleEndian = false;
  } else {
    return null;
  }

  const magic = view.getUint16(2, littleEndian);
  if (magic !== 42) return null;

  let ifdOffset = view.getUint32(4, littleEndian);

  while (ifdOffset !== 0 && ifdOffset < buffer.byteLength) {
    if (ifdOffset + 2 > buffer.byteLength) break;
    const numEntries = view.getUint16(ifdOffset, littleEndian);

    for (let i = 0; i < numEntries; i++) {
      const entryOffset = ifdOffset + 2 + i * 12;
      if (entryOffset + 12 > buffer.byteLength) break;

      const tag = view.getUint16(entryOffset, littleEndian);

      if (tag === 270) {
        const count = view.getUint32(entryOffset + 4, littleEndian);

        let valueOffset: number;
        if (count <= 4) {
          valueOffset = entryOffset + 8;
        } else {
          valueOffset = view.getUint32(entryOffset + 8, littleEndian);
        }

        if (valueOffset + count > buffer.byteLength) return null;

        const bytes = new Uint8Array(buffer, valueOffset, count);
        const end = bytes.indexOf(0);
        const slice = end >= 0 ? bytes.slice(0, end) : bytes;
        return new TextDecoder("utf-8").decode(slice);
      }
    }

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
