import { ChatAvatar } from "@/components/ChatAvatar";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import {
  ArrowLeft,
  Bell,
  BellRing,
  Check,
  CheckCheck,
  ChevronLeft,
  CirclePlus,
  ImagePlus,
  LockKeyhole,
  LogOut,
  MessageCircleMore,
  Mic,
  MoreVertical,
  Paperclip,
  Phone,
  Search,
  SendHorizonal,
  Smile,
  UserPlus,
  Video,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

type Session = { id: string; phone: string; displayName: string; avatarUrl?: string | null };
type Panel = "none" | "new-chat" | "statuses" | "account" | "compose-status";

const EMPTY_PROFILE = "00000000-0000-4000-8000-000000000000";
const EMOJIS = ["😀", "😂", "😍", "🙏", "👍", "❤️", "🎉", "🔥", "😢", "👋"];

function formatTime(value?: Date | string | null) {
  if (!value) return "";
  return new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}

function formatStatusTime(value?: Date | string | null) {
  if (!value) return "";
  const date = new Date(value);
  const delta = Date.now() - date.getTime();
  if (delta < 60 * 60 * 1000) return `il y a ${Math.max(1, Math.floor(delta / 60000))} min`;
  if (delta < 24 * 60 * 60 * 1000) return `il y a ${Math.floor(delta / 3600000)} h`;
  return "hier";
}

function readLocalSession(): Session | null {
  try {
    const stored = localStorage.getItem("manouche-chat-session");
    return stored ? (JSON.parse(stored) as Session) : null;
  } catch {
    return null;
  }
}

function dataUrlFromFile(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Lecture du fichier impossible."));
    reader.readAsDataURL(file);
  });
}

function LoginScreen({ onSession }: { onSession: (session: Session) => void }) {
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const register = trpc.profile.register.useMutation({
    onSuccess: profile => {
      const session = { id: profile.id, phone: profile.phone, displayName: profile.displayName, avatarUrl: profile.avatarUrl };
      localStorage.setItem("manouche-chat-session", JSON.stringify(session));
      onSession(session);
    },
    onError: error => toast.error(error.message),
  });

  return (
    <main className="login-canvas min-h-svh px-4 py-6 sm:grid sm:place-items-center sm:p-8">
      <section className="mx-auto flex min-h-[calc(100svh-3rem)] w-full max-w-[440px] flex-col rounded-[28px] bg-white p-7 shadow-[0_20px_60px_rgba(21,52,47,.12)] sm:min-h-0 sm:p-10">
        <div className="mb-auto flex items-center gap-3 text-[#075e54]">
          <div className="grid size-11 place-items-center rounded-2xl bg-[#00a884] text-lg font-bold text-white shadow-sm">M</div>
          <span className="text-[15px] font-bold tracking-[.13em]">MANOUCHE CHAT</span>
        </div>
        <div className="py-10">
          <div className="mb-7 grid size-16 place-items-center rounded-full bg-[#e8f5f1] text-[#00a884]">
            <LockKeyhole className="size-7" />
          </div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[.16em] text-[#00a884]">Bienvenue</p>
          <h1 className="text-3xl font-semibold tracking-tight text-[#182b28]">Entrez dans la conversation.</h1>
          <p className="mt-3 max-w-sm text-sm leading-6 text-[#64736f]">Votre numéro vous identifie sur MANOUCHE CHAT. Aucun mot de passe à mémoriser.</p>
          <form
            className="mt-8 space-y-4"
            onSubmit={event => {
              event.preventDefault();
              register.mutate({ phone, displayName: name });
            }}
          >
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-[#263633]">Votre nom</span>
              <input value={name} onChange={event => setName(event.target.value)} placeholder="Ex. Aïcha Koné" required maxLength={80} className="login-input" />
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-[#263633]">Numéro de téléphone</span>
              <div className="flex rounded-xl border border-[#d8e1de] bg-[#fbfdfc] focus-within:border-[#00a884] focus-within:ring-4 focus-within:ring-[#00a884]/10">
                <span className="flex items-center pl-4 text-sm text-[#64736f]">+</span>
                <input value={phone} onChange={event => setPhone(event.target.value)} placeholder="225 07 12 34 56 78" type="tel" required className="login-input border-0 bg-transparent focus:ring-0" />
              </div>
            </label>
            <button disabled={register.isPending} type="submit" className="primary-action mt-2 w-full">
              {register.isPending ? "Connexion…" : "Continuer"}
              <ArrowLeft className="size-4 rotate-180" />
            </button>
          </form>
        </div>
        <p className="text-center text-xs leading-5 text-[#7a8985]">En continuant, vous acceptez une expérience de messagerie sécurisée et respectueuse.</p>
      </section>
    </main>
  );
}

export default function Home() {
  const [session, setSession] = useState<Session | null>(() => (typeof window === "undefined" ? null : readLocalSession()));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>("none");
  const [draft, setDraft] = useState("");
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [transcribeVoice, setTranscribeVoice] = useState(true);
  const [statusText, setStatusText] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const imageInput = useRef<HTMLInputElement>(null);
  const avatarInput = useRef<HTMLInputElement>(null);
  const statusImageInput = useRef<HTMLInputElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const knownConversationMessages = useRef(new Set<string>());
  const profileId = session?.id ?? EMPTY_PROFILE;
  const queryInput = useMemo(() => ({ profileId }), [profileId]);
  const utils = trpc.useUtils();

  const conversations = trpc.conversation.list.useQuery(queryInput, { enabled: Boolean(session), refetchInterval: 2500 });
  const messages = trpc.message.list.useQuery(
    { profileId, conversationId: selectedId ?? EMPTY_PROFILE },
    { enabled: Boolean(session && selectedId), refetchInterval: 1800 },
  );
  const statuses = trpc.status.list.useQuery(queryInput, { enabled: Boolean(session), refetchInterval: 8000 });
  const myProfile = trpc.profile.get.useQuery(queryInput, { enabled: Boolean(session) });

  const createConversation = trpc.conversation.createDirect.useMutation({
    onSuccess: async result => {
      await utils.conversation.list.invalidate();
      setSelectedId(result.conversation.id);
      setPanel("none");
      setContactName("");
      setContactPhone("");
    },
    onError: error => toast.error(error.message),
  });
  const send = trpc.message.send.useMutation({
    onSuccess: async () => {
      setDraft("");
      setEmojiOpen(false);
      await Promise.all([utils.message.list.invalidate(), utils.conversation.list.invalidate()]);
    },
    onError: error => toast.error(error.message),
  });
  const markRead = trpc.message.markRead.useMutation();
  const createStatus = trpc.status.create.useMutation({
    onSuccess: async () => {
      setStatusText("");
      setPanel("none");
      toast.success("Votre statut restera visible pendant 24 heures.");
      await statuses.refetch();
    },
    onError: error => toast.error(error.message),
  });

  const updateAvatar = trpc.profile.updateAvatar.useMutation({
    onSuccess: profile => {
      const nextSession = { id: profile.id, phone: profile.phone, displayName: profile.displayName, avatarUrl: profile.avatarUrl };
      localStorage.setItem("manouche-chat-session", JSON.stringify(nextSession));
      setSession(nextSession);
      toast.success("Votre photo de profil a été mise à jour.");
      void utils.conversation.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });

  const currentProfile = (myProfile.data ?? session) as Session;
  const activeConversation = conversations.data?.find(item => item.id === selectedId) ?? null;
  const filteredConversations = conversations.data?.filter(item => {
    const searchText = `${item.contact?.displayName ?? ""} ${item.lastMessagePreview ?? ""}`.toLowerCase();
    return searchText.includes(search.trim().toLowerCase());
  });

  useEffect(() => {
    if (!selectedId && conversations.data?.[0]) setSelectedId(conversations.data[0].id);
  }, [conversations.data, selectedId]);

  useEffect(() => {
    const unread = messages.data?.some(message => message.senderId !== profileId && !message.readAt);
    if (unread && selectedId && !markRead.isPending) markRead.mutate({ profileId, conversationId: selectedId });
  }, [messages.data, markRead, profileId, selectedId]);

  useEffect(() => {
    if (!conversations.data || !session) return;
    conversations.data.forEach(conversation => {
      const latest = conversation.latestMessage;
      if (!latest || knownConversationMessages.current.has(latest.id)) return;
      knownConversationMessages.current.add(latest.id);
      if (latest.senderId !== session.id && "Notification" in window && Notification.permission === "granted") {
        new Notification(conversation.contact?.displayName ?? "Nouveau message", {
          body: conversation.lastMessagePreview ?? "Vous avez reçu un nouveau message.",
          icon: "/favicon.ico",
        });
      }
    });
  }, [conversations.data, session]);

  useEffect(() => {
    return () => {
      if (recorder.current?.state === "recording") recorder.current.stop();
    };
  }, []);

  if (!session) return <LoginScreen onSession={setSession} />;

  const ensureNotificationPermission = async () => {
    if (!("Notification" in window)) return toast.error("Les notifications ne sont pas disponibles dans ce navigateur.");
    const permission = await Notification.requestPermission();
    permission === "granted" ? toast.success("Notifications activées.") : toast.message("Vous pouvez activer les notifications depuis les réglages du navigateur.");
  };

  const sendText = () => {
    if (!selectedId || !draft.trim() || send.isPending) return;
    send.mutate({ profileId, conversationId: selectedId, type: "text", content: draft.trim() });
  };

  const sendMedia = async (file: File, target: "message" | "status") => {
    const max = target === "message" && file.type.startsWith("audio/") ? 14 : 8;
    if (file.size > max * 1024 * 1024) return toast.error(`Ce fichier dépasse la limite de ${max} Mo.`);
    try {
      const mediaData = await dataUrlFromFile(file);
      if (target === "status") {
        createStatus.mutate({ profileId, type: "image", mediaData });
      } else if (selectedId) {
        send.mutate({ profileId, conversationId: selectedId, type: "image", mediaData });
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Le média n’a pas pu être préparé.");
    }
  };

  const toggleRecording = async () => {
    if (isRecording && recorder.current) {
      recorder.current.stop();
      return;
    }
    if (!selectedId) return toast.message("Choisissez d’abord une conversation.");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const supportedType = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg"].find(type => MediaRecorder.isTypeSupported(type));
      chunks.current = [];
      const instance = new MediaRecorder(stream, supportedType ? { mimeType: supportedType } : undefined);
      recorder.current = instance;
      instance.ondataavailable = event => event.data.size && chunks.current.push(event.data);
      instance.onstop = async () => {
        setIsRecording(false);
        stream.getTracks().forEach(track => track.stop());
        const blob = new Blob(chunks.current, { type: instance.mimeType || "audio/webm" });
        if (!blob.size) return;
        if (blob.size > 14 * 1024 * 1024) return toast.error("Le vocal dépasse la limite de 14 Mo.");
        const audioData = await dataUrlFromFile(new File([blob], "message-vocal.webm", { type: blob.type }));
        send.mutate({ profileId, conversationId: selectedId, type: "audio", mediaData: audioData, requestTranscription: transcribeVoice });
      };
      instance.start();
      setIsRecording(true);
    } catch {
      toast.error("L’accès au microphone est nécessaire pour enregistrer un vocal.");
    }
  };

  const renderMessages = () => {
    if (messages.isLoading) return <div className="chat-empty">Chargement de la discussion…</div>;
    if (!messages.data?.length) return <div className="chat-empty"><MessageCircleMore className="mb-3 size-8" />Commencez une conversation avec {activeConversation?.contact?.displayName ?? "ce contact"}.</div>;
    return messages.data.map(message => {
      const mine = message.senderId === profileId;
      return (
        <div key={message.id} className={cn("message-row", mine ? "justify-end" : "justify-start")}>
          <article className={cn("message-bubble", mine ? "message-out" : "message-in")}>
            {message.type === "text" && <p className="whitespace-pre-wrap break-words">{message.content}</p>}
            {message.type === "image" && message.mediaUrl && <img src={message.mediaUrl} alt={message.content || "Image envoyée"} className="message-image" />}
            {message.type === "audio" && message.mediaUrl && (
              <div className="voice-message">
                <Mic className="size-4 shrink-0 text-[#00a884]" />
                <audio controls preload="metadata" src={message.mediaUrl} className="h-8 max-w-[210px]" />
              </div>
            )}
            {message.type === "audio" && message.transcript && <p className="voice-transcript">« {message.transcript} »</p>}
            <span className="message-meta">
              {formatTime(message.createdAt)}
              {mine && (message.readAt ? <CheckCheck className="size-4 text-[#53bdeb]" aria-label="Lu" /> : <Check className="size-4 text-[#7b8985]" aria-label="Envoyé" />)}
            </span>
          </article>
        </div>
      );
    });
  };

  return (
    <main className="app-canvas min-h-svh p-0 sm:p-5 lg:p-8">
      <section className="chat-frame mx-auto flex min-h-svh w-full max-w-[1540px] overflow-hidden bg-white shadow-2xl sm:min-h-[min(880px,calc(100svh-40px))] sm:rounded-2xl">
        <aside className={cn("chat-sidebar", selectedId ? "hidden md:flex" : "flex")}>
          <header className="sidebar-topbar">
            <div className="flex items-center gap-3"><ChatAvatar name={currentProfile.displayName} src={currentProfile.avatarUrl} /><div><p className="line-clamp-1 text-sm font-semibold text-[#172c27]">{currentProfile.displayName}</p><p className="text-xs text-[#78908a]">Disponible</p></div></div>
            <div className="flex items-center gap-1 text-[#55716b]"><button onClick={() => setPanel("statuses")} aria-label="Voir les statuts" className="icon-action"><CirclePlus className="size-[19px]" /></button><button onClick={() => setPanel("new-chat")} aria-label="Nouvelle discussion" className="icon-action"><MessageCircleMore className="size-[20px]" /></button><button onClick={() => setPanel("account")} aria-label="Options" className="icon-action"><MoreVertical className="size-5" /></button></div>
          </header>
          <div className="px-3 pb-3 pt-2"><label className="searchbox"><Search className="size-4" /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Rechercher ou démarrer un chat" /></label></div>
          <nav className="min-h-0 flex-1 overflow-y-auto" aria-label="Conversations">
            {conversations.isLoading && <p className="px-5 py-8 text-center text-sm text-[#78908a]">Chargement des conversations…</p>}
            {!conversations.isLoading && !filteredConversations?.length && <div className="px-8 py-14 text-center text-sm leading-6 text-[#78908a]"><MessageCircleMore className="mx-auto mb-3 size-8 text-[#b4c3bf]" />Votre espace est prêt. Commencez une nouvelle discussion.</div>}
            {filteredConversations?.map(conversation => <button key={conversation.id} onClick={() => setSelectedId(conversation.id)} className={cn("conversation-item", selectedId === conversation.id && "conversation-active")}>
              <ChatAvatar name={conversation.contact?.displayName || "Nouveau contact"} src={conversation.contact?.avatarUrl} />
              <span className="min-w-0 flex-1 text-left"><span className="flex items-baseline justify-between gap-3"><strong className="truncate text-[15px] font-medium text-[#1f312d]">{conversation.contact?.displayName || "Nouveau contact"}</strong><time className="shrink-0 text-[11px] text-[#78908a]">{formatTime(conversation.updatedAt)}</time></span><span className="mt-1 flex items-center gap-1.5 text-sm text-[#78908a]"><span className="truncate">{conversation.lastMessagePreview || "Touchez pour démarrer"}</span></span></span>
            </button>)}
          </nav>
          <footer className="sidebar-footer"><LockKeyhole className="size-3.5" /> Vos messages sont synchronisés de manière privée.</footer>
        </aside>

        <section className={cn("chat-main", selectedId ? "flex" : "hidden md:flex")}>
          {activeConversation ? <>
            <header className="chat-topbar">
              <button onClick={() => setSelectedId(null)} className="mr-1 text-[#49645d] md:hidden" aria-label="Retour aux conversations"><ChevronLeft className="size-6" /></button>
              <ChatAvatar name={activeConversation.contact?.displayName || "Nouveau contact"} src={activeConversation.contact?.avatarUrl} />
              <div className="min-w-0 flex-1"><h2 className="truncate text-[15px] font-semibold text-[#1d302b]">{activeConversation.contact?.displayName || "Nouveau contact"}</h2><p className="mt-0.5 text-xs text-[#758882]">En ligne</p></div>
              <div className="flex items-center text-[#55716b]"><button className="icon-action hidden sm:grid" aria-label="Appeler"><Video className="size-[19px]" /></button><button className="icon-action" aria-label="Appel audio"><Phone className="size-[18px]" /></button><button className="icon-action" aria-label="Options"><MoreVertical className="size-5" /></button></div>
            </header>
            <div className="message-wallpaper flex-1 overflow-y-auto px-3 py-5 sm:px-8"><div className="mx-auto max-w-4xl space-y-1"><p className="mx-auto mb-5 w-fit rounded-lg bg-[#f7f3cc] px-3 py-1.5 text-center text-[11px] leading-4 text-[#6b643f] shadow-sm">Les messages sont synchronisés entre les participants de cette conversation.</p>{renderMessages()}</div></div>
            <footer className="composer-bar">
              <div className="relative"><button onClick={() => setEmojiOpen(!emojiOpen)} className="composer-icon" aria-label="Ajouter un emoji"><Smile className="size-6" /></button>{emojiOpen && <div className="emoji-picker">{EMOJIS.map(emoji => <button key={emoji} onClick={() => setDraft(current => current + emoji)}>{emoji}</button>)}</div>}</div>
              <input ref={imageInput} onChange={event => { const file = event.target.files?.[0]; if (file) void sendMedia(file, "message"); event.target.value = ""; }} accept="image/jpeg,image/png,image/webp,image/gif" type="file" hidden />
              <button onClick={() => imageInput.current?.click()} className="composer-icon" aria-label="Envoyer une image"><Paperclip className="size-[21px]" /></button>
              <form className="flex min-w-0 flex-1" onSubmit={event => { event.preventDefault(); sendText(); }}><input value={draft} onChange={event => setDraft(event.target.value)} placeholder="Écrivez un message" className="composer-input" maxLength={4000} /></form>
              <div className="flex items-center gap-1"><label className="hidden items-center gap-1 text-[10px] text-[#78908a] lg:flex"><input checked={transcribeVoice} onChange={event => setTranscribeVoice(event.target.checked)} type="checkbox" className="accent-[#00a884]" />Transcrire</label><button onClick={() => (draft.trim() ? sendText() : void toggleRecording())} className={cn("send-control", isRecording && "recording")} aria-label={draft.trim() ? "Envoyer" : "Enregistrer un vocal"}>{draft.trim() ? <SendHorizonal className="size-5" /> : <Mic className="size-5" />}</button></div>
            </footer>
            {isRecording && <p className="recording-strip"><span className="record-dot" />Enregistrement en cours — touchez le micro pour envoyer.</p>}
          </> : <div className="empty-chat"><div className="grid size-24 place-items-center rounded-full bg-[#e5eeeb] text-[#00a884]"><MessageCircleMore className="size-10" /></div><h1>MANOUCHE CHAT pour le quotidien.</h1><p>Sélectionnez une discussion ou créez-en une pour commencer à échanger.</p><button onClick={() => setPanel("new-chat")} className="primary-action"><UserPlus className="size-4" />Nouvelle discussion</button></div>}
        </section>
      </section>

      {panel !== "none" && <div className="modal-backdrop" onMouseDown={() => setPanel("none")}><section className="modal-card" onMouseDown={event => event.stopPropagation()}>
        <header className="modal-header"><h2>{panel === "new-chat" ? "Nouvelle discussion" : panel === "statuses" ? "Statuts" : panel === "compose-status" ? "Publier un statut" : "Votre compte"}</h2><button onClick={() => setPanel("none")} aria-label="Fermer"><X className="size-5" /></button></header>
        {panel === "new-chat" && <form className="space-y-4" onSubmit={event => { event.preventDefault(); createConversation.mutate({ profileId, contactName, contactPhone }); }}><p className="modal-intro">Invitez un contact ou retrouvez une personne avec son numéro de téléphone.</p><label className="field-label">Nom du contact<input value={contactName} onChange={event => setContactName(event.target.value)} required maxLength={80} placeholder="Ex. Moussa Traoré" className="modal-input" /></label><label className="field-label">Numéro de téléphone<input value={contactPhone} onChange={event => setContactPhone(event.target.value)} required type="tel" placeholder="225 01 02 03 04 05" className="modal-input" /></label><button disabled={createConversation.isPending} className="primary-action w-full">{createConversation.isPending ? "Création…" : "Créer la discussion"}<ArrowLeft className="size-4 rotate-180" /></button></form>}
        {panel === "statuses" && <div><div className="mb-5 flex items-center gap-3 rounded-2xl bg-[#edf7f3] p-4"><div className="grid size-11 place-items-center rounded-full bg-[#00a884] text-white"><CirclePlus className="size-5" /></div><div className="min-w-0 flex-1"><p className="text-sm font-semibold text-[#213731]">Mon statut</p><p className="text-xs text-[#668079]">Partagez une nouvelle pour 24 heures.</p></div><button onClick={() => setPanel("compose-status")} className="text-sm font-semibold text-[#008f72]">Ajouter</button></div><p className="mb-2 text-xs font-bold uppercase tracking-[.14em] text-[#8a9c96]">Mises à jour récentes</p>{statuses.data?.length ? <div className="divide-y divide-[#edf0ef]">{statuses.data.map(({ status, profile }) => <article key={status.id} className="flex items-center gap-3 py-3"><div className="rounded-full p-0.5 ring-2 ring-[#00a884]"><ChatAvatar name={profile.displayName} src={profile.avatarUrl} size="sm" /></div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-[#20342e]">{profile.displayName}</p><p className="truncate text-xs text-[#70857e]">{status.content || "Photo"} · {formatStatusTime(status.createdAt)}</p></div>{status.type === "image" && status.mediaUrl && <img src={status.mediaUrl} className="size-10 rounded-lg object-cover" alt="Statut partagé" />}</article>)}</div> : <p className="rounded-xl bg-[#f7f9f8] p-5 text-center text-sm leading-6 text-[#71857f]">Aucun statut récent pour le moment. Vos contacts en afficheront ici.</p>}</div>}
        {panel === "compose-status" && <div className="space-y-4"><p className="modal-intro">Votre statut disparaîtra automatiquement après 24 heures.</p><textarea value={statusText} onChange={event => setStatusText(event.target.value)} maxLength={600} placeholder="Quoi de neuf ?" className="modal-input min-h-28 resize-none" /><input ref={statusImageInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={event => { const file = event.target.files?.[0]; if (file) void sendMedia(file, "status"); event.target.value = ""; }} /><button onClick={() => statusImageInput.current?.click()} className="secondary-action w-full"><ImagePlus className="size-4" />Choisir une image</button><button onClick={() => createStatus.mutate({ profileId, type: "text", content: statusText })} disabled={!statusText.trim() || createStatus.isPending} className="primary-action w-full">Publier le texte</button></div>}
        {panel === "account" && <div className="space-y-3"><div className="mb-4 flex items-center gap-3"><ChatAvatar name={currentProfile.displayName} src={currentProfile.avatarUrl} size="lg" /><div><p className="font-semibold text-[#213731]">{currentProfile.displayName}</p><p className="text-sm text-[#71857f]">+{currentProfile.phone.replace(/^\+/, "")}</p></div></div><input ref={avatarInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={async event => { const file = event.target.files?.[0]; event.target.value = ""; if (!file) return; if (file.size > 8 * 1024 * 1024) return toast.error("La photo de profil est limitée à 8 Mo."); updateAvatar.mutate({ profileId, mediaData: await dataUrlFromFile(file) }); }} /><button onClick={() => avatarInput.current?.click()} className="account-action"><ImagePlus className="size-5 text-[#00a884]" /><span className="flex-1 text-left">Modifier la photo de profil</span></button><button onClick={() => void ensureNotificationPermission()} className="account-action"><BellRing className="size-5 text-[#00a884]" /><span className="flex-1 text-left">Activer les notifications</span><Bell className="size-4 text-[#9aaba5]" /></button><button onClick={() => { localStorage.removeItem("manouche-chat-session"); setSession(null); }} className="account-action text-[#bf443d]"><LogOut className="size-5" /><span>Se déconnecter</span></button></div>}
      </section></div>}
    </main>
  );
}
