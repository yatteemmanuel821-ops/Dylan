import { createHash, randomUUID } from "crypto";

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_AUDIO_BYTES = 14 * 1024 * 1024;

export type SupportedMediaKind = "image" | "audio";

export function makeId() {
  return randomUUID();
}

export function normalisePhone(phone: string) {
  return phone.replace(/[^\d+]/g, "").replace(/^00/, "+");
}

export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase() ?? "")
    .join("") || "MC";
}

export function messagePreview(type: "text" | "image" | "audio", content?: string | null) {
  if (type === "image") return "📷 Photo";
  if (type === "audio") return "🎙️ Message vocal";
  return (content || "Message").slice(0, 280);
}

export function canMarkMessageRead(senderId: string, readerId: string) {
  return senderId !== readerId;
}

export function decodeMediaData(dataUrl: string, kind: SupportedMediaKind) {
  const match = dataUrl.match(/^data:([^;]+)(?:;[^;]+)*;base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) throw new Error("Le format du média est invalide.");

  const [, mimeType, encoded] = match;
  const accepted = kind === "image" ? /^image\/(jpeg|png|webp|gif)$/ : /^audio\/(webm|ogg|mpeg|mp3|wav|x-wav|mp4|m4a)$/;
  if (!accepted.test(mimeType)) throw new Error("Ce type de fichier n’est pas pris en charge.");

  const bytes = Buffer.from(encoded.replace(/\s/g, ""), "base64");
  const limit = kind === "image" ? MAX_IMAGE_BYTES : MAX_AUDIO_BYTES;
  if (bytes.length === 0 || bytes.length > limit) {
    throw new Error(`Le fichier dépasse la limite autorisée de ${Math.round(limit / 1024 / 1024)} Mo.`);
  }

  const digest = createHash("sha256").update(bytes).digest("hex").slice(0, 12);
  return { bytes, mimeType, digest };
}
