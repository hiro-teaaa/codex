#!/usr/bin/env node
// Minimal stand-in for the `codex` binary so the GUI can be demoed/tested
// offline (no auth, no network). It mimics `codex exec --experimental-json`:
// reads the prompt from stdin and streams JSONL ThreadEvents to stdout,
// matching codex-rs/exec/src/exec_events.rs shapes.

import { setTimeout as sleep } from "node:timers/promises";

function emit(event) {
  process.stdout.write(JSON.stringify(event) + "\n");
}

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8").trim();
}

async function main() {
  const prompt = await readStdin();

  emit({ type: "thread.started", thread_id: "mock-thread-1" });
  emit({ type: "turn.started" });
  await sleep(150);

  emit({
    type: "item.completed",
    item: {
      id: "r1",
      type: "reasoning",
      text:
        "The user asked: " +
        JSON.stringify(prompt) +
        ".\nI'll inspect the repo, run a quick check, then summarize.",
    },
  });
  await sleep(150);

  emit({
    type: "item.completed",
    item: {
      id: "todo1",
      type: "todo_list",
      items: [
        { text: "Inspect project files", completed: true },
        { text: "Run tests", completed: false },
        { text: "Summarize findings", completed: false },
      ],
    },
  });
  await sleep(150);

  const cmd = "ls -1 && echo done";
  emit({
    type: "item.started",
    item: {
      id: "c1",
      type: "command_execution",
      command: cmd,
      aggregated_output: "",
      status: "in_progress",
    },
  });
  await sleep(400);
  emit({
    type: "item.completed",
    item: {
      id: "c1",
      type: "command_execution",
      command: cmd,
      aggregated_output: "README.md\npackage.json\nsrc\ndone\n",
      exit_code: 0,
      status: "completed",
    },
  });
  await sleep(150);

  emit({
    type: "item.completed",
    item: {
      id: "f1",
      type: "file_change",
      status: "completed",
      changes: [
        { path: "src/index.ts", kind: "update" },
        { path: "src/new_feature.ts", kind: "add" },
        { path: "src/legacy.ts", kind: "delete" },
      ],
    },
  });
  await sleep(150);

  emit({
    type: "item.completed",
    item: { id: "w1", type: "web_search", query: "codex sdk streaming events" },
  });
  await sleep(150);

  emit({
    type: "item.completed",
    item: {
      id: "a1",
      type: "agent_message",
      text:
        "Done. I inspected the project, ran `ls`, and staged 3 file changes.\n\n" +
        "You asked: " +
        JSON.stringify(prompt) +
        "\n\nThis response was produced by the offline mock codex.",
    },
  });

  emit({
    type: "turn.completed",
    usage: {
      input_tokens: 428,
      cached_input_tokens: 128,
      cache_write_input_tokens: 0,
      output_tokens: 96,
      reasoning_output_tokens: 40,
    },
  });
}

main().then(
  () => process.exit(0),
  (err) => {
    process.stderr.write(String(err?.stack || err) + "\n");
    process.exit(1);
  },
);
