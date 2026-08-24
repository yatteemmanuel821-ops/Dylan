import {
  index,
  int,
  mysqlEnum,
  mysqlTable,
  primaryKey,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

/** Utilisateur du socle d’authentification de la plateforme. */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/** Compte de messagerie identifié par son numéro de téléphone. */
export const chatProfiles = mysqlTable("chat_profiles", {
  id: varchar("id", { length: 36 }).primaryKey(),
  phone: varchar("phone", { length: 32 }).notNull().unique(),
  displayName: varchar("displayName", { length: 80 }).notNull(),
  avatarUrl: text("avatarUrl"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

/** Conteneur d’une discussion directe entre deux profils. */
export const chatConversations = mysqlTable("chat_conversations", {
  id: varchar("id", { length: 36 }).primaryKey(),
  type: mysqlEnum("type", ["direct"]).default("direct").notNull(),
  lastMessagePreview: varchar("lastMessagePreview", { length: 280 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

/** Participation d’un profil à une conversation. */
export const chatConversationMembers = mysqlTable(
  "chat_conversation_members",
  {
    conversationId: varchar("conversationId", { length: 36 }).notNull(),
    profileId: varchar("profileId", { length: 36 }).notNull(),
    joinedAt: timestamp("joinedAt").defaultNow().notNull(),
  },
  table => [
    primaryKey({ columns: [table.conversationId, table.profileId] }),
    index("member_profile_idx").on(table.profileId),
  ],
);

/** Chaque message pointe vers un média S3 lorsqu’il contient une image ou un vocal. */
export const chatMessages = mysqlTable(
  "chat_messages",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    conversationId: varchar("conversationId", { length: 36 }).notNull(),
    senderId: varchar("senderId", { length: 36 }).notNull(),
    type: mysqlEnum("type", ["text", "image", "audio"]).notNull(),
    content: text("content"),
    mediaUrl: text("mediaUrl"),
    mediaMime: varchar("mediaMime", { length: 128 }),
    transcript: text("transcript"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    readAt: timestamp("readAt"),
  },
  table => [
    index("message_conversation_created_idx").on(table.conversationId, table.createdAt),
    index("message_sender_idx").on(table.senderId),
  ],
);

/** Publication éphémère visible pendant 24 heures. */
export const chatStatuses = mysqlTable(
  "chat_statuses",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    profileId: varchar("profileId", { length: 36 }).notNull(),
    type: mysqlEnum("type", ["text", "image"]).notNull(),
    content: text("content"),
    mediaUrl: text("mediaUrl"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    expiresAt: timestamp("expiresAt").notNull(),
  },
  table => [index("status_expires_idx").on(table.expiresAt)],
);

export type ChatProfile = typeof chatProfiles.$inferSelect;
export type ChatMessage = typeof chatMessages.$inferSelect;
