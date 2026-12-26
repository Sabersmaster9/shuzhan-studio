"use client";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, PenLine } from "lucide-react";
import {
  questions as baseQuestions,
  clockLabel,
  type CourseDraft,
  type Answers,
} from "@/domain/course";
import { Button, ErrorNotice } from "./ui";
import { useSessionResource } from "./session-context";
import { api, RequestError } from "./api";
import {
  integratedQuestions,
  areas,
  type Portrait,
  type Question,
  type IntegratedDraft,
} from "@/domain/integrated";
import { PortraitFields, answerLabel } from "./portrait-fields";
type Value = Portrait[keyof Portrait] | "12" | "stop";
type Responses = Partial<
  Omit<Portrait, "length"> & { length: Portrait["length"] | "12" }
>;
function TimeInput({
  initial,
  day,
  onChange,
}: {
  initial?: number | null;
  day: boolean;
  onChange: (v?: number | null) => void;
}) {
  const [h, hours] = useState(
    initial == null ? "" : String(Math.floor(initial / 60)),
  );
  const [m, minutes] = useState(initial == null ? "" : String(initial % 60));
  const [unknown, setUnknown] = useState(initial === null);
  const sum = Number(h) * 60 + Number(m);
  const valid = (x: string, y: string) =>
    /^\d{0,2}$/.test(x) &&
    /^\d{0,2}$/.test(y) &&
    Number(y) < 60 &&
    Number(x) * 60 + Number(y) <= 1440;
  function update(x: string, y: string) {
    setUnknown(false);
    hours(x);
    minutes(y);
    onChange((x || y) && valid(x, y) ? Number(x) * 60 + Number(y) : undefined);
  }
  return (
    <div className="duration-input">
      <div className="duration-fields">
        <label>
          <input
            inputMode="numeric"
            aria-label="小时"
            placeholder="0"
            value={h}
            onChange={(e) => update(e.target.value, m)}
          />
          小时
        </label>
        <label>
          <input
            inputMode="numeric"
            aria-label="分钟"
            placeholder="00"
            value={m}
            onChange={(e) => update(h, e.target.value)}
          />
          分钟
        </label>
      </div>
      {!valid(h, m) && (
        <p role="alert">请填整数。分钟填 0–59，总时长最多 24 小时。</p>
      )}
      <div className="work-pills">
        {(day
          ? [240, 360, 480, 600, 720]
          : [30, 60, 90, 120, 150, 180, 240]
        ).map((n) => (
          <button
            type="button"
            key={n}
            aria-pressed={!!(h || m) && valid(h, m) && sum === n}
            onClick={() => update(String(Math.floor(n / 60)), String(n % 60))}
          >
            {clockLabel(n)}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={unknown}
          onClick={() => {
            setUnknown(true);
            hours("");
            minutes("");
            onChange(null);
          }}
        >
          没留意
        </button>
      </div>
    </div>
  );
}
export function CourseQuiz({
  initial,
  reload,
}: {
  initial: CourseDraft | IntegratedDraft;
  reload: () => void;
}) {
  const combined = initial.schemaVersion === 5;
  const questions: Question[] = (
    combined ? integratedQuestions : baseQuestions
  ).map((q) => ({
    ...q,
    ...initial.edition?.prompts[
      baseQuestions.findIndex((b) => b.field === q.field)
    ],
  }));
  const [draft, setDraft] = useState(initial);
  const first = questions.findIndex(
    (q) => (initial.answers as Responses)[q.field] === undefined,
  );
  const [index, setIndex] = useState(first < 0 ? questions.length : first);
  const [value, set] = useState<Value | undefined>(
    questions[index]
      ? (draft.answers as Responses)[questions[index].field]
      : undefined,
  );
  const [busy, working] = useState(false),
    [error, fail] = useState<unknown>();
  const [editing, edit] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const router = useRouter(),
    session = useSessionResource();
  const q = questions[index],
    a: Responses = draft.answers;
  const longest = q?.field === "longest" ? value : a.longest;
  const daily = q?.field === "daily" ? value : a.daily;
  const mismatch =
    typeof daily === "number" &&
    typeof longest === "number" &&
    (longest > daily || (combined && longest === 0 && daily > 0));
  const conflict = error instanceof RequestError && error.status === 409;
  const group = combined
    ? index < 3
      ? "工作环境"
      : index < 8
        ? "久坐与体感"
        : index < 11
          ? "身体与活动"
          : "练习安排"
    : index < 2
      ? "工作环境"
      : index < 6
        ? "坐了多久"
        : index < 10
          ? "活动偏好"
          : "课程时长";
  function go(i: number, review = false, answers = a) {
    edit(review);
    setIndex(i);
    set(questions[i] ? answers[questions[i].field] : undefined);
    fail(undefined);
    requestAnimationFrame(() => {
      title.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: "instant" });
    });
  }
  const locked =
    busy ||
    conflict ||
    (!q && questions.some((p) => a[p.field] === undefined)) ||
    value === "stop" ||
    (!!q && value === undefined) ||
    (mismatch && (!q || q.field === "longest"));
  async function next() {
    if (locked) return;
    working(true);
    fail(undefined);
    const url = "/api/v1/assessments/" + draft.id;
    try {
      if (!q) {
        await api(url + "/submit", {
          method: "POST",
          data: { expectedVersion: draft.version },
        });
        session.invalidate();
        router.replace("/results/" + draft.id);
        return;
      }
      const saved = await api<CourseDraft | IntegratedDraft>(
        url + "/steps/" + (combined ? "integrated" : q.field),
        {
          method: "PUT",
          data: { expectedVersion: draft.version, data: { [q.field]: value } },
        },
      );
      setDraft(saved);
      if (editing && saved.schemaVersion === 5) {
        const missing = questions.findIndex(
          (p) => saved.answers[p.field] === undefined,
        );
        if (missing !== -1) {
          go(missing, true, saved.answers);
          return;
        }
      }
      go(
        mismatch && q.field === "daily"
          ? questions.findIndex((p) => p.field === "longest")
          : editing
            ? questions.length
            : index + 1,
        mismatch && editing,
        saved.answers,
      );
    } catch (e) {
      fail(e);
    } finally {
      working(false);
    }
  }
  const selected = Array.isArray(value) ? value : [];
  return (
    <div className="work-quiz new-quiz">
      <div className="work-rail">
        {index === 0 && !editing ? (
          <Link href="/">
            <ArrowLeft size={16} />
            首页
          </Link>
        ) : (
          <button
            disabled={busy}
            onClick={() => go(editing ? questions.length : index - 1)}
          >
            <ArrowLeft size={16} />
            {editing ? "取消" : "上一题"}
          </button>
        )}
        <span>
          {q
            ? group + "　" + (index + 1) + " / " + questions.length
            : "核对资料"}
        </span>
      </div>
      <div className="work-track">
        {questions.map((p, i) => (
          <i key={p.field} data-done={i <= index || a[p.field] !== undefined} />
        ))}
      </div>
      <div className="work-columns">
        <Image
          alt=""
          width={600}
          height={600}
          unoptimized
          priority
          src={"/quiz/" + (q?.art ?? "office") + ".webp"}
        />
        <section>
          <h1 tabIndex={-1} ref={title}>
            {q?.field === "tension" && a.area
              ? "上一个工作日，" + areas[a.area] + "的紧绷感怎么变？"
              : (q?.title ?? "你的工作日")}
          </h1>
          <p>{q?.hint ?? "选一行就能修改。第一节课免费，可以反复练。"}</p>
          {q ? (
            <fieldset key={q.field} disabled={busy} aria-label={q.title}>
              {q.field === "daily" || q.field === "longest" ? (
                <TimeInput
                  initial={a[q.field]}
                  day={q.field === "daily"}
                  onChange={set}
                />
              ) : q.field === "tension" ||
                q.field === "body" ||
                q.field === "training" ||
                q.field === "sleepHours" ? (
                <PortraitFields
                  field={q.field}
                  initial={a[q.field]}
                  onChange={set}
                />
              ) : q.field === "omit" ? (
                <div className="work-options">
                  {[...q.options, ["", "都可以"]].map(([v, t]) => {
                    const checked =
                      Array.isArray(value) &&
                      (v ? selected.some((k) => k === v) : !selected.length);
                    return (
                      <label key={v} data-active={checked}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            set(
                              !v
                                ? []
                                : (q.options
                                    .map(([k]) => k)
                                    .filter((k) =>
                                      k === v
                                        ? !checked
                                        : selected.some((x) => x === k),
                                    ) as Answers["omit"]),
                            )
                          }
                        />
                        <b>{t}</b>
                      </label>
                    );
                  })}
                </div>
              ) : (
                <div className="work-options">
                  {q.options.map(([v, t]) => (
                    <label key={v} data-active={value === v}>
                      <input
                        type="radio"
                        name={q.field}
                        checked={value === v}
                        onChange={() => set(v as Value)}
                      />
                      <span>
                        <b>{t}</b>
                      </span>
                      {value === v && <Check size={17} />}
                    </label>
                  ))}
                </div>
              )}
            </fieldset>
          ) : (
            <div className="work-review">
              {questions.map((p, i) => (
                <button
                  key={p.field}
                  disabled={busy}
                  onClick={() => go(i, true)}
                >
                  <small>{p.name}</small>
                  <b>{answerLabel(p, a[p.field])}</b>
                  <PenLine size={15} />
                </button>
              ))}
            </div>
          )}
          {combined &&
            q?.field === "area" &&
            a.area &&
            value !== a.area &&
            a.tension && (
              <p role="status">更换部位后，需要重新填写体感和工作影响。</p>
            )}
          {value === "stop" && (
            <p role="alert">
              今天先不排课。请向医务人员确认适合的活动。如突然出现持续胸痛或严重呼吸困难，请立即联系当地急救服务。{" "}
              <Link href="/">返回首页</Link>
            </p>
          )}
          {mismatch && (
            <p role="alert">
              有坐下时，最长一次应大于零，且不超过全天坐时。请核对两项时间。
            </p>
          )}
          {q?.field === "longest" && typeof daily === "number" && (
            <button
              disabled={busy}
              className="plain adjust"
              onClick={() =>
                go(
                  questions.findIndex((p) => p.field === "daily"),
                  editing,
                )
              }
            >
              全天共 {clockLabel(daily)} · 修改
            </button>
          )}
          <ErrorNotice error={error} retry={conflict ? reload : undefined} />
          <Button
            busy={busy}
            disabled={locked}
            busyLabel={q ? "正在保存…" : "正在排课…"}
            onClick={next}
          >
            {q
              ? editing
                ? "保存修改"
                : index === questions.length - 1
                  ? "核对资料"
                  : "下一步"
              : combined
                ? "查看报告和第一节课"
                : "查看我的第一节课"}
            <ArrowRight size={18} />
          </Button>
          <small className="work-foot">
            {q
              ? "每一步都会保存，随时可以回来。"
              : "选择稳固无轮的椅子。正在疼痛或受伤，请先暂停练习。"}
          </small>
        </section>
      </div>
    </div>
  );
}
