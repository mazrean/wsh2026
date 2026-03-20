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
 * TIFF IFD から ImageDescription (tag 270) を抽出するヘルパー
 */
function extractDescriptionFromTiffIFD(buf: Buffer, tiffStart: number): string {
  if (tiffStart + 8 > buf.length) return "";
  const le = buf[tiffStart] === 0x49; // 'I'
  const readU16 = le ? (o: number) => buf.readUInt16LE(o) : (o: number) => buf.readUInt16BE(o);
  const readU32 = le ? (o: number) => buf.readUInt32LE(o) : (o: number) => buf.readUInt32BE(o);
  const ifdOffset = readU32(tiffStart + 4);
  if (tiffStart + ifdOffset + 2 > buf.length) return "";
  const numEntries = readU16(tiffStart + ifdOffset);
  for (let j = 0; j < numEntries; j++) {
    const entry = tiffStart + ifdOffset + 2 + j * 12;
    if (entry + 12 > buf.length) break;
    if (readU16(entry) === 270) {
      const count = readU32(entry + 4);
      const valOffset = count <= 4 ? entry + 8 : tiffStart + readU32(entry + 8);
      if (valOffset + count > buf.length) break;
      const raw = buf.subarray(valOffset, valOffset + count);
      const end = raw.indexOf(0);
      return (end >= 0 ? raw.subarray(0, end) : raw).toString("utf-8");
    }
  }
  return "";
}

/**
 * 画像から ImageDescription (tag 270) を抽出する（TIFF / JPEG EXIF 両対応）
 */
function extractImageDescription(buf: Buffer): string {
  if (buf.length < 8) return "";

  // TIFF ファイル: 先頭が "II" (0x4949) or "MM" (0x4D4D) + magic 42
  const bom = buf.readUInt16BE(0);
  if (bom === 0x4949 || bom === 0x4D4D) {
    const magic = bom === 0x4949 ? buf.readUInt16LE(2) : buf.readUInt16BE(2);
    if (magic === 42) {
      return extractDescriptionFromTiffIFD(buf, 0);
    }
  }

  // JPEG EXIF: APP1 セグメントから TIFF IFD を探す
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
      const result = extractDescriptionFromTiffIFD(buf, i + 10);
      if (result) return result;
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

  const avifBuffer = await sharp(req.body).resize({ width: 640, withoutEnlargement: true }).avif({ quality: 50 }).toBuffer();

  const filePath = path.resolve(UPLOAD_PATH, `./images/${imageId}.${EXTENSION}`);
  await fs.mkdir(path.resolve(UPLOAD_PATH, "images"), { recursive: true });
  await fs.writeFile(filePath, avifBuffer);

  return res.status(200).type("application/json").send({ id: imageId, alt });
});
