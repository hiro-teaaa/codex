import type { ThreadEvent } from "../../../../sdk/typescript/src/events";
import type { SessionInfo, TurnEnded } from "../preload";

declare global {
  interface Window {
    codexApi: {
      info(): Promise<SessionInfo>;
      send(text: string): Promise<void>;
      interrupt(): void;
      reset(): void;
      onEvent(cb: (ev: ThreadEvent) => void): void;
      onTurnStarted(cb: (p: { threadId: string | null }) => void): void;
      onTurnEnded(cb: (p: TurnEnded) => void): void;
      onResetDone(cb: () => void): void;
    };
  }
}

export {};
