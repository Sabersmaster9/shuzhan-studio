"use client";
import { useSessionResource } from "./session-context";
import { SignalEvent } from "./signals";
import { useState, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Check as Tick,
  LockKeyhole,
  ChevronDown,
  Undo2,
} from "lucide-react";
import {
  type Check,
  type CourseDTO,
  type Effort,
  lessonSteps,
  moves,
} from "@/domain/course";
import type { Routine } from "@/domain/desk";
import { PLAN } from "@/domain/report";
import { Button, ErrorNotice, Shell, CheckLine, BackLink } from "./ui";
import { api } from "./api";
import { Calendar } from "./desk-report";
import { LessonPlayer, phase } from "./lesson-player";

const feedback = { light: "太轻松", right: "刚刚好", hard: "有点累" };
import { PersonalReview } from "./insights";
export function CourseExample({
  preview,
  full,
}: {
  preview: CourseDTO;
  full: CourseDTO;
}) {
  const [open, setOpen] = useState(true);
  return (
    <Shell>
      <div className="wrap sample-bar">
        <div>
          <b>课表示例 · 体验用</b>
          <p>笔记本办公 · 肩颈紧 · 每天 10 分钟</p>
        </div>
        <div>
          <button aria-pressed={!open} onClick={() => setOpen(false)}>
            免费体验
          </button>
          <button aria-pressed={open} onClick={() => setOpen(true)}>
            完整课表
          </button>
        </div>
        <Link href="/">
          定制我的课程 <ArrowRight size={16} />
        </Link>
      </div>
      <CourseReport
        data={open ? full : preview}
        sample
        key={String(open)}
        reload={() => setOpen(true)}
      />
    </Shell>
  );
}
export function CourseReport({
  data,
  sample = false,
  reload,
}: {
  data: CourseDTO;
  sample?: boolean;
  reload: () => void;
}) {
  const { data: me } = useSessionResource();
  const s = data.summary,
    full = data.access === "full" ? data.details : null;
  const [records, save] = useState<Check[]>(full?.checkins ?? []);
  const [day, choose] = useState(records.find((r) => !r.completedAt)?.day ?? 1);
  const [routine, select] = useState<Routine>(
    records.find((r) => r.day === day)?.routine ?? "regular",
  );
  const [effort, rate] = useState<Effort>();
  const [busy, working] = useState(false),
    [error, fail] = useState<unknown>();
  const review = useRef<HTMLDivElement>(null);
  const lesson = full?.days[day - 1] ?? s.first,
    steps = lessonSteps(lesson, routine);
  const short = full?.days[0].quick?.length ?? 10;
  const variants = {
    regular: "原课表",
    quiet: "全坐姿",
    quick: short + " 分钟版",
  };
  const info = s.insights;
  const note = info
    ? [
        info.when,
        "本周想" +
          info.goal +
          "。" +
          (info.priority === "release"
            ? "留意" + info.area + "在练习前后的感觉。"
            : info.priority === "move"
              ? "用到腿脚时，留意左右两边的感觉。"
              : "做几次就歇一歇，轻松呼吸。"),
        lesson.title === "双腿和脚踝"
          ? info.context + "今天先活动双腿和脚踝。"
          : s.tip,
        lesson.title === "双腿和脚踝"
          ? "今天多活动腿脚。" + s.rhythm
          : "回到" + info.area + "，看看这几天的感受。" + s.rhythm,
        "练完这一节，和第一天比一比。" + info.review,
      ][day - 1]
    : null;
  const completedDays = records.filter((r) => r.completedAt);
  const count = completedDays.length;
  const minutes = completedDays.reduce(
    (sum, r) => sum + (r.routine === "quick" ? short : s.duration),
    0,
  );
  const record = records.find((r) => r.day === day);
  const prev = records.find((r) => r.day === day - 1);
  const n = steps.length,
    edge = n === 5 ? 1 : 2;
  const selectDay = (d: number) => {
    choose(d);
    select(records.find((r) => r.day === d)?.routine ?? "regular");
    rate(undefined);
    fail(undefined);
  };
  async function mark(completed: boolean) {
    if (!record || busy) return;
    working(true);
    fail(undefined);
    try {
      const values = completed ? { routine, effort } : {};
      const updated: Check = sample
        ? {
            day,
            version: record.version + 1,
            completedAt: completed ? new Date().toISOString() : null,
            ...values,
          }
        : await api<Check>(
            "/api/v1/assessments/" + data.assessmentId + "/practice/" + day,
            {
              method: "PUT",
              data: { completed, expectedVersion: record.version, ...values },
            },
          );
      save((old) => old.map((r) => (r.day === day ? updated : r)));
      rate(undefined);
    } catch (e) {
      fail(e);
    } finally {
      working(false);
    }
  }
  return (
    <div className="course-page">
      {!sample && <SignalEvent kind="view" assessmentId={data.assessmentId} />}
      {s.insights && (
        <PersonalReview data={data} a={s.insights} sample={sample} />
      )}
      <div className="course-top" id="my-plan">
        <div>
          <span className="kicker">
            工作日轻运动 ·{" "}
            {s.seated || routine === "quiet" ? "全程坐姿" : "坐姿与站姿"}
          </span>
          {s.insights ? <h2>你的五日课表</h2> : <h1>你的五日课表</h1>}
        </div>
        {full ? (
          <div className="course-meter">
            <span>
              已完成 {count} / 5 节{count > 0 && " · " + minutes + " 分钟"}
            </span>
            <progress value={count} max="5" />
          </div>
        ) : (
          <span>
            首节免费　
            <a className="unlock-link" href="#plans">
              查看完整方案 ↓
            </a>
          </span>
        )}
      </div>
      <nav className="days-strip" aria-label="选择课程">
        {s.outline.map((title, i) => {
          const locked = !full && i > 0;
          return (
            <button
              key={i}
              aria-pressed={i + 1 === day}
              disabled={busy || locked}
              onClick={() => selectDay(i + 1)}
            >
              <span>
                第 {i + 1} 天
                {locked ? (
                  <LockKeyhole size={13} />
                ) : records.find((r) => r.day === i + 1)?.completedAt ? (
                  <Tick size={16} />
                ) : null}
              </span>
              <b>{title}</b>
            </button>
          );
        })}
      </nav>
      <div className="course-columns">
        <section className="course-detail">
          <div className="featured-class">
            <Image
              alt=""
              unoptimized
              width={480}
              height={480}
              src={"/quiz/" + moves[steps[edge]].art + ".webp"}
            />
            <div>
              <span className="kicker">
                第 {day} 天　/　{n} 分钟
              </span>
              <h2>{lesson.title}</h2>
              <p>
                {[...new Set(steps.slice(edge, -edge))]
                  .slice(0, 3)
                  .map((m) => moves[m].title)
                  .join("、")}
                等。
                <br />
                每组活动 {s.active} 秒，休息 {60 - s.active} 秒。
                <br />
                准备一把稳固无轮的椅子。
              </p>
              {(lesson.quiet || lesson.quick) && (
                <div className="choices">
                  {(["regular", "quiet", "quick"] as const).map((k) =>
                    k === "regular" || lesson[k] ? (
                      <button
                        key={k}
                        disabled={busy}
                        aria-pressed={routine === k}
                        onClick={() => select(k)}
                      >
                        {variants[k]}
                      </button>
                    ) : null,
                  )}
                </div>
              )}
              <LessonPlayer
                key={day + routine}
                track={sample ? undefined : data.assessmentId}
                active={s.active}
                steps={steps}
                title={lesson.title}
                cta="开始跟练"
                storage={
                  sample
                    ? undefined
                    : [data.assessmentId, day, routine].join("-")
                }
                finish={
                  record && !record.completedAt
                    ? () => review.current?.focus()
                    : undefined
                }
              />
            </div>
          </div>
          {note && <p className="lesson-note">{note}</p>}
          {!record?.completedAt && prev?.effort === "light" && (
            <p className="coach">
              上一节比较轻松。这次试试把动作放慢，留意左右两侧的感觉。
            </p>
          )}
          {!record?.completedAt && prev?.effort === "right" && (
            <p className="coach">上一节的节奏刚刚好。今天也按这个节奏来。</p>
          )}
          {!record?.completedAt && prev?.effort === "hard" && (
            <p className="coach">
              上一节你觉得有点累。今天
              {lesson.quick ? "可以选 " + short + " 分钟版，也可以" : "可以"}
              少做几次，提早休息。
            </p>
          )}
          <div className="segments">
            {[0, edge, n - edge].map((start, i) => {
              const end = [edge, n - edge, n][i];
              return (
                <details key={day + routine + i} open={!full && i === 0}>
                  <summary>
                    <b>{phase(start, n)}</b>
                    <span>{end - start} 分钟</span>
                    <ChevronDown size={17} />
                  </summary>
                  {steps.slice(start, end).map((m, j) => (
                    <div key={j}>
                      <Image
                        unoptimized
                        alt=""
                        width={64}
                        height={64}
                        src={"/quiz/" + moves[m].art + ".webp"}
                      />
                      <div>
                        <b>
                          {j + start}:00　{moves[m].title}
                        </b>
                        <p>{moves[m].cue}</p>
                      </div>
                    </div>
                  ))}
                </details>
              );
            })}
          </div>
          {record && (
            <div className="course-feedback" ref={review} tabIndex={-1}>
              {record.completedAt ? (
                <>
                  <strong>
                    <Tick size={18} /> 第 {day} 天已完成 ·{" "}
                    {variants[record.routine ?? "regular"]}
                    {record.effort && " · " + feedback[record.effort]}
                  </strong>
                  <button disabled={busy} onClick={() => mark(false)}>
                    <Undo2 size={16} />
                    撤销记录
                  </button>
                  {count === 5 ? (
                    <p>五节都练完了。想重温哪一节，点上面的课表就能再练。</p>
                  ) : (
                    <button
                      className="button secondary"
                      disabled={busy}
                      onClick={() => {
                        selectDay(records.find((r) => !r.completedAt)!.day);
                        document.getElementById("my-plan")?.scrollIntoView();
                      }}
                    >
                      看下一节 <ArrowRight size={16} />
                    </button>
                  )}
                </>
              ) : (
                <>
                  <h3>练完感觉怎么样？</h3>
                  <div className="choices">
                    {(Object.keys(feedback) as Effort[]).map((k) => (
                      <button
                        disabled={busy}
                        key={k}
                        aria-pressed={effort === k}
                        onClick={() => rate(effort === k ? undefined : k)}
                      >
                        {feedback[k]}
                      </button>
                    ))}
                  </div>
                  <Button busy={busy} onClick={() => mark(true)}>
                    标记已完成
                  </Button>
                </>
              )}
              <ErrorNotice error={error} retry={reload} />
            </div>
          )}
        </section>
        <aside className="course-side">
          <div className="desk-notes">
            <h2>上一个工作日</h2>
            <div className="figures">
              <div>
                工作时坐了<b>{s.daily}</b>
              </div>
              <div>
                最长一次<b>{s.longest}</b>
              </div>
            </div>
            <p>
              {s.share != null &&
                s.share > 0 &&
                "最长的这一次，约占全天坐着时间的 " + s.share + "%。"}
              {s.breaks}
            </p>
            <h3>工位怎么调</h3>
            <p>{s.tip}</p>
            <h3>这周怎么练</h3>
            <p>
              {s.rhythm}
              {s.habit}
            </p>
            {s.omit !== "没有" && <p>已跳过{s.omit}。</p>}
            <Link href="/about">了解排课依据 ↗</Link>
          </div>
          {full ? (
            <Calendar
              days={full.days.map((d) => ({ ...d, minutes: d.steps.length }))}
            />
          ) : (
            <div className="get-course" id="plans">
              <h2>接下来四天练什么？</h2>
              <p>
                {s.outline.slice(1).join("、")}。每节 {s.duration} 分钟。
              </p>
              <ul className="check-list">
                {data.benefits.slice(1).map((b) => (
                  <CheckLine key={b}>{b}</CheckLine>
                ))}
              </ul>
              {sample ? (
                <button className="button" onClick={reload}>
                  体验完整课表
                </button>
              ) : (
                <Link
                  className="button"
                  href={"/checkout?assessment=" + data.assessmentId}
                >
                  解锁五日课表 <ArrowRight size={16} />
                </Link>
              )}
              <small>演示价 ¥{PLAN.priceCny} / 30 天 · 实付 ¥0</small>
            </div>
          )}
        </aside>
      </div>
      <div className="home-resume">
        <Link href="/">重新定制课程 →</Link>
        {!sample && me && !me.account && (
          <Link href="/account?register=1">注册后跨设备查看</Link>
        )}
        {!sample && <Link href="/history">历史报告</Link>}
      </div>
    </div>
  );
}
export function CourseCheckout({
  course,
  busy,
  error,
  pay,
}: {
  course: CourseDTO;
  busy: boolean;
  error: unknown;
  pay: () => void;
}) {
  const url = "/results/" + course.assessmentId;
  return (
    <Shell compact>
      <div className="checkout-wrap course-buy">
        <SignalEvent kind="checkout" assessmentId={course.assessmentId} />
        <BackLink href={url}>返回课表</BackLink>
        <div className="checkout-grid">
          <div>
            <span className="kicker">工作日轻运动</span>
            <h1>五天，每天 {course.summary.duration} 分钟</h1>
            <p>
              第一节随时免费练。解锁后，五节课可以换着练，也可以按新的作息重新排课。
            </p>
            <div className="mini-list">
              {course.summary.outline.map((t, i) => (
                <div key={i}>
                  <Image
                    width={60}
                    height={60}
                    unoptimized
                    alt=""
                    src={
                      "/quiz/" +
                      [
                        moves[
                          course.summary.first.steps[
                            course.summary.duration === 5 ? 1 : 2
                          ]
                        ].art,
                        "hands",
                        "ankle",
                        "open",
                        "reset",
                      ][i] +
                      ".webp"
                    }
                  />
                  <span>
                    <small>第 {i + 1} 天</small>
                    <b>{t}</b>
                  </span>
                  <small>
                    {i ? course.summary.duration + " 分钟" : "免费"}
                  </small>
                </div>
              ))}
            </div>
          </div>
          <section className="pricing-card">
            <h2>30 天课程通行证</h2>
            <div className="price">
              <span>¥</span>
              {PLAN.priceCny}
              <small>/ 30 天</small>
            </div>
            <ul className="pricing-list">
              {course.benefits.map((b) => (
                <li key={b}>
                  <Tick size={16} />
                  {b}
                </li>
              ))}
            </ul>
            <p>模拟支付，实付 ¥0，不自动续费。</p>
            <p>游客记录保存在当前浏览器对应的身份下。注册后可跨设备查看。</p>
            <ErrorNotice error={error} />
            {course.subscription.active ? (
              <Link className="button" href={url}>
                查看已解锁课表
              </Link>
            ) : (
              <Button busy={busy} busyLabel="正在解锁…" onClick={pay}>
                模拟支付并解锁 <ArrowRight size={18} />
              </Button>
            )}
          </section>
        </div>
      </div>
    </Shell>
  );
}
