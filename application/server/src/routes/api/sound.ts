import { promises as fs } from "fs";
import path from "path";

import { Router } from "express";
import { fileTypeFromBuffer } from "file-type";
import httpErrors from "http-errors";
import { v4 as uuidv4 } from "uuid";

import { Sound } from "@web-speed-hackathon-2026/server/src/models";
import { UPLOAD_PATH } from "@web-speed-hackathon-2026/server/src/paths";
import { extractMetadataFromSound } from "@web-speed-hackathon-2026/server/src/utils/extract_metadata_from_sound";
import { computeSoundPeaks } from "@web-speed-hackathon-2026/server/src/utils/compute_sound_peaks";

const ALLOWED_EXTENSIONS = ["mp3", "wav", "ogg", "webm"];

export const soundRouter = Router();

soundRouter.post("/sounds", async (req, res) => {
  if (req.session.userId === undefined) {
    throw new httpErrors.Unauthorized();
  }
  if (Buffer.isBuffer(req.body) === false) {
    throw new httpErrors.BadRequest();
  }

  const type = await fileTypeFromBuffer(req.body);
  if (type === undefined || !ALLOWED_EXTENSIONS.includes(type.ext)) {
    throw new httpErrors.BadRequest("Invalid file type");
  }

  const soundId = uuidv4();

  // Run metadata extraction and peaks computation in parallel
  const [{ artist, title }, peaks] = await Promise.all([
    extractMetadataFromSound(req.body),
    computeSoundPeaks(req.body),
  ]);

  // Write sound file and peaks file in parallel
  const soundsDir = path.resolve(UPLOAD_PATH, "sounds");
  const peaksDir = path.resolve(UPLOAD_PATH, "sounds/peaks");
  await Promise.all([
    fs.mkdir(soundsDir, { recursive: true }).then(() =>
      fs.writeFile(path.resolve(soundsDir, `${soundId}.${type.ext}`), req.body),
    ),
    fs.mkdir(peaksDir, { recursive: true }).then(() =>
      fs.writeFile(path.join(peaksDir, `${soundId}.json`), JSON.stringify(peaks)),
    ),
  ]);

  await Sound.create({
    id: soundId,
    title: title ?? "Unknown",
    artist: artist ?? "Unknown",
  });

  return res.status(200).type("application/json").send({ artist, id: soundId, title });
});
