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

/**
 * 非圧縮 TIFF から ImageData を生成する
 */
function decodeTiffToImageData(buffer: ArrayBuffer): ImageData | null {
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

  const ifdOffset = view.getUint32(4, littleEndian);
  if (ifdOffset + 2 > buffer.byteLength) return null;

  const numEntries = view.getUint16(ifdOffset, littleEndian);

  let width = 0;
  let height = 0;
  let bitsPerSample: number[] = [];
  let samplesPerPixel = 1;
  let stripOffsets: number[] = [];
  let stripByteCounts: number[] = [];
  let rowsPerStrip = 0;

  for (let i = 0; i < numEntries; i++) {
    const entry = ifdOffset + 2 + i * 12;
    if (entry + 12 > buffer.byteLength) break;

    const tag = view.getUint16(entry, littleEndian);
    const type = view.getUint16(entry + 2, littleEndian);
    const count = view.getUint32(entry + 4, littleEndian);

    const readValue = (offset: number, t: number): number => {
      if (t === 3) return view.getUint16(offset, littleEndian);
      if (t === 4) return view.getUint32(offset, littleEndian);
      return view.getUint16(offset, littleEndian);
    };

    const readValues = (t: number, cnt: number): number[] => {
      const size = t === 3 ? 2 : 4;
      const valOffset = cnt * size <= 4 ? entry + 8 : view.getUint32(entry + 8, littleEndian);
      const vals: number[] = [];
      for (let j = 0; j < cnt; j++) {
        vals.push(readValue(valOffset + j * size, t));
      }
      return vals;
    };

    switch (tag) {
      case 256: width = readValues(type, 1)[0]!; break;
      case 257: height = readValues(type, 1)[0]!; break;
      case 258: bitsPerSample = readValues(type, count); break;
      case 277: samplesPerPixel = readValues(type, 1)[0]!; break;
      case 273: stripOffsets = readValues(type, count); break;
      case 278: rowsPerStrip = readValues(type, 1)[0]!; break;
      case 279: stripByteCounts = readValues(type, count); break;
    }
  }

  if (width === 0 || height === 0 || stripOffsets.length === 0) return null;
  if (bitsPerSample.length === 0) bitsPerSample = [8];

  const imageData = new ImageData(width, height);
  const pixels = imageData.data;
  const bytesPerPixel = samplesPerPixel * (bitsPerSample[0]! / 8);

  let pixelIndex = 0;
  for (let s = 0; s < stripOffsets.length; s++) {
    const offset = stripOffsets[s]!;
    const byteCount = stripByteCounts[s] ?? (rowsPerStrip * width * bytesPerPixel);
    const rows = Math.min(rowsPerStrip || height, Math.ceil(byteCount / (width * bytesPerPixel)));

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < width; col++) {
        const srcIdx = offset + (row * width + col) * bytesPerPixel;
        if (srcIdx + bytesPerPixel > buffer.byteLength) break;
        if (samplesPerPixel >= 3) {
          pixels[pixelIndex] = view.getUint8(srcIdx);
          pixels[pixelIndex + 1] = view.getUint8(srcIdx + 1);
          pixels[pixelIndex + 2] = view.getUint8(srcIdx + 2);
          pixels[pixelIndex + 3] = samplesPerPixel >= 4 ? view.getUint8(srcIdx + 3) : 255;
        } else {
          const gray = view.getUint8(srcIdx);
          pixels[pixelIndex] = gray;
          pixels[pixelIndex + 1] = gray;
          pixels[pixelIndex + 2] = gray;
          pixels[pixelIndex + 3] = 255;
        }
        pixelIndex += 4;
      }
    }
  }

  return imageData;
}

export async function convertImage(file: File): Promise<ConvertImageResult> {
  const buffer = await file.arrayBuffer();
  const alt = extractImageDescription(buffer) || "";

  let blob: Blob;
  try {
    const bitmap = await createImageBitmap(file);
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    blob = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.9 });
  } catch {
    // createImageBitmap が TIFF 等をサポートしない場合、手動デコード
    const imageData = decodeTiffToImageData(buffer);
    if (!imageData) throw new Error("Unsupported image format");
    const canvas = new OffscreenCanvas(imageData.width, imageData.height);
    const ctx = canvas.getContext("2d")!;
    ctx.putImageData(imageData, 0, 0);
    blob = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.9 });
  }

  return { blob, alt };
}
