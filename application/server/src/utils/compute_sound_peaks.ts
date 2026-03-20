import decode from "audio-decode";

export async function computeSoundPeaks(buffer: Buffer): Promise<{ max: number; peaks: number[] }> {
  const audioBuffer = await decode(buffer);
  const leftData = audioBuffer.channelData[0]!;
  const rightData = audioBuffer.channelData.length > 1 ? audioBuffer.channelData[1]! : leftData;

  const length = leftData.length;
  const chunkSize = Math.ceil(length / 100);
  const peaks: number[] = [];
  for (let i = 0; i < length; i += chunkSize) {
    const end = Math.min(i + chunkSize, length);
    let sum = 0;
    for (let j = i; j < end; j++) {
      sum += (Math.abs(leftData[j]!) + Math.abs(rightData[j]!)) / 2;
    }
    peaks.push(sum / (end - i));
  }
  const max = Math.max(...peaks, 0);
  return { max, peaks };
}
