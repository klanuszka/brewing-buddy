import { useCallback, useEffect, useRef, useState } from "react";
import { ConversationProvider, useConversation } from "@elevenlabs/react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Camera, ChevronUp, Coffee, ImageUp, Loader2, Mic, PhoneOff, Square, Info, Github, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { dict, type Dict, type Lang } from "@/lib/i18n";
import { compressImage, playChime, unlockAudio } from "@/lib/media";
import { scanLabel } from "@/lib/scan-label.functions";
import { cn } from "@/lib/utils";

const AGENT_ID = "agent_8001m8cpm7hjey99r30skzmaf2hg";
// Replace with your repository URL once synced.
const GITHUB_URL = "https://github.com/your-username/brewing-buddy";

const SAMPLES = [
  {
    key: "sample1" as const,
    text: "Milan Xiang Fenix Oolong (Dan Cong), Guangdong, China. Honey orchid notes. Producer recommends 100°C water for 1 minute.",
  },
  {
    key: "sample2" as const,
    text: "Washed Kenya Gakuyu-ini, light filter roast, blackcurrant and hibiscus notes. Producer recommends V60 at 96°C, 1:16 ratio.",
  },
];

type LogEntry = { id: number; time: string; kind: string; text: string };
type Timer = { label: string; total: number; endsAt: number; remaining: number; finished: boolean };

export default function BrewingBuddy() {
  return (
    <ConversationProvider>
      <App />
    </ConversationProvider>
  );
}

function App() {
  const [lang, setLang] = useState<Lang>("en");
  const t = dict[lang];
  const [labelText, setLabelText] = useState("");
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [timer, setTimer] = useState<Timer | null>(null);
  const [starting, setStarting] = useState(false);
  const logId = useRef(0);

  const log = useCallback((kind: string, text: string) => {
    logId.current += 1;
    const entry = { id: logId.current, time: new Date().toLocaleTimeString(), kind, text };
    setLogs((l) => [entry, ...l].slice(0, 200));
  }, []);

  const conversation = useConversation({
    onConnect: () => log("connect", "Connected to agent"),
    onDisconnect: () => log("disconnect", "Session ended"),
    onError: (e) => log("error", String(e)),
    onModeChange: (m) => log("mode", `Mode → ${m.mode}`),
    onMessage: (m) => log("message", `${m.source}: ${m.message}`),
  });
  const convRef = useRef(conversation);
  convRef.current = conversation;
  const connected = conversation.status === "connected";

  // Timer ticking
  useEffect(() => {
    if (!timer || timer.finished) return;
    const id = window.setInterval(() => {
      setTimer((cur) => {
        if (!cur || cur.finished) return cur;
        const remaining = Math.max(0, Math.ceil((cur.endsAt - Date.now()) / 1000));
        if (remaining === 0) {
          playChime();
          const msg = `The timer just finished for: ${cur.label}`;
          if (convRef.current.status === "connected") {
            convRef.current.sendUserMessage(msg);
            log("timer", `Sent to agent: "${msg}"`);
          } else {
            log("timer", `Finished: ${cur.label}`);
          }
          toast.success(`${dict[lang].timerDone}: ${cur.label}`);
          return { ...cur, remaining: 0, finished: true };
        }
        return { ...cur, remaining };
      });
    }, 250);
    return () => window.clearInterval(id);
  }, [timer?.endsAt, timer?.finished, log, lang]);

  const startTimer = useCallback(
    (params: Record<string, unknown>) => {
      const seconds = Math.max(1, Math.round(Number(params["seconds"]) || 0));
      const label = String(params["label"] ?? "Brew");
      setTimer({ label, total: seconds, endsAt: Date.now() + seconds * 1000, remaining: seconds, finished: false });
      log("tool", `start_timer(${seconds}s, "${label}")`);
      return "Timer started on screen";
    },
    [log],
  );

  const start = async () => {
    unlockAudio();
    setStarting(true);
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      toast.error(t.micDenied);
      setStarting(false);
      return;
    }
    try {
      const current_label = labelText.trim() || "None";
      log("session", `startSession · current_label: ${current_label.slice(0, 60)}${current_label.length > 60 ? "…" : ""}`);
      conversation.startSession({
        agentId: AGENT_ID,
        connectionType: "webrtc",
        dynamicVariables: { current_label },
        clientTools: { start_timer: startTimer },
      });
    } catch (e) {
      log("error", String(e));
      toast.error(t.connError);
    } finally {
      setStarting(false);
    }
  };

  const pushContext = (text: string) => {
    setLabelText(text);
    if (convRef.current.status === "connected" && text.trim()) {
      convRef.current.sendContextualUpdate(`The user just scanned a new label: ${text.trim()}`);
      log("context", `sendContextualUpdate: ${text.slice(0, 80)}…`);
      toast.success(t.pushed, { description: t.pushedDesc });
    }
  };

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-xl flex-col px-4 pb-28 pt-4 sm:pt-8">
      <Header lang={lang} setLang={setLang} t={t} />

      <section className="mt-6 text-center">
        <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">
          Brewing <span className="bg-(image:--gradient-primary) bg-clip-text text-transparent">Buddy</span>
        </h1>
        <p className="mt-2 text-base text-foreground/90">{t.tagline}</p>
        <p className="mx-auto mt-2 max-w-sm text-xs text-muted-foreground">{t.autoLang}</p>
      </section>

      <VoiceCard
        t={t}
        conversation={conversation}
        starting={starting}
        onStart={start}
        onEnd={() => conversation.endSession()}
      />

      {timer && <TimerCard t={t} timer={timer} onStop={() => { setTimer(null); log("timer", "Stopped by user"); }} />}

      <LabelCard t={t} labelText={labelText} setLabelText={setLabelText} pushContext={pushContext} log={log} />

      <EventLog t={t} logs={logs} clear={() => setLogs([])} />
    </div>
  );
}

function Header({ lang, setLang, t }: { lang: Lang; setLang: (l: Lang) => void; t: Dict }) {
  return (
    <header className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-(image:--gradient-primary) text-primary-foreground">
          <Coffee className="size-5" />
        </span>
        <span className="truncate font-display text-lg font-semibold">Brewing Buddy</span>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <ArchitectureDialog t={t} />
        <div className="flex rounded-full border border-border bg-card p-0.5 text-xs font-semibold" role="group" aria-label="Language">
          {(["en", "pl"] as const).map((l) => (
            <button
              key={l}
              onClick={() => setLang(l)}
              aria-pressed={lang === l}
              className={cn(
                "rounded-full px-3 py-1.5 transition-colors",
                lang === l ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {l.toUpperCase()}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
}

function ArchitectureDialog({ t }: { t: Dict }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="rounded-full" aria-label={t.architecture}>
          <Info className="size-4" />
          <span className="hidden sm:inline">{t.architecture}</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{t.archTitle}</DialogTitle>
          <DialogDescription>{t.archIntro}</DialogDescription>
        </DialogHeader>
        <ul className="space-y-3">
          {t.archItems.map(([title, body], i) => (
            <li key={title} className="flex gap-3 rounded-xl border border-border bg-secondary/50 p-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary/15 text-sm font-bold text-primary">{i + 1}</span>
              <div className="min-w-0">
                <p className="font-semibold">{title}</p>
                <p className="text-sm text-muted-foreground">{body}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className="border-t border-border pt-3 text-right">
          <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary">
            <Github className="size-3.5" /> {t.repo}
          </a>
        </div>
      </DialogContent>
    </Dialog>
  );
}

type Conv = ReturnType<typeof useConversation>;

function VoiceCard({ t, conversation, starting, onStart, onEnd }: { t: Dict; conversation: Conv; starting: boolean; onStart: () => void; onEnd: () => void }) {
  const { status, isSpeaking } = conversation;
  const [level, setLevel] = useState(0);
  const convRef = useRef(conversation);
  convRef.current = conversation;

  useEffect(() => {
    if (status !== "connected") { setLevel(0); return; }
    let raf = 0;
    const loop = () => {
      const c = convRef.current;
      const v = c.isSpeaking ? c.getOutputVolume() : c.getInputVolume();
      setLevel((prev) => prev * 0.7 + Math.min(1, v * 2.5) * 0.3);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [status]);

  const state: keyof Dict["status"] =
    status === "connecting" || starting ? "connecting" : status === "connected" ? (isSpeaking ? "speaking" : "listening") : "disconnected";
  const dot = { disconnected: "bg-muted-foreground", connecting: "bg-primary animate-pulse", listening: "bg-success", speaking: "bg-primary" }[state];
  const active = status === "connected";

  return (
    <section className="mt-6 rounded-3xl border border-border bg-card p-6 shadow-(--shadow-elegant)">
      <div className="flex justify-center">
        <div
          className="flex items-center gap-2 rounded-full border border-border bg-secondary px-4 py-1.5 text-sm font-medium transition-shadow"
          style={{ boxShadow: active ? `0 0 ${8 + level * 30}px ${level * 6}px color-mix(in oklab, var(--primary) ${20 + level * 50}%, transparent)` : undefined }}
          data-testid="status-pill"
        >
          <span className={cn("size-2.5 rounded-full", dot)} />
          {t.status[state]}
          {active && (
            <span className="ml-1 flex h-4 items-end gap-0.5" aria-hidden>
              {[0.6, 1, 0.8, 0.5].map((m, i) => (
                <span key={i} className="w-0.5 rounded-full bg-primary" style={{ height: `${20 + Math.min(80, level * 100 * m)}%` }} />
              ))}
            </span>
          )}
        </div>
      </div>

      <div className="relative mx-auto mt-6 grid size-40 place-items-center">
        <span
          className="absolute inset-0 rounded-full bg-primary/20 transition-transform"
          style={{ transform: `scale(${1 + level * 0.35})` }}
        />
        <span className="absolute inset-3 rounded-full bg-primary/10" />
        <Mic className={cn("relative size-14", active ? "text-primary" : "text-muted-foreground")} />
      </div>

      <div className="mt-6">
        {!active ? (
          <Button onClick={onStart} disabled={starting || status === "connecting"} className="h-14 w-full rounded-2xl bg-(image:--gradient-primary) text-base font-semibold text-primary-foreground hover:opacity-90">
            {starting || status === "connecting" ? <Loader2 className="size-5 animate-spin" /> : <Mic className="size-5" />}
            {starting || status === "connecting" ? t.connecting : t.start}
          </Button>
        ) : (
          <Button onClick={onEnd} variant="destructive" className="h-14 w-full rounded-2xl text-base font-semibold">
            <PhoneOff className="size-5" /> {t.end}
          </Button>
        )}
        {!active && <p className="mt-2 text-center text-xs text-muted-foreground">{t.micHint}</p>}
      </div>
    </section>
  );
}

function fmt(s: number) {
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function TimerCard({ t, timer, onStop }: { t: Dict; timer: Timer; onStop: () => void }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const progress = timer.total ? timer.remaining / timer.total : 0;
  return (
    <section className="mt-4 rounded-3xl border-2 border-primary bg-card p-5" aria-live="polite" data-testid="timer-card">
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-5">
        <div className="relative size-32">
          <svg viewBox="0 0 120 120" className="size-full -rotate-90">
            <circle cx="60" cy="60" r={r} fill="none" stroke="var(--secondary)" strokeWidth="10" />
            <circle cx="60" cy="60" r={r} fill="none" stroke="var(--primary)" strokeWidth="10" strokeLinecap="round"
              strokeDasharray={c} strokeDashoffset={c * (1 - progress)} className="transition-[stroke-dashoffset] duration-300" />
          </svg>
          <span className={cn("absolute inset-0 grid place-items-center font-mono text-3xl font-bold tabular-nums", timer.finished && "text-primary")}>
            {timer.finished ? t.done : fmt(timer.remaining)}
          </span>
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">{t.timer}</p>
          <p className="mt-1 truncate font-display text-xl font-semibold">{timer.label}</p>
          <Button onClick={onStop} variant="outline" className="mt-3 h-11 rounded-xl">
            <Square className="size-4" /> {t.stop}
          </Button>
        </div>
      </div>
    </section>
  );
}

function LabelCard({ t, labelText, setLabelText, pushContext, log }: {
  t: Dict; labelText: string; setLabelText: (s: string) => void; pushContext: (s: string) => void; log: (k: string, s: string) => void;
}) {
  const scan = useServerFn(scanLabel);
  const [busy, setBusy] = useState(false);
  const camRef = useRef<HTMLInputElement>(null);
  const upRef = useRef<HTMLInputElement>(null);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const image = await compressImage(file);
      if (image.length * 0.75 > 2 * 1024 * 1024) { toast.error(t.tooBig); return; }
      log("scan", `Uploading label (${Math.round((image.length * 0.75) / 1024)} KB)`);
      const res = await scan({ data: { image } });
      if ("text" in res) {
        log("scan", `Label read in ${(res.elapsedMs / 1000).toFixed(1)}s (thoughts: ${res.thoughtsTokenCount}, output: ${res.candidatesTokenCount} tokens)`);
        pushContext(res.text);
      } else {
        log("error", `scan-label: ${res.error}${"status" in res && res.status ? ` [HTTP ${res.status}]` : ""}${"message" in res && res.message ? ` ${res.message}` : ""}`);
        toast.error(t.scanFail);
      }
    } catch (e) {
      log("error", String(e));
      toast.error(t.scanFail);
    } finally {
      setBusy(false);
      if (camRef.current) camRef.current.value = "";
      if (upRef.current) upRef.current.value = "";
    }
  };

  return (
    <section className="mt-4 rounded-3xl border border-border bg-card p-5">
      <h2 className="font-display text-xl font-semibold">{t.labelTitle}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{t.labelDesc}</p>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <Button onClick={() => camRef.current?.click()} disabled={busy} className="h-12 rounded-xl">
          {busy ? <Loader2 className="size-5 animate-spin" /> : <Camera className="size-5" />}
          {busy ? t.scanning : t.scanCamera}
        </Button>
        <Button onClick={() => upRef.current?.click()} disabled={busy} variant="outline" className="h-12 rounded-xl">
          <ImageUp className="size-5" /> {t.upload}
        </Button>
        <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        <input ref={upRef} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      </div>

      <p className="mt-4 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Sparkles className="size-3.5 text-primary" /> {t.sampleTitle}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {SAMPLES.map((s) => (
          <button key={s.key} onClick={() => pushContext(s.text)}
            className="rounded-full border border-primary/40 bg-primary/10 px-3 py-2 text-sm text-foreground transition-colors hover:bg-primary/20">
            {t[s.key]}
          </button>
        ))}
      </div>

      <label htmlFor="label-ctx" className="mt-5 block text-sm font-semibold">{t.contextLabel}</label>
      <Textarea id="label-ctx" value={labelText} onChange={(e) => setLabelText(e.target.value)} placeholder={t.contextPlaceholder}
        className="mt-2 min-h-28 rounded-xl bg-secondary/50 text-base" />
    </section>
  );
}

function EventLog({ t, logs, clear }: { t: Dict; logs: LogEntry[]; clear: () => void }) {
  return (
    <Collapsible className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-xl px-2">
      <div className="rounded-t-2xl border border-b-0 border-border bg-card/95 backdrop-blur-md">
        <CollapsibleTrigger className="group flex w-full items-center justify-between px-4 py-3 text-sm font-semibold">
          <span className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-primary" /> {t.log}
            <span className="rounded-full bg-secondary px-2 text-xs text-muted-foreground">{logs.length}</span>
          </span>
          <ChevronUp className="size-4 transition-transform group-data-[state=open]:rotate-180" />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="max-h-64 overflow-y-auto border-t border-border px-4 py-2 font-mono text-xs">
            {logs.length === 0 ? (
              <p className="py-3 text-muted-foreground">{t.logEmpty}</p>
            ) : (
              logs.map((l) => (
                <div key={l.id} className="grid grid-cols-[auto_auto_minmax(0,1fr)] gap-2 py-1">
                  <span className="text-muted-foreground">{l.time}</span>
                  <span className="text-primary">[{l.kind}]</span>
                  <span className="break-words">{l.text}</span>
                </div>
              ))
            )}
          </div>
          {logs.length > 0 && (
            <div className="border-t border-border px-4 py-2 text-right">
              <button onClick={clear} className="text-xs text-muted-foreground hover:text-foreground">{t.clear}</button>
            </div>
          )}
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
}
