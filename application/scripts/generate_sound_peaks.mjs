import { readdir, readFile, writeFile, mkdir } from "fs/promises";
import path from "path";
import decode from "audio-decode";

const SOUNDS_DIR = path.resolve("public/sounds");
const PEAKS_DIR = path.resolve("public/sounds/peaks");

async function computePeaks(buffer) {
  const audioBuffer = await decode(buffer);
  const leftData = audioBuffer.channelData[0];
  const rightData = audioBuffer.channelData.length > 1 ? audioBuffer.channelData[1] : leftData;

  const length = leftData.length;
  const chunkSize = Math.ceil(length / 100);
  const peaks = [];
  for (let i = 0; i < length; i += chunkSize) {
    const end = Math.min(i + chunkSize, length);
    let sum = 0;
    for (let j = i; j < end; j++) {
      sum += (Math.abs(leftData[j]) + Math.abs(rightData[j])) / 2;
    }
    peaks.push(sum / (end - i));
  }
  const max = Math.max(...peaks, 0);
  return { max, peaks };
}

async function main() {
  await mkdir(PEAKS_DIR, { recursive: true });

  const files = (await readdir(SOUNDS_DIR)).filter((f) => f.endsWith(".mp3"));
  console.log(`Processing ${files.length} sound files...`);

  for (const file of files) {
    const id = path.basename(file, ".mp3");
    const mp3 = await readFile(path.join(SOUNDS_DIR, file));
    const peaks = await computePeaks(mp3);
    await writeFile(path.join(PEAKS_DIR, `${id}.json`), JSON.stringify(peaks));
    console.log(`  ${id}: ${peaks.peaks.length} peaks`);
  }

  console.log("Done.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
