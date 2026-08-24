import { describe, expect, it } from "vitest";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { receivedUnreadCondition } from "./db";
import { canMarkMessageRead, decodeMediaData, messagePreview, normalisePhone } from "./messaging";

describe("outils de messagerie", () => {
  it("normalise les numéros pour éviter les doublons", () => {
    expect(normalisePhone("00 225 07 12 34 56 78")).toBe("+2250712345678");
  });

  it("génère une prévisualisation adaptée au type de message", () => {
    expect(messagePreview("image")).toBe("📷 Photo");
    expect(messagePreview("audio")).toBe("🎙️ Message vocal");
    expect(messagePreview("text", "Bonjour")).toBe("Bonjour");
  });

  it("accepte un média image encodé et expose ses octets", () => {
    const media = decodeMediaData("data:image/png;base64,aGVsbG8=", "image");
    expect(media.mimeType).toBe("image/png");
    expect(media.bytes.toString()).toBe("hello");
  });

  it("refuse un format média non autorisé", () => {
    expect(() => decodeMediaData("data:application/pdf;base64,aGVsbG8=", "image")).toThrow(
      "n’est pas pris en charge",
    );
  });

  it("ne marque comme lus que les messages reçus", () => {
    expect(canMarkMessageRead("contact-id", "mon-id")).toBe(true);
    expect(canMarkMessageRead("mon-id", "mon-id")).toBe(false);
  });

  it("rend la condition SQL de lecture en excluant les messages de l’émetteur courant", () => {
    const query = new MySqlDialect().sqlToQuery(receivedUnreadCondition("lecteur-id", "conversation-id"));
    expect(query.sql).toContain("`chat_messages`.`conversationId` = ?");
    expect(query.sql).toContain("`chat_messages`.`senderId` <> ?");
    expect(query.sql).toContain("`chat_messages`.`readAt` is null");
    expect(query.params).toEqual(["conversation-id", "lecteur-id"]);
  });
});
