"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { AssessmentDTO } from "@/domain/assessment";
import { api, type Me } from "./api";

type SessionState = { data?: Me; error?: unknown; ready: boolean };
type SessionContextValue = SessionState & {
  retry: () => void;
  remember: (sessionId: string, draft: AssessmentDTO) => void;
  updateDraft: (draft: AssessmentDTO) => void;
  submitted: (id: string) => void;
  invalidate: () => void;
};
const SessionContext = createContext<SessionContextValue | null>(null);

// Only the current tab's memory holds this draft. Reloading restores from the API.
// Entitlements and reports always go through their own server-verified requests.
export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ ready: false });
  const revision = useRef(0);
  const cancelPending = useCallback(() => {
    ++revision.current;
  }, []);
  const refresh = useCallback(() => {
    const current = ++revision.current;
    void api<Me>("/api/v1/me").then(
      (data) => {
        if (revision.current === current) setState({ data, ready: true });
      },
      (error) => {
        if (revision.current === current) setState({ error, ready: true });
      },
    );
  }, []);
  useEffect(() => {
    refresh();
    // Revalidate when returning from another tab. A newer save supersedes this read.
    const visible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", visible);
    return () => {
      cancelPending();
      document.removeEventListener("visibilitychange", visible);
    };
  }, [refresh, cancelPending]);
  const invalidate = useCallback(() => {
    ++revision.current;
    setState({ ready: false });
    refresh();
  }, [refresh]);
  return (
    <SessionContext.Provider
      value={{
        ...state,
        retry: refresh,
        invalidate,
        remember(sessionId, draft) {
          ++revision.current;
          setState((old) => ({
            ready: true,
            data: {
              sessionId,
              account:
                old.data?.sessionId === sessionId
                  ? old.data.account
                  : undefined,
              integratedDraft:
                old.data?.sessionId === sessionId
                  ? old.data.integratedDraft
                  : undefined,
              courseDraft:
                old.data?.sessionId === sessionId
                  ? old.data.courseDraft
                  : undefined,
              deskDraft:
                old.data?.sessionId === sessionId
                  ? old.data.deskDraft
                  : undefined,
              draft,
              latestReportId:
                old.data?.sessionId === sessionId
                  ? old.data.latestReportId
                  : null,
              subscription: (old.data?.sessionId === sessionId
                ? old.data.subscription
                : undefined) ?? {
                active: false,
                expiresAt: null,
              },
            },
          }));
        },
        updateDraft(draft) {
          ++revision.current;
          setState((old) =>
            old.data ? { ready: true, data: { ...old.data, draft } } : old,
          );
        },
        submitted(id) {
          ++revision.current;
          setState((old) =>
            old.data
              ? {
                  ready: true,
                  data: { ...old.data, draft: null, latestReportId: id },
                }
              : old,
          );
        },
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSessionResource() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("SessionProvider is required");
  return value;
}
