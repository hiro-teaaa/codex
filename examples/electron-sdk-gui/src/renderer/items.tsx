import { useState } from "react";
import type {
  ThreadItem,
  CommandExecutionItem,
  FileChangeItem,
  McpToolCallItem,
  TodoListItem,
} from "../../../../sdk/typescript/src/items";

export function ItemView({ item }: { item: ThreadItem }) {
  switch (item.type) {
    case "agent_message":
      return (
        <div className="row assistant">
          <div className="bubble assistant">{item.text}</div>
        </div>
      );
    case "reasoning":
      return <Reasoning text={item.text} />;
    case "command_execution":
      return <CommandCard item={item} />;
    case "file_change":
      return <FileChangeCard item={item} />;
    case "mcp_tool_call":
      return <ToolCard item={item} />;
    case "web_search":
      return (
        <div className="row tool">
          <div className="chip">🔎 Searched: {item.query}</div>
        </div>
      );
    case "todo_list":
      return <TodoCard item={item} />;
    case "error":
      return (
        <div className="row">
          <div className="banner error">{item.message}</div>
        </div>
      );
    default:
      return <UnknownCard item={item} />;
  }
}

// `codex exec --experimental-json` can emit item types beyond the SDK union
// (e.g. multi-agent `collab_tool_call`). Render them generically instead of
// dropping them so their presence/status is still visible.
function UnknownCard({ item }: { item: { id: string; type: string; status?: string } }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="row">
      <div className="card">
        <button className="cardhead" onClick={() => setOpen(!open)}>
          <span className={`badge ${item.status ? statusClass(item.status) : ""}`}>
            {item.status ?? "item"}
          </span>
          <code className="cmd">{item.type}</code>
        </button>
        {open && <pre className="output">{JSON.stringify(item, null, 2)}</pre>}
      </div>
    </div>
  );
}

function Reasoning({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="row">
      <div className="card reasoning">
        <button className="cardhead" onClick={() => setOpen(!open)}>
          <span className="badge">thinking</span>
          <span className="dim">{open ? "hide" : "show"} reasoning</span>
        </button>
        {open && <pre className="reasoning-body">{text}</pre>}
      </div>
    </div>
  );
}

function statusClass(status: string): string {
  if (status === "completed") return "ok";
  if (status === "failed") return "fail";
  return "run";
}

function CommandCard({ item }: { item: CommandExecutionItem }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="row">
      <div className="card">
        <button className="cardhead" onClick={() => setOpen(!open)}>
          <span className={`badge ${statusClass(item.status)}`}>{item.status}</span>
          <code className="cmd">$ {item.command}</code>
          {item.exit_code !== undefined && (
            <span className="dim">exit {item.exit_code}</span>
          )}
        </button>
        {open && item.aggregated_output && (
          <pre className="output">{item.aggregated_output}</pre>
        )}
      </div>
    </div>
  );
}

function kindBadge(kind: string): string {
  if (kind === "add") return "A";
  if (kind === "delete") return "D";
  return "M";
}

function FileChangeCard({ item }: { item: FileChangeItem }) {
  return (
    <div className="row">
      <div className="card">
        <div className="cardhead">
          <span className={`badge ${statusClass(item.status)}`}>
            patch {item.status}
          </span>
          <span className="dim">{item.changes.length} file(s)</span>
        </div>
        <ul className="filelist">
          {item.changes.map((c, i) => (
            <li key={i}>
              <span className={`kind ${c.kind}`}>{kindBadge(c.kind)}</span>
              <code>{c.path}</code>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function ToolCard({ item }: { item: McpToolCallItem }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="row">
      <div className="card">
        <button className="cardhead" onClick={() => setOpen(!open)}>
          <span className={`badge ${statusClass(item.status)}`}>{item.status}</span>
          <code className="cmd">
            {item.server}.{item.tool}
          </code>
        </button>
        {open && (
          <pre className="output">
            {`args: ${JSON.stringify(item.arguments, null, 2)}`}
            {item.result ? `\n\nresult: ${JSON.stringify(item.result, null, 2)}` : ""}
            {item.error ? `\n\nerror: ${item.error.message}` : ""}
          </pre>
        )}
      </div>
    </div>
  );
}

function TodoCard({ item }: { item: TodoListItem }) {
  return (
    <div className="row">
      <div className="card">
        <div className="cardhead">
          <span className="badge">plan</span>
        </div>
        <ul className="todos">
          {item.items.map((t, i) => (
            <li key={i} className={t.completed ? "done" : ""}>
              <span className="box">{t.completed ? "☑" : "☐"}</span>
              {t.text}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
