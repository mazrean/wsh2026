import { useMemo } from "react";

interface Props {
  peaksData: { max: number; peaks: number[] };
}

export const SoundWaveSVG = ({ peaksData: { max, peaks } }: Props) => {
  const pathD = useMemo(() => {
    const commands: string[] = [];
    for (let i = 0; i < peaks.length; i++) {
      const ratio = peaks[i]! / max;
      const x = i;
      const y = 1 - ratio;
      const h = ratio;
      commands.push(`M${x},${y}v${h}h1v${-h}Z`);
    }
    return commands.join("");
  }, [max, peaks]);

  return (
    <svg className="h-full w-full" preserveAspectRatio="none" viewBox="0 0 100 1">
      <path d={pathD} fill="var(--color-cax-accent)" />
    </svg>
  );
};
