import { AspectRatioBox } from "@web-speed-hackathon-2026/client/src/components/foundation/AspectRatioBox";

interface Props {
  src: string;
}

/**
 * GIF動画を表示します。
 */
export const PausableMovie = ({ src }: Props) => {
  return (
    <AspectRatioBox aspectHeight={1} aspectWidth={1}>
      <video autoPlay loop muted playsInline className="h-full w-full object-cover" src={src} />
    </AspectRatioBox>
  );
};
