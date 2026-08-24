import { createHTTPHandler } from "@trpc/server/adapters/standalone";
import type { IncomingMessage, ServerResponse } from "node:http";
import { appRouter } from "../../server/routers";
import { createContext } from "../../server/_core/context";

/**
 * Entrée serverless Vercel pour toutes les procédures tRPC.
 * La plateforme route /api/trpc/<procédure> vers ce fichier sans démarrer
 * le serveur Express utilisé en développement et sur Manus.
 */
const trpcHandler = createHTTPHandler({
  router: appRouter,
  basePath: "/api/trpc/",
  createContext: options => createContext(options as Parameters<typeof createContext>[0]),
});

export default function handler(req: IncomingMessage, res: ServerResponse) {
  // Les mutations de messagerie ne doivent jamais être mises en cache par le CDN.
  res.setHeader("Cache-Control", "no-store");
  return trpcHandler(req, res);
}
