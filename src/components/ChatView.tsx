import { Loader2, RotateCcw, Send, Square } from "lucide-react";
import { FormEvent, useEffect, useRef, useState } from "react";
import { providers } from "../lib/providers";
import { useChatStore } from "../store/chatStore";
import { MarkdownMessage } from "./MarkdownMessage";

export const ChatView = () => {
  const { messages, settings, generating, error, sendMessage, regenerate, stopGeneration } = useChatStore();
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    setInput("");
    void sendMessage(trimmed);
  };

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-paper">
      <header className="flex h-14 items-center justify-between border-b border-line bg-panel px-5">
        <div>
          <h1 className="text-base font-semibold text-ink">Talos</h1>
          <p className="text-xs text-steel">
            {providers[settings.provider].name} · {settings.model}
          </p>
        </div>
        <button
          className="inline-flex h-9 items-center gap-2 rounded-md border border-line bg-white px-3 text-sm text-ink transition hover:border-steel"
          onClick={() => void regenerate()}
          disabled={generating || messages.length === 0}
        >
          <RotateCcw size={16} /> Regenerate
        </button>
      </header>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-5 py-6">
        {messages.length === 0 ? (
          <div className="mx-auto flex h-full max-w-2xl flex-col justify-center">
            <p className="text-sm font-medium uppercase tracking-[0.24em] text-gold">Private desktop AI</p>
            <h2 className="mt-3 text-4xl font-semibold text-ink">Ask, draft, debug, and think with Talos.</h2>
            <p className="mt-4 max-w-xl text-base leading-7 text-steel">
              Your conversations stay local. Provider keys live in the OS credential vault, and chats persist to SQLite in the desktop build.
            </p>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-5">
            {messages.map((message) => (
              <article
                key={message.id}
                className={`flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[82%] rounded-lg border px-4 py-3 shadow-sm ${
                    message.role === "user"
                      ? "border-moss/20 bg-moss text-white"
                      : "border-line bg-panel text-ink"
                  }`}
                >
                  {message.role === "assistant" ? (
                    <MarkdownMessage content={message.content} />
                  ) : (
                    <p className="whitespace-pre-wrap text-sm leading-6">{message.content}</p>
                  )}
                  {generating && message === messages[messages.length - 1] && (
                    <Loader2 className="mt-2 animate-spin text-steel" size={16} />
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {error && <div className="border-t border-coral/20 bg-coral/10 px-5 py-2 text-sm text-coral">{error}</div>}
      <form onSubmit={submit} className="border-t border-line bg-panel p-4">
        <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-lg border border-line bg-white p-2 shadow-sm focus-within:border-steel">
          <textarea
            className="max-h-48 min-h-12 flex-1 resize-none bg-transparent px-2 py-2 text-sm leading-6 text-ink outline-none placeholder:text-steel/55"
            placeholder="Message Talos"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
          />
          {generating ? (
            <button
              type="button"
              className="grid h-10 w-10 place-items-center rounded-md bg-coral text-white hover:bg-coral/90"
              onClick={stopGeneration}
              aria-label="Stop generation"
            >
              <Square size={17} />
            </button>
          ) : (
            <button
              className="grid h-10 w-10 place-items-center rounded-md bg-ink text-white hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-40"
              disabled={!input.trim()}
              aria-label="Send message"
            >
              <Send size={17} />
            </button>
          )}
        </div>
      </form>
    </main>
  );
};
