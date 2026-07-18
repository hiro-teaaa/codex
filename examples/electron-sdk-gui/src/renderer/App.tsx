import { useEffect, useRef, useState } from "react";
import type { ThreadEvent, Usage } from "../../../../sdk/typescript/src/events";
import type { ThreadItem } from "../../../../sdk/typescript/src/items";
import type { SessionInfo } from "../preload";
import { ItemView } from "./items";

type Entry =
  | { key: string; kind: "user"; text: string }
  | { key: string; kind: "item"; item: ThreadItem };

export function App() {
  const [info, setInfo] = useState<SessionInfo | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  // The SDK spawns a fresh process per turn, so item ids restart at item_0
  // each turn. Scope renderer keys by a per-turn generation to keep them unique.
  const turnGen = useRef(0);

  useEffect(() => {
    window.codexApi.info().then(setInfo);

    window.codexApi.onTurnStarted(() => {
      turnGen.current += 1;
    });

    window.codexApi.onEvent((ev: ThreadEvent) => {
      if (
        ev.type === "item.started" ||
        ev.type === "item.updated" ||
        ev.type === "item.completed"
      ) {
        upsertItem(ev.item);
      } else if (ev.type === "turn.completed") {
        setUsage(ev.usage);
      } else if (ev.type === "turn.failed") {
        setError(ev.error.message);
      } else if (ev.type === "error") {
        setError(ev.message);
      }
    });

    window.codexApi.onTurnEnded((p) => {
      setBusy(false);
      if (!p.ok && p.error) {
        setError(p.error);
      }
    });

    window.codexApi.onResetDone(() => {
      setEntries([]);
      setUsage(null);
      setError(null);
      setBusy(false);
    });
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [entries]);

  function upsertItem(item: ThreadItem) {
    const key = `t${turnGen.current}-item-${item.id}`;
    setEntries((prev) => {
      const idx = prev.findIndex((e) => e.key === key);
      if (idx === -1) {
        return [...prev, { key, kind: "item", item }];
      }
      const next = prev.slice();
      next[idx] = { key, kind: "item", item };
      return next;
    });
  }

  async function handleSend() {
    const text = input.trim();
    if (!text || busy) {
      return;
    }
    setError(null);
    setInput("");
    setBusy(true);
    setEntries((prev) => [
      ...prev,
      { key: `user-${Date.now()}`, kind: "user", text },
    ]);
    try {
      await window.codexApi.send(text);
    } catch (e) {
      setBusy(false);
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      handleSend();
    }
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">Codex SDK GUI</div>
        <div className="meta">
          {info && (
            <>
              <span className={`pill ${info.hasApiKey ? "ok" : "warn"}`}>
                {info.hasApiKey ? "API key set" : "no API key"}
              </span>
              <span className="pill">sandbox: {info.sandboxMode}</span>
              <span className="pill dim" title={info.codexBin}>
                {info.workingDirectory}
              </span>
            </>
          )}
          <button className="ghost" onClick={() => window.codexApi.reset()}>
            New thread
          </button>
        </div>
      </header>

      <div className="stream" ref={scrollRef}>
        {entries.length === 0 && (
          <div className="empty">
            Ask Codex something. Events stream in as rich cards: reasoning,
            commands, file changes, tool calls and the final answer.
          </div>
        )}
        {entries.map((e) =>
          e.kind === "user" ? (
            <div key={e.key} className="row user">
              <div className="bubble user">{e.text}</div>
            </div>
          ) : (
            <ItemView key={e.key} item={e.item} />
          ),
        )}
        {error && <div className="banner error">{error}</div>}
      </div>

      <footer className="composer">
        {usage && (
          <div className="usage">
            in {usage.input_tokens} · cached {usage.cached_input_tokens} · out{" "}
            {usage.output_tokens} · reasoning {usage.reasoning_output_tokens}
          </div>
        )}
        <div className="inputrow">
          <textarea
            value={input}
            placeholder="Message Codex…  (Cmd/Ctrl+Enter to send)"
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            rows={2}
          />
          {busy ? (
            <button className="danger" onClick={() => window.codexApi.interrupt()}>
              Stop
            </button>
          ) : (
            <button className="primary" onClick={handleSend} disabled={!input.trim()}>
              Send
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
