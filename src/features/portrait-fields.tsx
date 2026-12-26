"use client";
import { useState } from "react";
import {
  integratedSchema,
  moments,
  type Portrait,
  type Question,
} from "@/domain/integrated";
import { clockLabel } from "@/domain/course";
import { api } from "./api";

type Form = "body" | "training" | "sleepHours" | "tension";
type Value = Portrait[Form];
type Entry = [string, string, string, string];
const groups: Record<Form, Entry[]> = {
  body: [
    ["age", "年龄", "岁", "18–80"],
    ["heightCm", "身高", "cm", "120–230"],
    ["weightKg", "体重", "kg", "35–250"],
    ["waistCm", "腰围", "cm", "35–220"],
  ],
  sleepHours: [["sleepHours", "每天平均睡眠", "小时", "0–24"]],
  training: [
    ["moderateMinutes", "中等强度 · 能说话，难唱歌", "分钟", "如快走"],
    ["vigorousMinutes", "高强度 · 说几句话就得换气", "分钟", "如跑步"],
    ["strengthDays", "主要肌群的力量训练", "天", "0–7"],
  ],
  tension: moments.map((m, i) => [String(i), m, "分", "0–10"]),
};
function format(field: Form, value?: Value) {
  return Object.fromEntries(
    groups[field].map(([k]) => [
      k,
      String(
        (value != null && typeof value === "object"
          ? (value as Record<string, number | null>)[k]
          : value) ?? "",
      ),
    ]),
  );
}
function parse(field: Form, raw: Record<string, string>) {
  const entries = groups[field].map(
    ([k]) =>
      [
        k,
        raw[k] === ""
          ? null
          : /^\d+(\.\d)?$/.test(raw[k])
            ? Number(raw[k])
            : NaN,
      ] as const,
  );
  const result = integratedSchema.shape[field].safeParse(
    field === "sleepHours"
      ? entries[0][1]
      : field === "tension"
        ? entries.map(([, n]) => n)
        : Object.fromEntries(entries),
  );
  return result.success ? result.data : undefined;
}
export function answerLabel(
  q: Question,
  v: Portrait[keyof Portrait] | "12" | undefined,
) {
  if (v === undefined) return "待填写";
  if (["tension", "sleepHours", "body", "training"].includes(q.field)) {
    const f = q.field as Form,
      r = format(f, v as Value);
    return (
      groups[f]
        .filter(([k]) => r[k])
        .map(
          ([k, t, u]) =>
            (f === "training" ? t.split(" · ")[0] : f === "tension" ? t : "") +
            r[k] +
            u,
        )
        .join(" · ") || "未记录"
    );
  }
  if (typeof v === "number" || v === null) return clockLabel(v);
  if (Array.isArray(v))
    return (
      q.options
        .filter(([k]) => (v as string[]).includes(k))
        .map(([, t]) => t)
        .join("、") || "没有"
    );
  return q.options.find(([k]) => v === k)?.[1];
}
export function PortraitFields({
  field,
  initial,
  onChange,
}: {
  field: Form;
  initial?: Value;
  onChange: (v?: Value) => void;
}) {
  const [raw, set] = useState(() => format(field, initial));
  const [notice, note] = useState("");
  const [loading, load] = useState(false);
  const [skipped, skip] = useState(
    initial !== undefined && Object.values(raw).every((v) => v === ""),
  );
  function update(r: Record<string, string>, empty = false) {
    set(r);
    skip(empty);
    onChange(
      empty || Object.values(r).some(Boolean) ? parse(field, r) : undefined,
    );
  }
  async function reuse() {
    load(true);
    try {
      const r = await api<{ date: string; body: Portrait["body"] | null }>(
        "/api/v1/measurements",
      );
      if (!r.body) {
        note("上次没有记录身体数据。");
        return;
      }
      update(format("body", r.body));
      note(
        "已带入 " +
          new Date(r.date).toLocaleDateString("zh-CN") +
          " 的数据。请确认年龄和测量值仍然准确。",
      );
    } catch {
      note("暂时无法读取，可以手动填。");
    } finally {
      load(false);
    }
  }
  return (
    <div className={"portrait-input " + field}>
      {groups[field].map(([k, t, u, range]) =>
        field === "tension" ? (
          <div className="ratings" role="group" aria-label={t} key={k}>
            <b>{t}</b>
            <div>
              {Array.from({ length: 11 }, (_, i) => (
                <button
                  type="button"
                  key={i}
                  aria-pressed={raw[k] === String(i)}
                  onClick={() =>
                    update({
                      ...raw,
                      [k]: raw[k] === String(i) ? "" : String(i),
                    })
                  }
                >
                  {i}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <label key={k}>
            <span>{t}</span>
            <input
              aria-label={t}
              inputMode={
                field === "training" || k === "age" ? "numeric" : "decimal"
              }
              placeholder={range}
              value={raw[k]}
              disabled={loading}
              onChange={(e) => update({ ...raw, [k]: e.target.value.trim() })}
            />
            {u}
          </label>
        ),
      )}
      {parse(field, raw) === undefined && (
        <p role="alert">
          {field === "training"
            ? "请填整数。每周有氧合计最多 10080 分钟，力量训练 0–7 天。"
            : "请按提示范围填写，年龄用整数，其他数值最多一位小数。"}
        </p>
      )}
      <div className="work-pills">
        {field === "body" && (
          <button type="button" disabled={loading} onClick={reuse}>
            {loading ? "正在读取…" : "带入上次身体数据"}
          </button>
        )}
        {field === "sleepHours" &&
          [5, 6, 7, 8, 9].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={raw.sleepHours === String(n)}
              onClick={() => update({ sleepHours: String(n) })}
            >
              {n} 小时
            </button>
          ))}
        <button
          type="button"
          disabled={loading}
          aria-pressed={skipped}
          onClick={() => update(format(field), true)}
        >
          {skipped ? "已跳过" : "本页跳过"}
        </button>
      </div>
      {notice && <small role="status">{notice}</small>}
    </div>
  );
}
