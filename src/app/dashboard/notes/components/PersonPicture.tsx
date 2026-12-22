import AvatarPlaceholder from "@/components/AvatarPlaceholder";

/** A small round picture of someone on a note, ringed in their cursor's colour while they have it open */
export default function PersonPicture({
  picture,
  color,
  size = 32,
}: {
  picture?: string | null;
  color?: string;
  size?: number;
}) {
  return (
    <span
      className="block shrink-0 overflow-hidden rounded-full bg-gray-200 dark:bg-[#2a2a2a]"
      style={{ width: size, height: size, ...(color ? { border: `2px solid ${color}` } : {}) }}
    >
      {picture ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={picture} alt="" className="h-full w-full object-cover" />
      ) : (
        <AvatarPlaceholder />
      )}
    </span>
  );
}
