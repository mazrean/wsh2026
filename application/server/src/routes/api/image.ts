import { promises as fs } from "fs";
import path from "path";

import { Router } from "express";
import { fileTypeFromBuffer } from "file-type";
import httpErrors from "http-errors";
import sharp from "sharp";
import { v4 as uuidv4 } from "uuid";

import { UPLOAD_PATH } from "@web-speed-hackathon-2026/server/src/paths";

// 変換した画像の拡張子
const EXTENSION = "avif";

/**
 * TIFF IFD から ImageDescription (tag 270) を抽出する
 */
function extractDescriptionFromTiffIFD(buf: Buffer, tiffStart: number): string {
  const le = buf[tiffStart] === 0x49; // 'I' = little-endian
  const readU16 = le ? (o: number) => buf.readUInt16LE(o) : (o: number) => buf.readUInt16BE(o);
  const readU32 = le ? (o: number) => buf.readUInt32LE(o) : (o: number) => buf.readUInt32BE(o);

  let ifdOffset = readU32(tiffStart + 4);
  while (ifdOffset !== 0 && tiffStart + ifdOffset + 2 < buf.length) {
    const numEntries = readU16(tiffStart + ifdOffset);
    for (let j = 0; j < numEntries; j++) {
      const entry = tiffStart + ifdOffset + 2 + j * 12;
      if (entry + 12 > buf.length) break;
      if (readU16(entry) === 270) {
        const count = readU32(entry + 4);
        const valOffset = count <= 4 ? entry + 8 : tiffStart + readU32(entry + 8);
        if (valOffset + count > buf.length) return "";
        const raw = buf.subarray(valOffset, valOffset + count);
        const end = raw.indexOf(0);
        return (end >= 0 ? raw.subarray(0, end) : raw).toString("utf-8");
      }
    }
    const nextPos = tiffStart + ifdOffset + 2 + numEntries * 12;
    if (nextPos + 4 > buf.length) break;
    ifdOffset = readU32(nextPos);
  }
  return "";
}

/**
 * JPEG EXIF / TIFF から ImageDescription (tag 270) を抽出する
 */
function extractImageDescription(buf: Buffer): string {
  if (buf.length < 8) return "";

  // TIFF ファイル: 先頭が II (little-endian) or MM (big-endian) + magic 42
  if ((buf[0] === 0x49 && buf[1] === 0x49) || (buf[0] === 0x4d && buf[1] === 0x4d)) {
    const magic = buf[0] === 0x49 ? buf.readUInt16LE(2) : buf.readUInt16BE(2);
    if (magic === 42) {
      return extractDescriptionFromTiffIFD(buf, 0);
    }
  }

  // JPEG EXIF
  let i = 0;
  while (i < Math.min(buf.length, 10000)) {
    if (buf[i] !== 0xff) {
      i++;
      continue;
    }
    const marker = buf[i + 1]!;
    if (marker === 0xd8) {
      i += 2;
      continue;
    }
    if (marker === 0xd9 || marker === 0xda) break;
    const segLen = buf.readUInt16BE(i + 2);
    if (marker === 0xe1 && buf.subarray(i + 4, i + 10).toString("ascii") === "Exif\0\0") {
      return extractDescriptionFromTiffIFD(buf, i + 10);
    }
    i += 2 + segLen;
  }
  return "";
}

export const imageRouter = Router();

imageRouter.post("/images", async (req, res) => {
  if (req.session.userId === undefined) {
    throw new httpErrors.Unauthorized();
  }
  if (Buffer.isBuffer(req.body) === false) {
    throw new httpErrors.BadRequest();
  }

  const type = await fileTypeFromBuffer(req.body);
  if (type === undefined || !["jpg", "png", "gif", "webp", "avif", "tif"].includes(type.ext)) {
    throw new httpErrors.BadRequest("Invalid file type");
  }

  const imageId = uuidv4();
  const alt = extractImageDescription(req.body);

  const WIDTHS = [256, 384, 640] as const;

  await fs.mkdir(path.resolve(UPLOAD_PATH, "images"), { recursive: true });

  for (const width of WIDTHS) {
    const buffer = await sharp(req.body).resize({ width, withoutEnlargement: true }).avif({ quality: 50 }).toBuffer();
    const suffix = width === 640 ? "" : `-${width}w`;
    const filePath = path.resolve(UPLOAD_PATH, `./images/${imageId}${suffix}.${EXTENSION}`);
    await fs.writeFile(filePath, buffer);
  }

  return res.status(200).type("application/json").send({ id: imageId, alt });
});
