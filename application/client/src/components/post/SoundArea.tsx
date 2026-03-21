import { SoundPlayer } from "@web-speed-hackathon-2026/client/src/components/foundation/SoundPlayer";

interface Props {
  sound: Models.Sound;
}

const SoundArea = ({ sound }: Props) => {
  return (
    <div
      className="border-cax-border relative h-full w-full overflow-hidden rounded-lg border"
      data-sound-area
    >
      <SoundPlayer sound={sound} />
    </div>
  );
};

export { SoundArea };
export default SoundArea;
