import { useEffect, useRef, useState, type FormEvent } from "react";
import { api } from "./api";
import type { CopilotHistoryItem } from "./api";

const suggestions = [
  "How is my network performing today?",
  "How much did I earn yesterday?",
  "Which publisher is generating the highest profit?",
  "Which campaigns are losing money?",
  "Which advertisers haven't paid?",
  "Which campaigns should I focus on?",
  "Which publishers are performing poorly?",
];

export function CopilotDock({
  open,
  onClose,
  onError,
}: {
  open: boolean;
  onClose: () => void;
  onError: (message: string) => void;
}) {
  const [history, setHistory] = useState<CopilotHistoryItem[]>([]);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void api
      .aiCopilotHistory()
      .then((rows) => {
        if (!cancelled) setHistory(rows);
      })
      .catch((err) => {
        if (!cancelled) onError(err instanceof Error ? err.message : "Could not load Copilot");
      });
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, onError]);

  useEffect(() => {
    if (!open) return;
    endRef.current?.scrollIntoView({ block: "end" });
  }, [history, open, asking]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  async function ask(event: FormEvent) {
    event.preventDefault();
    const text = question.trim();
    if (!text || asking) return;
    setAsking(true);
    onError("");
    try {
      await api.aiCopilot(text);
      setQuestion("");
      setHistory(await api.aiCopilotHistory());
    } catch (err) {
      onError(err instanceof Error ? err.message : "Copilot could not answer");
    } finally {
      setAsking(false);
    }
  }

  if (!open) return null;

  return (
    <aside id="network-copilot" className="copilot-dock" role="dialog" aria-label="Network Copilot">
      <header className="copilot-dock__head">
        <div>
          <p className="eyebrow">AI Network Copilot</p>
          <h2>Ask the network</h2>
        </div>
        <button type="button" className="copilot-dock__close" onClick={onClose} aria-label="Close Copilot">
          ×
        </button>
      </header>
      <div className="copilot-dock__suggest">
        {suggestions.map((item) => (
          <button key={item} type="button" onClick={() => setQuestion(item)}>
            {item}
          </button>
        ))}
      </div>
      <div className="copilot-dock__thread">
        {history.length === 0 ? (
          <p className="muted empty">Ask how the network performed today, who is profitable, or which advertisers are unpaid.</p>
        ) : (
          [...history].reverse().map((item) => (
            <article key={item.id} className="intel-chat__turn">
              <p className="intel-chat__q">{item.question}</p>
              <p className="intel-chat__a">{item.answer}</p>
            </article>
          ))
        )}
        {asking && <p className="copilot-dock__pending">Reading live reports…</p>}
        <div ref={endRef} />
      </div>
      <form className="copilot-dock__ask" onSubmit={(event) => void ask(event)}>
        <input
          ref={inputRef}
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="How is my network performing today?"
          maxLength={1000}
          aria-label="Ask the network"
        />
        <button type="submit" className="btn btn--primary" disabled={asking}>
          {asking ? "Asking…" : "Ask"}
        </button>
      </form>
    </aside>
  );
}
