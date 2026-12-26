"use client";
import { CourseQuiz } from "./course-quiz";
import type { CourseDraft } from "@/domain/course";
import { useState, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, PenLine } from "lucide-react";
import { type DeskDraft, prompts, optionLabel } from "@/domain/desk";
import { api, RequestError } from "./api";
import { useSessionResource } from "./session-context";
import {
  Button,
  ErrorNotice,
  Loading,
  Shell,
  Eyebrow,
  useResource,
} from "./ui";

export function DeskQuiz({ id }: { id: string }) {
  const { data, error, retry } = useResource<
    DeskDraft | CourseDraft | import("@/domain/integrated").IntegratedDraft
  >("/api/v1/assessments/" + encodeURIComponent(id));
  return (
    <Shell>
      <div className="work-wrap">
        {error ? (
          <ErrorNotice error={error} retry={retry} />
        ) : !data ? (
          <Loading />
        ) : data.schemaVersion !== 5 &&
          data.schemaVersion !== 4 &&
          data.schemaVersion !== 3 ? (
          <Link href="/">返回首页继续身体测评</Link>
        ) : data.status === "submitted" ? (
          <Link className="button" href={"/results/" + id}>
            已提交，查看我的计划
          </Link>
        ) : data.schemaVersion === 5 || data.schemaVersion === 4 ? (
          <CourseQuiz initial={data} reload={retry} />
        ) : (
          <Questions initial={data} reload={retry} />
        )}
      </div>
    </Shell>
  );
}
function Questions({
  initial,
  reload,
}: {
  initial: DeskDraft;
  reload: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const first = prompts.findIndex((q) => !initial.answers[q.field]);
  const [step, setStep] = useState(first === -1 ? prompts.length : first);
  const [editing, setEditing] = useState(false);
  const [choice, select] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const router = useRouter();
  const { invalidate } = useSessionResource();
  const heading = useRef<HTMLHeadingElement>(null);
  const question = prompts[step];
  const selected = question
    ? (choice ?? draft.answers[question.field])
    : undefined;
  function go(i: number) {
    select(undefined);
    setError(undefined);
    setStep(i);
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: "instant" });
    });
  }
  async function save() {
    if (busy) return;
    setBusy(true);
    setError(undefined);
    const url = "/api/v1/assessments/" + draft.id;
    try {
      if (!question) {
        await api(url + "/submit", {
          method: "POST",
          data: { expectedVersion: draft.version },
        });
        invalidate();
        router.replace("/results/" + draft.id);
        return;
      }
      if (!selected) return;
      const updated = await api<DeskDraft>(url + "/steps/" + question.field, {
        method: "PUT",
        data: {
          expectedVersion: draft.version,
          data: { [question.field]: selected },
        },
      });
      setDraft(updated);
      go(editing ? prompts.length : step + 1);
      setEditing(false);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  const conflict = error instanceof RequestError && error.status === 409;
  return (
    <div className="work-quiz">
      <div className="work-rail">
        {step === 0 && !editing ? (
          <Link href="/">
            <ArrowLeft size={16} /> 首页
          </Link>
        ) : (
          <button
            disabled={busy}
            onClick={() => {
              go(editing ? prompts.length : step - 1);
              setEditing(false);
            }}
          >
            <ArrowLeft size={16} />
            {editing ? "取消修改" : "上一题"}
          </button>
        )}
        <span>
          工位轻运动　{question ? "0" + (step + 1) + " / 05" : "确认日程"}
        </span>
      </div>
      <div className="work-track">
        {prompts.map((p, i) => (
          <i key={p.field} data-done={step >= i || !!draft.answers[p.field]} />
        ))}
      </div>
      <div className="work-columns">
        <Image
          src={"/quiz/" + (question?.art ?? "open") + ".webp"}
          alt=""
          width={621}
          height={621}
          priority
          unoptimized
        />
        <section>
          <Eyebrow>{question ? "回想最近一个工作日" : "你的工作日"}</Eyebrow>
          <h1 ref={heading} tabIndex={-1}>
            {question?.title ?? "这样安排，适合你吗？"}
          </h1>
          <p>
            {question?.hint ??
              "点任意一行都可以修改。生成后可以免费跟练第一天。"}
          </p>
          {question ? (
            <div
              role="radiogroup"
              aria-label={question.title}
              className="work-options"
            >
              {question.options.map(([value, title, copy]) => (
                <label key={value} data-active={selected === value}>
                  <input
                    type="radio"
                    disabled={busy}
                    name={question.field}
                    checked={selected === value}
                    onChange={() => select(value)}
                  />
                  <span>
                    <b>{title}</b>
                    <small>{copy}</small>
                  </span>
                  {selected === value && <Check size={19} />}
                </label>
              ))}
            </div>
          ) : (
            <div className="work-review">
              {prompts.map(({ field }, i) => (
                <button
                  key={field}
                  disabled={busy}
                  onClick={() => {
                    setEditing(true);
                    go(i);
                  }}
                >
                  <small>
                    {["重点", "连续坐姿", "空间", "空档", "开始时机"][i]}
                  </small>
                  <b>{optionLabel(field, draft.answers[field]!)}</b>
                  <PenLine size={15} />
                </button>
              ))}
            </div>
          )}
          <ErrorNotice error={error} retry={conflict ? reload : undefined} />
          <Button
            busy={busy}
            disabled={conflict || (!!question && !selected)}
            onClick={save}
          >
            {!question
              ? "生成我的工位方案"
              : editing
                ? "保存修改"
                : "保存并继续"}
            <ArrowRight size={17} />
          </Button>
          <small className="work-foot">
            {question
              ? "继续后自动保存 · 同一浏览器可续填"
              : "适用于能自主轻松活动的成年人。若正在疼痛、受伤或有活动限制，请先咨询专业人士。"}
          </small>
        </section>
      </div>
    </div>
  );
}
