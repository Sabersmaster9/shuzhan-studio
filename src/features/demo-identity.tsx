"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { AssessmentDTO } from "@/domain/assessment";
import { api } from "./api";
import { useSessionResource } from "./session-context";
import { Button, ErrorNotice } from "./ui";

export function DemoIdentitySwitch() {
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
        data: { schemaVersion: 2 },
      });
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
            将切换当前浏览器的匿名身份，从免费摘要重新体验。原记录不会删除，但此浏览器将不再持有原身份的访问凭据。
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
