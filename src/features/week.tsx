"use client";
import { useState } from "react";
import { Check, Clock3, Leaf, Printer, Undo2 } from "lucide-react";
import type { CheckIn, Practice } from "@/domain/practice";
import { api, RequestError } from "./api";
import { Button, ErrorNotice } from "./ui";

export function Week({
  plan,
  initial,
  id,
  reload,
  sample = false,
}: {
  plan: Practice;
  initial: CheckIn[];
  id: string;
  reload: () => void;
  sample?: boolean;
}) {
  const [progress, setProgress] = useState(initial);
  const [day, setDay] = useState(initial.find((c) => !c.completedAt)?.day ?? 1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>();
  const current = plan.sessions.find((s) => s.day === day);
  const record = progress.find((c) => c.day === day);
  const done = progress.filter((c) => c.completedAt).length;
  const total = plan.sessions.reduce((sum, s) => sum + s.minutes, 0);
  async function mark() {
    if (!record || saving) return;
    setSaving(true);
    setError(undefined);
    const completed = !record.completedAt;
    try {
      const updated = sample
        ? {
            ...record,
            version: record.version + 1,
            completedAt: completed ? new Date().toISOString() : null,
          }
        : await api<CheckIn>(`/api/v1/assessments/${id}/practice/${day}`, {
            method: "PUT",
            data: { completed, expectedVersion: record.version },
          });
      setProgress((old) => old.map((c) => (c.day === day ? updated : c)));
    } catch (e) {
      if (e instanceof RequestError && [401, 403, 404].includes(e.status))
        reload();
      else if (e instanceof RequestError && e.status === 0)
        setError(
          new Error("网络暂时不稳定，未收到打卡结果。可以重试或重新载入确认。"),
        );
      else setError(e);
    } finally {
      setSaving(false);
    }
  }
  return (
    <section id="week" className="week" aria-label="第一周练习">
      <div className="week-head">
        <div>
          <span className="card-kicker">WEEK 01 · 居家轻运动</span>
          <h2>第一周练习表</h2>
        </div>
        <button className="print" onClick={() => window.print()}>
          <Printer size={16} />
          打印周计划
        </button>
      </div>
      <p className="reason">{plan.rationale}</p>
      <div className="tracker" aria-live="polite">
        <span>
          已完成 {done} / {progress.length} 次
        </span>
        <progress max={progress.length} value={done} aria-label="练习进度" />
        <span>计划共 {total} 分钟</span>
      </div>
      <div className="week-days" role="group" aria-label="选择计划日">
        {Array.from({ length: 7 }, (_, i) => {
          const d = i + 1,
            s = plan.sessions.find((item) => item.day === d),
            checked = !!progress.find((c) => c.day === d)?.completedAt;
          return (
            <button
              key={d}
              disabled={saving}
              aria-pressed={d === day}
              onClick={() => {
                setDay(d);
                setError(undefined);
              }}
              aria-label={`第 ${d} 天，${s ? s.title + " " + s.minutes + " 分钟" : "休息"}${checked ? "，已完成" : ""}`}
            >
              <span>第 {d} 天</span>
              <b>
                {checked ? (
                  <Check size={19} />
                ) : s ? (
                  s.minutes
                ) : (
                  <Leaf size={18} />
                )}
              </b>
              <small>{checked ? "已完成" : s ? "分钟" : "休息"}</small>
            </button>
          );
        })}
      </div>
      {current && record ? (
        <div className="routine">
          <div>
            <h3>
              第 {day} 天 · {current.title}
            </h3>
            <span>
              <Clock3 size={15} />
              {current.minutes} 分钟，含休息
            </span>
          </div>
          <ol>
            {current.blocks.map((b) => (
              <li key={b.name}>
                <span>{b.minutes} 分钟</span>
                <div>
                  <strong>{b.name}</strong>
                  <p>{b.cue}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mark">
            <Button
              busy={saving}
              busyLabel="正在保存…"
              onClick={mark}
              secondary={!!record.completedAt}
            >
              {record.completedAt ? (
                <>
                  <Undo2 size={16} />
                  撤销打卡
                </>
              ) : (
                <>
                  <Check size={17} />
                  标记完成
                </>
              )}
            </Button>
            <small role="status">
              {sample
                ? "示例打卡仅供体验，刷新即重置"
                : record.completedAt
                  ? "本次已完成，进度已保存"
                  : "完成后打卡，可在同一浏览器继续"}
            </small>
          </div>
          <ErrorNotice error={error} retry={reload} />
        </div>
      ) : (
        <div className="rest">
          <Leaf />
          <h3>第 {day} 天 · 休息</h3>
          <p>今天没有安排练习。前一次没做完，也不用补课。</p>
        </div>
      )}
      <div className="paper-week">
        {plan.sessions.map((s) => (
          <article key={s.day}>
            <h3>
              {progress.find((p) => p.day === s.day)?.completedAt ? "☑" : "□"}{" "}
              第 {s.day} 天 · {s.title} · {s.minutes} 分钟
            </h3>
            {s.blocks.map((b) => (
              <p key={b.name}>
                <strong>
                  {b.name} {b.minutes} 分钟
                </strong>
                　{b.cue}
              </p>
            ))}
          </article>
        ))}
        <p>其他日子休息。{sample ? "本页为虚构示例。" : ""}</p>
      </div>
      <aside>
        使用稳固、防滑、无滚轮的椅子，双脚能平放地面。出现疼痛或头晕请停止。若不确定动作是否合适，请先咨询专业人士。动作参考英国
        NHS 的{" "}
        <a
          href="https://www.nhs.uk/live-well/exercise/sitting-exercises/"
          target="_blank"
          rel="noreferrer"
        >
          坐姿活动 ↗
        </a>{" "}
        和{" "}
        <a
          href="https://www.nhs.uk/live-well/exercise/strength-exercises/"
          target="_blank"
          rel="noreferrer"
        >
          力量练习 ↗
        </a>
        。时长与排期为演示安排。
      </aside>
    </section>
  );
}
