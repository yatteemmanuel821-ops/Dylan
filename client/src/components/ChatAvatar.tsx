import { cn } from "@/lib/utils";

type ChatAvatarProps = {
  name: string;
  src?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
};

const palette = ["#d6a58f", "#88aaa8", "#9aa9d7", "#c39bbd", "#c3ae7a", "#84af91"];

export function ChatAvatar({ name, src, size = "md", className }: ChatAvatarProps) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0])
    .join("")
    .toUpperCase();
  const colour = palette[name.split("").reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % palette.length];
  const dimensions = { sm: "size-9 text-[11px]", md: "size-11 text-sm", lg: "size-14 text-lg" }[size];
  return (
    <div
      aria-label={`Avatar de ${name}`}
      className={cn("grid shrink-0 place-items-center rounded-full font-semibold tracking-wide text-white shadow-sm", dimensions, className)}
      style={{ backgroundColor: colour }}
    >
      {src ? <img src={src} alt="" className="size-full rounded-full object-cover" /> : initials || "MC"}
    </div>
  );
}
