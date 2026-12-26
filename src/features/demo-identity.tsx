"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { AssessmentDTO } from "@/domain/assessment";
import { api } from "./api";
import { useSessionResource } from "./session-context";
import { Button, ErrorNotice } from "./ui";

export function DemoIdentitySwitch({ course = false }: { course?: boolean }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const session = useSessionResource();
  const router = useRouter();
  async function startFresh() {
    setBusy(true);
    setError(undefined);
    try {
      const identity = await api<{ sessionId: string }>(
        "/api/v1/sessions/fresh-demo",
        {
          method: "POST",
          data: { confirm: true },
        },
      );
      // Immediately clear the old tab state, even if creating the new draft fails.
      session.invalidate();
      const draft = await api<AssessmentDTO>("/api/v1/assessments", {
        method: "POST",
        data: { schemaVersion: course ? 4 : 2 },
      });
      if (course) {
        router.push("/desk/" + draft.id);
        return;
      }
      session.remember(identity.sessionId, draft);
      router.push(
        `/quiz/${draft.nextStep === "review" ? "goal" : draft.nextStep}`,
      );
    } catch (failure) {
      setError(failure);
      setBusy(false);
    }
  }
  return (
    <div className="demo-identity">
      {confirming ? (
        <div>
          <p>
            切换后从免费版重新开始。原记录会保留，但在这个浏览器里无法再打开。
          </p>
          <div className="demo-actions">
            <Button
              busy={busy}
              busyLabel="正在创建演示身份…"
              onClick={startFresh}
            >
              确认，使用全新演示身份
            </Button>
            <button
              className="text-button"
              disabled={busy}
              onClick={() => setConfirming(false)}
            >
              取消
            </button>
          </div>
          <ErrorNotice error={error} />
        </div>
      ) : (
        <button className="text-button" onClick={() => setConfirming(true)}>
          用全新演示身份体验免费到解锁流程
        </button>
      )}
    </div>
  );
}
