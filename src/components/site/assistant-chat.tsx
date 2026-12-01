"use client";
import Link from "next/link";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { MessageCircleQuestion, SendHorizontal, X, RotateCcw } from "lucide-react";
import { LogoMark } from "@/components/ui/logo";

type Msg = { role: "user" | "assistant"; content: string };
const KEY = "vf_chat_v1";
const SUGGESTIONS = ["Qual pizza vocês recomendam?", "Quais bairros vocês entregam?", "Até que horas estão abertos?", "Tem opção vegetariana?"];
const WELCOME = "Olá! Sou o assistente virtual da Vila Fratelli. Posso ajudar com o cardápio, preços, entrega, horários e formas de pagamento. O que você procura hoje?";

/** Renderiza um subconjunto seguro de markdown: **negrito**, listas e links internos [texto](/caminho). */
function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1] !== undefined) {
      const href = m[2]!;
      // só links internos do site (evita links externos/maliciosos)
      if (href.startsWith("/") && !href.startsWith("//"))
        out.push(
          <Link key={`${keyBase}-${i++}`} href={href} className="font-semibold text-rosso-600 underline underline-offset-2 hover:text-rosso-700">
            {m[1]}
          </Link>,
        );
      else out.push(m[1]);
    } else out.push(<strong key={`${keyBase}-${i++}`}>{m[3]}</strong>);
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function Rich({ text }: { text: string }) {
  const lines = text.split("\n");
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = (k: number) => {
    if (!list.length) return;
    blocks.push(
      <ul key={`ul-${k}`} className="my-1 list-disc space-y-0.5 pl-5">
        {list.map((li, j) => (
          <li key={j}>{inline(li, `li-${k}-${j}`)}</li>
        ))}
      </ul>,
    );
    list = [];
  };
  lines.forEach((l, k) => {
    const item = l.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (item) list.push(item[1]!);
    else {
      flush(k);
      if (l.trim()) blocks.push(<p key={`p-${k}`}>{inline(l.replace(/^#+\s*/, ""), `p-${k}`)}</p>);
    }
  });
  flush(lines.length);
  return <div className="space-y-1.5">{blocks.map((b, i) => <Fragment key={i}>{b}</Fragment>)}</div>;
}

export function AssistantChat() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const loaded = useRef(false);

  // Conversa fica só nesta aba do navegador (não é salva no servidor)
  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "[]");
      if (Array.isArray(saved)) setMessages(saved.filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string").slice(-20)); // eslint-disable-line react-hooks/set-state-in-effect
    } catch {}
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(messages.slice(-20)));
    } catch {}
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);
  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const send = async (text: string) => {
    const content = text.trim().slice(0, 600);
    if (!content || busy) return;
    setError(null);
    setInput("");
    const next: Msg[] = [...messages, { role: "user", content }];
    setMessages([...next, { role: "assistant", content: "" }]);
    setBusy(true);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.filter((m) => m.content).slice(-12) }),
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? "Não consegui responder agora. Tente novamente.");
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setMessages([...next, { role: "assistant", content: acc }]);
      }
      if (!acc.trim()) throw new Error("Não consegui responder agora. Tente novamente.");
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      setMessages(next);
      setError((e as Error).message);
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  };

  const reset = () => {
    abortRef.current?.abort();
    setMessages([]);
    setError(null);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Abrir assistente virtual"
        aria-expanded={open}
        hidden={open}
        className="flex items-center gap-2 rounded-full bg-ink-900 py-3.5 pr-4 pl-3.5 text-cream-50 shadow-lift transition-transform hover:-translate-y-0.5"
      >
        <MessageCircleQuestion className="size-6" />
        <span className="hidden text-sm font-semibold sm:inline">Dúvidas?</span>
      </button>

      {open && <div className="fixed inset-0 z-[59] bg-ink-900/30 sm:hidden" onClick={() => setOpen(false)} aria-hidden />}
      {open && (
        <div
          role="dialog"
          aria-label="Assistente virtual da Vila Fratelli"
          className="fixed inset-x-0 bottom-0 z-[60] flex h-[85dvh] animate-fade-up flex-col overflow-hidden rounded-t-3xl border border-ink-200 bg-paper shadow-lift sm:inset-x-auto sm:right-6 sm:bottom-6 sm:h-[36rem] sm:w-[24rem] sm:rounded-3xl"
        >
          <div className="flex items-center gap-3 border-b border-ink-200/70 bg-cream-50 px-4 py-3">
            <span className="grid size-10 place-items-center rounded-full bg-paper text-rosso-500 ring-1 ring-ink-200">
              <LogoMark className="h-9 w-9" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-base font-semibold text-ink-900">Assistente Vila Fratelli</p>
              <p className="text-xs text-ink-500">Atendimento com IA · pode cometer erros</p>
            </div>
            {messages.length > 0 && (
              <button onClick={reset} className="grid size-9 place-items-center rounded-full text-ink-500 hover:bg-cream-200" aria-label="Nova conversa" title="Nova conversa">
                <RotateCcw className="size-4" />
              </button>
            )}
            <button onClick={() => setOpen(false)} className="grid size-9 place-items-center rounded-full text-ink-600 hover:bg-cream-200" aria-label="Fechar assistente">
              <X className="size-5" />
            </button>
          </div>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4 text-sm leading-relaxed" aria-live="polite">
            <div className="max-w-[88%] rounded-2xl rounded-tl-md bg-cream-100 px-3.5 py-2.5 text-ink-800">{WELCOME}</div>
            {messages.map((m, i) =>
              m.role === "user" ? (
                <div key={i} className="ml-auto max-w-[85%] rounded-2xl rounded-tr-md bg-rosso-500 px-3.5 py-2.5 whitespace-pre-wrap text-white">
                  {m.content}
                </div>
              ) : (
                <div key={i} className="max-w-[88%] rounded-2xl rounded-tl-md bg-cream-100 px-3.5 py-2.5 text-ink-800">
                  {m.content ? (
                    <Rich text={m.content} />
                  ) : (
                    <span className="inline-flex gap-1 py-1" aria-label="Digitando">
                      {[0, 1, 2].map((d) => (
                        <span key={d} className="size-1.5 animate-bounce rounded-full bg-ink-400" style={{ animationDelay: `${d * 120}ms` }} />
                      ))}
                    </span>
                  )}
                </div>
              ),
            )}
            {messages.length === 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {SUGGESTIONS.map((s) => (
                  <button key={s} onClick={() => send(s)} className="rounded-full border border-ink-200 bg-paper px-3 py-1.5 text-left text-xs font-semibold text-ink-700 hover:border-rosso-400 hover:text-rosso-700">
                    {s}
                  </button>
                ))}
              </div>
            )}
            {error && (
              <p className="rounded-2xl bg-rosso-50 px-3.5 py-2.5 text-rosso-700" role="alert">
                {error}
              </p>
            )}
          </div>

          <form
            className="border-t border-ink-200/70 p-3"
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
          >
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value.slice(0, 600))}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send(input);
                  }
                }}
                rows={1}
                maxLength={600}
                placeholder="Escreva sua dúvida…"
                aria-label="Sua mensagem"
                className="field-input max-h-28 min-h-11 flex-1 resize-none py-2.5 text-sm"
              />
              <button type="submit" disabled={busy || !input.trim()} className="grid size-11 shrink-0 place-items-center rounded-full bg-rosso-500 text-white transition-colors hover:bg-rosso-600 disabled:opacity-40" aria-label="Enviar">
                <SendHorizontal className="size-5" />
              </button>
            </div>
            <p className="mt-2 text-center text-[0.68rem] text-ink-500">
              Não envie dados pessoais. Preços e disponibilidade são confirmados no carrinho.
            </p>
          </form>
        </div>
      )}
    </>
  );
}
