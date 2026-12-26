"use client";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, ArrowRight, CalendarPlus, Undo2 } from "lucide-react";
import {
  type DeskResult,
  type DeskCheck,
  type Routine,
  type Break,
  moves,
  routineSteps,
} from "@/domain/desk";
import { calendar, workdays } from "@/domain/calendar";
import { PLAN } from "@/domain/report";
import { Button, CheckLine, ErrorNotice, Eyebrow, Shell } from "./ui";
import { api } from "./api";
import { Player } from "./desk-player";
import { DemoIdentitySwitch } from "./demo-identity";
const guidance = [
  "找一个最容易记住的开始信号。今天只试一次，感受是否方便。",
  "留意空间。旁边有人或走道拥挤时，留在座位上也可以活动。",
  "看看哪段最容易被打断。下次选更短的空档，做完就休息。",
  "在开始下一件事之前给自己留一点时间。错过一次，不需要补做。",
  "回顾这几次的选择。保留最容易做到的那一版，下周继续。",
];
export function DeskExample({
  full,
  preview,
}: {
  full: DeskResult;
  preview: DeskResult;
}) {
  const [open, setOpen] = useState(true);
  return (
    <Shell>
      <div className="wrap sample-bar">
        <div>
          <b>工位报告示例 · 虚构数据</b>
          <p>会议多 · 能离座 · 每次 2 分钟</p>
        </div>
        <div>
          <button aria-pressed={!open} onClick={() => setOpen(false)}>
            免费摘要
          </button>
          <button aria-pressed={open} onClick={() => setOpen(true)}>
            完整报告
          </button>
        </div>
        <Link href="/">
          返回首页 <ArrowRight size={15} />
        </Link>
      </div>
      <DeskReport
        key={String(open)}
        data={open ? full : preview}
        sample
        unlock={() => setOpen(true)}
        reload={() => setOpen(true)}
      />
    </Shell>
  );
}
function Calendar({ days }: { days: Break[] }) {
  const [first, choose] = useState(() => {
    const now = new Date();
    now.setDate(now.getDate() + 1);
    return [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("-");
  });
  const [time, setTime] = useState("10:30");
  const dates = workdays(first);
  function download() {
    const url = URL.createObjectURL(
      new Blob([calendar(days, first, time, new Date())], {
        type: "text/calendar;charset=utf-8",
      }),
    );
    const link = document.createElement("a");
    link.download = "shuzhan-workdays.ics";
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  return (
    <details className="calendar-box">
      <summary>
        <CalendarPlus size={19} /> 把 5 次小休息加入日历
      </summary>
      <p>
        从所选日期起跳过周六、周日，按导入设备的当地时间安排常规版。标题只写「舒展一下」和天数。请导入下载的
        .ics 文件，提醒取决于日历设置。
      </p>
      <div>
        <label>
          开始日期
          <input
            type="date"
            min="2000-01-01"
            max="2099-12-31"
            value={first}
            onChange={(e) => choose(e.target.value)}
          />
        </label>
        <label>
          每天时间
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
        </label>
        <Button disabled={!dates.length || !time} onClick={download} secondary>
          下载日历
        </Button>
      </div>
      <small>{dates.length ? dates.join("　") : "请检查日期"}</small>
    </details>
  );
}
const labels = { regular: "常规版", quiet: "座位版", quick: "忙碌版" };
export function DeskReport({
  data,
  reload,
  sample = false,
  unlock,
}: {
  data: DeskResult;
  reload: () => void;
  sample?: boolean;
  unlock?: () => void;
}) {
  const { summary: s } = data;
  const full = data.access === "full";
  const days = full ? data.details.days : [s.first];
  const [records, setRecords] = useState<DeskCheck[]>(
    full ? data.details.checkins : [],
  );
  const [day, setDay] = useState(records.find((r) => !r.completedAt)?.day ?? 1);
  const [variant, setVariant] = useState<Routine>(
    records.find((r) => r.day === day)?.routine ?? "regular",
  );
  const [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>();
  const current = days[day - 1],
    record = records.find((r) => r.day === day);
  const steps = routineSteps(current, variant);
  const completed = records.filter((r) => r.completedAt);
  const minutes = completed.reduce(
    (sum, c) =>
      sum + routineSteps(days[c.day - 1], c.routine ?? "regular").length / 2,
    0,
  );
  const walking = completed.filter((c) =>
    routineSteps(days[c.day - 1], c.routine ?? "regular").includes("walk"),
  ).length;
  async function mark() {
    if (!record || busy) return;
    setBusy(true);
    setError(undefined);
    const completed = !record.completedAt;
    try {
      const next: DeskCheck = sample
        ? {
            day,
            version: record.version + 1,
            completedAt: completed ? new Date().toISOString() : null,
            ...(completed ? { routine: variant } : {}),
          }
        : await api<DeskCheck>(
            "/api/v1/assessments/" + data.assessmentId + "/practice/" + day,
            {
              method: "PUT",
              data: {
                completed,
                expectedVersion: record.version,
                ...(completed ? { routine: variant } : {}),
              },
            },
          );
      setRecords((old) => old.map((r) => (r.day === day ? next : r)));
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  function choose(n: number) {
    setDay(n);
    setVariant(records.find((c) => c.day === n)?.routine ?? "regular");
    setError(undefined);
  }
  const variants: Routine[] = ["regular"];
  if (!s.seated) variants.push("quiet");
  if (s.duration > 1) variants.push("quick");
  return (
    <div id="office-plan" className="work-wrap work-report">
      <div className="work-heading">
        <div>
          <Eyebrow>
            {full ? "我的 5 日计划" : "免费体验 · 第一天"}　/　工位轻运动
          </Eyebrow>
          <h1>
            {s.label}
            <span>，从{s.duration} 分钟开始</span>
          </h1>
        </div>
        {!sample && (
          <Link href="/">
            返回首页 <ArrowRight size={15} />
          </Link>
        )}
      </div>
      <section className="desk-insight">
        <div>
          <strong>你的工作节奏</strong>
          <p>{s.bout}</p>
        </div>
        <div>
          <strong>
            {s.cue} · 留出 {s.duration} 分钟
          </strong>
          <p>
            {s.why}
            {s.seated
              ? "坐着也能活动，但不会计作离座。"
              : "走道不方便时，留在座位上也可以。"}
          </p>
        </div>
      </section>
      {full && (
        <>
          <div className="plan-count">
            <h2>接下来的 5 个工作日</h2>
            <span role="status">已完成 {completed.length} / 5 次</span>
          </div>
          <div className="desk-days">
            {days.map((d) => (
              <button
                key={d.day}
                disabled={busy}
                aria-pressed={d.day === day}
                onClick={() => choose(d.day)}
              >
                <span>
                  第 {d.day} 天
                  {records.find((r) => r.day === d.day)?.completedAt && (
                    <Check size={16} />
                  )}
                </span>
                <small>{d.anchor}</small>
              </button>
            ))}
          </div>
        </>
      )}
      <section className="desk-session">
        <div className="session-side">
          <Image
            alt=""
            width={385}
            height={385}
            src={"/quiz/" + moves[steps[0]].art + ".webp"}
            priority
            unoptimized
          />
          <small>
            第 {day} 天 · {current.anchor}
          </small>
          <h2>{moves[steps[0]].title}</h2>
          <p>{guidance[day - 1]}</p>
        </div>
        <div className="session-content">
          {full && variants.length > 1 && (
            <div className="work-pills">
              {variants.map((r) => (
                <button
                  key={r}
                  aria-pressed={variant === r}
                  disabled={busy || !!record?.completedAt}
                  onClick={() => setVariant(r)}
                >
                  {labels[r]}
                </button>
              ))}
            </div>
          )}
          <h3>
            {steps.length / 2} 分钟 ·{" "}
            {steps.includes("walk") ? "坐姿与慢走" : "全程坐姿"}
          </h3>
          <div className="session-actions">
            {!busy && (
              <Player
                key={day + variant}
                steps={steps}
                label={"跟练 " + steps.length / 2 + " 分钟"}
                finish={
                  full && !record?.completedAt && !error ? mark : undefined
                }
              />
            )}
            {full && (
              <Button secondary busy={busy} disabled={!!error} onClick={mark}>
                {record?.completedAt ? (
                  <>
                    <Undo2 size={16} />
                    撤销打卡
                  </>
                ) : (
                  <>
                    <Check size={16} />
                    我已完成
                  </>
                )}
              </Button>
            )}
          </div>
          <ol>
            {steps.map((move, i) => (
              <li key={i}>
                <span>30 秒</span>
                <div>
                  <b>{moves[move].title}</b>
                  <p>{moves[move].cue}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="safety">
            每段含准备与休息，不必做满。请选择稳固无轮椅子，保持自然呼吸。如有疼痛、眩晕或不适，立即停止。
          </p>
          <ErrorNotice error={error} retry={reload} />
          {full && (
            <small>
              {sample
                ? "示例打卡只在当前页面生效。"
                : record?.completedAt
                  ? "打卡已保存。若要换版本，请先撤销。"
                  : "完成后手动确认，只保存这一天的选择。"}
            </small>
          )}
        </div>
      </section>
      <aside className="desk-tip">
        <b>回到工位，试着调整一处</b>
        <p>{s.tip}</p>
        <a
          href="https://www.hse.gov.uk/msd/dse/good-posture.htm"
          target="_blank"
          rel="noreferrer"
        >
          查看 HSE 工位示意图 ↗
        </a>
      </aside>
      {full ? (
        <>
          <section className="desk-recap">
            <h2>这一周，你给自己留了多久？</h2>
            <p>
              按打卡版本合计 {minutes} 分钟 · 其中 {walking}{" "}
              次包含离座慢走。这里按计划时长汇总，未监测实际坐姿。
            </p>
            <p>
              {!completed.length
                ? "第一次练完，回来记录最适合你的版本。"
                : completed.some((c) => c.routine === "quiet")
                  ? "这周有时不方便离座。下次可以先选座位版，等环境允许再走动。"
                  : completed.some((c) => c.routine === "quick")
                    ? "忙碌版帮你留出了空档。下一次再忙，也可以先留一分钟。"
                    : "下次还可以接在同一件事后面。错过一天，直接从未完成的计划继续。"}
            </p>
            <Calendar days={days} />
          </section>
          <p className="work-foot">
            {sample
              ? "示例使用虚构信息。"
              : "当前浏览器的模拟权益有效至 " +
                new Date(data.subscription.expiresAt!).toLocaleDateString(
                  "zh-CN",
                ) +
                "。"}{" "}
            可在首页重新安排工作日。
          </p>
        </>
      ) : (
        <section className="desk-upsell">
          <div>
            <Eyebrow>第一天可以反复免费跟练</Eyebrow>
            <h2>明天也忙，怎么继续？</h2>
            <p>
              {s.seated
                ? "后四天继续用座位动作，换着活动不同部位。"
                : "后四天有不同动作。临时开会，就切到全程坐姿。"}
              {s.duration > 1
                ? "只剩一分钟时，选忙碌版。"
                : "每次只需要一分钟。"}
            </p>
            <ul className="check-list">
              {data.benefits.map((b) => (
                <CheckLine key={b}>{b}</CheckLine>
              ))}
            </ul>
          </div>
          <div>
            <strong>
              ¥{PLAN.priceCny} <small>/ 30 天</small>
            </strong>
            <small>模拟解锁 · 实付 ¥0 · 不自动续费</small>
            {sample ? (
              <Button onClick={unlock}>查看完整示例</Button>
            ) : (
              <Link
                href={"/checkout?assessment=" + data.assessmentId}
                className="button"
              >
                查看完整方案 <ArrowRight size={17} />
              </Link>
            )}
            <Link href={sample ? "/" : "/desk/sample"}>
              {sample ? "开始自己的测评" : "先看完整示例"} ↗
            </Link>
          </div>
        </section>
      )}
      <details className="work-explain">
        <summary>为什么这几分钟也值得留？</summary>
        <p>
          世界卫生组织建议用身体活动替代部分久坐时间，轻强度活动也有价值。坐姿活动可以变换姿势，方便时再起身走走。短练习不能代替日常有氧和力量活动。
        </p>
        <p>
          30
          秒分段用于安排工作空档，不代表治疗剂量。若不适持续或活动受限，请咨询专业人士。
          <Link href="/about">查看依据和适用范围 ↗</Link>
        </p>
      </details>
      <div className="report-end">
        <Link href="/">{sample ? "开始自己的测评" : "重新安排工作日"} →</Link>
        {!sample && <Link href="/history">全部历史报告</Link>}
      </div>
      {!sample && <DemoIdentitySwitch />}
    </div>
  );
}
