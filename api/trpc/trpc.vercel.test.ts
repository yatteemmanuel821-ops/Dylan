import { createServer } from "node:http";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("../../server/db", async importOriginal => {
  const actual = await importOriginal<typeof import("../../server/db")>();
  return {
    ...actual,
    registerProfile: vi.fn().mockResolvedValue({
      id: "2d7f6485-b7ec-4c2d-9e70-7a14f6e27005",
      phone: "+2250700000000",
      displayName: "Diagnostic Vercel",
      avatarUrl: null,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    }),
  };
});

import handler from "./[...trpc]";

let server: ReturnType<typeof createServer> | undefined;

afterAll(async () => {
  await new Promise<void>(resolve => server?.close(() => resolve()) ?? resolve());
});

describe("fonction Vercel tRPC", () => {
  it("retourne du JSON pour une procédure publique au lieu du fallback HTML", async () => {
    server = createServer(handler);
    await new Promise<void>(resolve => server?.listen(0, "127.0.0.1", () => resolve()));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Le serveur de test n’a pas démarré.");

    const response = await fetch(
      `http://127.0.0.1:${address.port}/api/trpc/auth.me?batch=1&input=${encodeURIComponent('{"0":{"json":null}}')}`,
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(await response.json()).toBeInstanceOf(Array);
  });

  it("accepte POST /api/trpc/profile.register et retourne du JSON", async () => {
    const response = await fetch(
      `http://127.0.0.1:${(server.address() as { port: number }).port}/api/trpc/profile.register?batch=1`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          0: { json: { phone: "2250700000000", displayName: "Diagnostic Vercel" } },
        }),
      },
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    const payload = (await response.json()) as Array<{ result?: { data?: { json?: { displayName?: string } } } }>;
    expect(payload[0]?.result?.data?.json?.displayName).toBe("Diagnostic Vercel");
  });
});
