"use client";
import { useEffect } from "react";
export function trackEvent(kind: string, assessmentId?: string) {
  try {
    if (
      navigator.doNotTrack === "1" ||
      ("globalPrivacyControl" in navigator && navigator.globalPrivacyControl) ||
      localStorage.getItem("studio:analytics") === "off"
    )
      return;
    void fetch("/api/v1/signals", {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, assessmentId }),
    }).catch(() => {});
  } catch {}
}
export function SignalEvent({
  kind,
  assessmentId,
}: {
  kind: string;
  assessmentId?: string;
}) {
  useEffect(() => {
    trackEvent(kind, assessmentId);
  }, [kind, assessmentId]);
  return null;
}
