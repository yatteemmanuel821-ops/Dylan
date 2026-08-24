import { z } from "zod";
import { COOKIE_NAME } from "../shared/const";
import {
  createDirectConversation,
  createStatus,
  getProfile,
  listConversations,
  listMessages,
  listStatuses,
  markConversationRead,
  registerProfile,
  sendMessage,
  updateProfileAvatar,
} from "./db";
import { systemRouter } from "./_core/systemRouter";
import { getSessionCookieOptions } from "./_core/cookies";
import { publicProcedure, router } from "./_core/trpc";

const profileInput = z.object({ profileId: z.string().uuid() });
const mediaData = z.string().max(20_000_000).optional();

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      ctx.res.clearCookie(COOKIE_NAME, { ...getSessionCookieOptions(ctx.req), maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  profile: router({
    register: publicProcedure
      .input(z.object({ phone: z.string().min(7).max(32), displayName: z.string().min(1).max(80) }))
      .mutation(({ input }) => registerProfile(input.phone, input.displayName)),
    get: publicProcedure.input(profileInput).query(({ input }) => getProfile(input.profileId)),
    updateAvatar: publicProcedure
      .input(profileInput.extend({ mediaData: z.string().max(12_000_000) }))
      .mutation(({ input }) => updateProfileAvatar(input.profileId, input.mediaData)),
  }),
  conversation: router({
    list: publicProcedure.input(profileInput).query(({ input }) => listConversations(input.profileId)),
    createDirect: publicProcedure
      .input(profileInput.extend({ contactPhone: z.string().min(7).max(32), contactName: z.string().max(80).optional() }))
      .mutation(({ input }) => createDirectConversation(input.profileId, input.contactPhone, input.contactName || "Nouveau contact")),
  }),
  message: router({
    list: publicProcedure
      .input(profileInput.extend({ conversationId: z.string().uuid() }))
      .query(({ input }) => listMessages(input.profileId, input.conversationId)),
    send: publicProcedure
      .input(profileInput.extend({
        conversationId: z.string().uuid(),
        type: z.enum(["text", "image", "audio"]),
        content: z.string().max(4000).optional(),
        mediaData,
        requestTranscription: z.boolean().optional(),
      }))
      .mutation(({ input }) => sendMessage(input)),
    markRead: publicProcedure
      .input(profileInput.extend({ conversationId: z.string().uuid() }))
      .mutation(({ input }) => markConversationRead(input.profileId, input.conversationId)),
  }),
  status: router({
    list: publicProcedure.input(profileInput).query(({ input }) => listStatuses(input.profileId)),
    create: publicProcedure
      .input(profileInput.extend({ type: z.enum(["text", "image"]), content: z.string().max(600).optional(), mediaData }))
      .mutation(({ input }) => createStatus(input)),
  }),
});

export type AppRouter = typeof appRouter;
