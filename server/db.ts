import { and, desc, eq, gt, inArray, isNull, ne } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  chatConversationMembers,
  chatConversations,
  chatMessages,
  chatProfiles,
  chatStatuses,
  type InsertUser,
  users,
} from "../drizzle/schema";
import { decodeMediaData, initials, makeId, messagePreview, normalisePhone } from "./messaging";
import { storageGetSignedUrl, storagePut } from "./storage";
import { transcribeAudio } from "./_core/voiceTranscription";

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) _db = drizzle(process.env.DATABASE_URL);
  return _db;
}

/** Maintient l’authentification native du socle, indépendante du compte de messagerie. */
export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) return;
  const values: InsertUser = { openId: user.openId, lastSignedIn: user.lastSignedIn ?? new Date() };
  const updateSet: Record<string, unknown> = { lastSignedIn: values.lastSignedIn };
  (["name", "email", "loginMethod"] as const).forEach(field => {
    if (user[field] !== undefined) {
      values[field] = user[field] ?? null;
      updateSet[field] = user[field] ?? null;
    }
  });
  if (user.role !== undefined) {
    values.role = user.role;
    updateSet.role = user.role;
  }
  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  return (await db.select().from(users).where(eq(users.openId, openId)).limit(1))[0];
}

async function requireDb() {
  const db = await getDb();
  if (!db) throw new Error("La base de données est temporairement indisponible.");
  return db;
}

async function requireMembership(profileId: string, conversationId: string) {
  const db = await requireDb();
  const membership = await db
    .select({ profileId: chatConversationMembers.profileId })
    .from(chatConversationMembers)
    .where(and(eq(chatConversationMembers.profileId, profileId), eq(chatConversationMembers.conversationId, conversationId)))
    .limit(1);
  if (!membership[0]) throw new Error("Cette conversation n’est pas accessible.");
  return db;
}

export async function registerProfile(phone: string, displayName: string) {
  const db = await requireDb();
  const normalizedPhone = normalisePhone(phone);
  if (normalizedPhone.replace(/\D/g, "").length < 7) throw new Error("Veuillez saisir un numéro de téléphone valide.");

  const existing = await db.select().from(chatProfiles).where(eq(chatProfiles.phone, normalizedPhone)).limit(1);
  if (existing[0]) {
    if (displayName.trim() && existing[0].displayName !== displayName.trim().slice(0, 80)) {
      await db.update(chatProfiles).set({ displayName: displayName.trim().slice(0, 80) }).where(eq(chatProfiles.id, existing[0].id));
      return { ...existing[0], displayName: displayName.trim().slice(0, 80) };
    }
    return existing[0];
  }

  const profile = {
    id: makeId(),
    phone: normalizedPhone,
    displayName: (displayName.trim() || `Utilisateur ${initials(normalizedPhone)}`).slice(0, 80),
  };
  await db.insert(chatProfiles).values(profile);
  return (await db.select().from(chatProfiles).where(eq(chatProfiles.id, profile.id)).limit(1))[0]!;
}

export async function getProfile(profileId: string) {
  const db = await requireDb();
  return (await db.select().from(chatProfiles).where(eq(chatProfiles.id, profileId)).limit(1))[0] ?? null;
}

export async function updateProfileAvatar(profileId: string, mediaData: string) {
  const db = await requireDb();
  const profile = await getProfile(profileId);
  if (!profile) throw new Error("Votre profil est introuvable.");
  const media = await storeMedia(profileId, "image", mediaData);
  await db.update(chatProfiles).set({ avatarUrl: media.url }).where(eq(chatProfiles.id, profileId));
  return (await db.select().from(chatProfiles).where(eq(chatProfiles.id, profileId)).limit(1))[0]!;
}

export async function createDirectConversation(
  profileId: string,
  contactPhone: string,
  contactName: string,
) {
  const db = await requireDb();
  const owner = await getProfile(profileId);
  if (!owner) throw new Error("Votre session est introuvable. Veuillez vous reconnecter.");
  const normalizedPhone = normalisePhone(contactPhone);
  if (normalizedPhone === owner.phone) throw new Error("Vous ne pouvez pas démarrer une discussion avec votre propre numéro.");

  let contact = (await db.select().from(chatProfiles).where(eq(chatProfiles.phone, normalizedPhone)).limit(1))[0];
  if (!contact) contact = await registerProfile(normalizedPhone, contactName || "Nouveau contact");

  const ownMemberships = await db
    .select({ conversationId: chatConversationMembers.conversationId })
    .from(chatConversationMembers)
    .where(eq(chatConversationMembers.profileId, profileId));
  const ids = ownMemberships.map(row => row.conversationId);
  if (ids.length) {
    const candidates = await db.select().from(chatConversations).where(inArray(chatConversations.id, ids));
    for (const candidate of candidates) {
      const members = await db
        .select({ profileId: chatConversationMembers.profileId })
        .from(chatConversationMembers)
        .where(eq(chatConversationMembers.conversationId, candidate.id));
      if (members.length === 2 && members.some(member => member.profileId === contact.id)) {
        return { conversation: candidate, contact };
      }
    }
  }

  const conversation = { id: makeId(), type: "direct" as const };
  await db.insert(chatConversations).values(conversation);
  await db.insert(chatConversationMembers).values([
    { conversationId: conversation.id, profileId },
    { conversationId: conversation.id, profileId: contact.id },
  ]);
  const saved = (await db.select().from(chatConversations).where(eq(chatConversations.id, conversation.id)).limit(1))[0]!;
  return { conversation: saved, contact };
}

export async function listConversations(profileId: string) {
  const db = await requireDb();
  const memberships = await db
    .select({ conversationId: chatConversationMembers.conversationId })
    .from(chatConversationMembers)
    .where(eq(chatConversationMembers.profileId, profileId));
  const ids = memberships.map(row => row.conversationId);
  if (!ids.length) return [];

  const conversations = await db.select().from(chatConversations).where(inArray(chatConversations.id, ids)).orderBy(desc(chatConversations.updatedAt));
  const allMembers = await db.select().from(chatConversationMembers).where(inArray(chatConversationMembers.conversationId, ids));
  const otherIds = Array.from(new Set(allMembers.filter(member => member.profileId !== profileId).map(member => member.profileId)));
  const profiles = otherIds.length ? await db.select().from(chatProfiles).where(inArray(chatProfiles.id, otherIds)) : [];
  const profileById = new Map(profiles.map(profile => [profile.id, profile]));

  return Promise.all(conversations.map(async conversation => {
    const other = allMembers.find(member => member.conversationId === conversation.id && member.profileId !== profileId);
    const contact = other ? profileById.get(other.profileId) : undefined;
    const latestMessage = (await db
      .select({ id: chatMessages.id, senderId: chatMessages.senderId, createdAt: chatMessages.createdAt })
      .from(chatMessages)
      .where(eq(chatMessages.conversationId, conversation.id))
      .orderBy(desc(chatMessages.createdAt))
      .limit(1))[0] ?? null;
    return { ...conversation, contact: contact ?? null, latestMessage };
  }));
}

export async function listMessages(profileId: string, conversationId: string) {
  const db = await requireMembership(profileId, conversationId);
  return db
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.conversationId, conversationId))
    .orderBy(chatMessages.createdAt);
}

async function storeMedia(profileId: string, kind: "image" | "audio", dataUrl: string) {
  const decoded = decodeMediaData(dataUrl, kind);
  const extension = decoded.mimeType.split("/")[1].replace("x-wav", "wav");
  return storagePut(
    `chat/${profileId}/${kind}_${decoded.digest}.${extension}`,
    decoded.bytes,
    decoded.mimeType,
  );
}

export async function sendMessage(input: {
  profileId: string;
  conversationId: string;
  type: "text" | "image" | "audio";
  content?: string;
  mediaData?: string;
  requestTranscription?: boolean;
}) {
  const db = await requireMembership(input.profileId, input.conversationId);
  const cleanContent = input.content?.trim().slice(0, 4000) || null;
  if (input.type === "text" && !cleanContent) throw new Error("Un message texte ne peut pas être vide.");
  if (input.type !== "text" && !input.mediaData) throw new Error("Le média est requis.");

  let mediaUrl: string | null = null;
  let mediaMime: string | null = null;
  let transcript: string | null = null;
  if (input.type !== "text" && input.mediaData) {
    const media = await storeMedia(input.profileId, input.type, input.mediaData);
    mediaUrl = media.url;
    const decoded = decodeMediaData(input.mediaData, input.type);
    mediaMime = decoded.mimeType;
    if (input.type === "audio" && input.requestTranscription) {
      try {
        const audioUrl = await storageGetSignedUrl(media.key);
        const result = await transcribeAudio({ audioUrl, language: "fr", prompt: "Transcription d’un message vocal de messagerie." });
        transcript = "text" in result ? result.text?.trim() || "Transcription indisponible pour ce message." : "Transcription indisponible pour ce message.";
      } catch (error) {
        console.warn("[Chat] Transcription indisponible", error);
        transcript = "Transcription indisponible pour ce message.";
      }
    }
  }

  const message = {
    id: makeId(),
    conversationId: input.conversationId,
    senderId: input.profileId,
    type: input.type,
    content: cleanContent,
    mediaUrl,
    mediaMime,
    transcript,
  };
  await db.insert(chatMessages).values(message);
  await db
    .update(chatConversations)
    .set({ lastMessagePreview: messagePreview(input.type, cleanContent), updatedAt: new Date() })
    .where(eq(chatConversations.id, input.conversationId));
  return (await db.select().from(chatMessages).where(eq(chatMessages.id, message.id)).limit(1))[0]!;
}

export function receivedUnreadCondition(profileId: string, conversationId: string) {
  return and(
    eq(chatMessages.conversationId, conversationId),
    ne(chatMessages.senderId, profileId),
    isNull(chatMessages.readAt),
  );
}

export async function markConversationRead(profileId: string, conversationId: string) {
  const db = await requireMembership(profileId, conversationId);
  await db
    .update(chatMessages)
    .set({ readAt: new Date() })
    .where(receivedUnreadCondition(profileId, conversationId));
  return { success: true } as const;
}

export async function createStatus(input: {
  profileId: string;
  type: "text" | "image";
  content?: string;
  mediaData?: string;
}) {
  const db = await requireDb();
  const content = input.content?.trim().slice(0, 600) || null;
  if (input.type === "text" && !content) throw new Error("Le texte du statut est requis.");
  if (input.type === "image" && !input.mediaData) throw new Error("L’image du statut est requise.");
  const mediaUrl = input.type === "image" && input.mediaData ? (await storeMedia(input.profileId, "image", input.mediaData)).url : null;
  const status = {
    id: makeId(),
    profileId: input.profileId,
    type: input.type,
    content,
    mediaUrl,
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  };
  await db.insert(chatStatuses).values(status);
  return (await db.select().from(chatStatuses).where(eq(chatStatuses.id, status.id)).limit(1))[0]!;
}

export async function listStatuses(profileId: string) {
  const db = await requireDb();
  const active = await db
    .select({ status: chatStatuses, profile: chatProfiles })
    .from(chatStatuses)
    .innerJoin(chatProfiles, eq(chatStatuses.profileId, chatProfiles.id))
    .where(gt(chatStatuses.expiresAt, new Date()))
    .orderBy(desc(chatStatuses.createdAt));
  return active.filter(row => row.status.profileId !== profileId);
}
