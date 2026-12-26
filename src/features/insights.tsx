"use client";
import { useId, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  Activity,
  Footprints,
  Moon,
  ScanLine,
  Timer,
  Armchair,
  CalendarDays,
} from "lucide-react";
import { moments, type Insights, type TrendPoint } from "@/domain/integrated";
import { moves, type CourseDTO } from "@/domain/course";

type Reading = number | null;
const measured = (n: Reading): n is number => n !== null;
function Chart({
  values,
  labels,
  unit,
  scale,
  caption,
}: {
  values: Reading[];
  labels: string[];
  unit: string;
  scale?: [number, number];
  caption: string;
}) {
  const gradient = useId();
  const known = values.filter(measured);
  const [selected, pick] = useState<number>(
    scale && labels === moments
      ? values.indexOf(Math.max(...known))
      : values.findLastIndex(measured),
  );
  if (!known.length)
    return (
      <div className="no-series">
        还没有这项记录。下次测评填入数据，就能在这里看到。
      </div>
    );
  const lo = Math.min(...known),
    hi = Math.max(...known),
    pad = Math.max(1, (hi - lo) * 0.22);
  const [low, high] = scale ?? [
    Math.max(0, Math.floor(lo - pad)),
    Math.ceil(hi + pad),
  ];
  const x = (i: number) => ((i + 0.5) * 600) / values.length;
  const y = (n: number) => 150 - ((n - low) * 150) / (high - low);
  const points = values.map((n, i) =>
    n === null ? null : { x: x(i), y: y(n) },
  );
  const val = values[selected];
  return (
    <div className="reading">
      <div className="chart-caption" aria-live="polite">
        <span>{labels[selected]}</span>
        <b>{val === null ? "未记录" : val + " " + unit}</b>
      </div>
      <div
        className="plot"
        style={{
          minWidth: values.length > 4 ? values.length * 43 + "px" : undefined,
        }}
      >
        {[high, (high + low) / 2, low].map((n) => (
          <div key={n} className="gridline" style={{ top: y(n) / 1.5 + "%" }}>
            <small>{n}</small>
          </div>
        ))}
        <svg viewBox="0 0 600 150" preserveAspectRatio="none" aria-hidden>
          <defs>
            <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
              <stop stopColor="#549c78" stopOpacity=".3" />
              <stop offset="100%" stopColor="#549c78" stopOpacity=".02" />
            </linearGradient>
          </defs>
          {points.map((p, i) => {
            const q = points[i + 1];
            if (!p || !q) return null;
            const mid = (p.x + q.x) / 2;
            const d =
              "M " +
              p.x +
              " " +
              p.y +
              " C " +
              mid +
              " " +
              p.y +
              " " +
              mid +
              " " +
              q.y +
              " " +
              q.x +
              " " +
              q.y;
            return (
              <g key={i}>
                <path
                  d={d + " L " + q.x + " 150 H " + p.x + " Z"}
                  fill={"url(#" + gradient + ")"}
                />
                <path
                  d={d}
                  fill="none"
                  stroke="#257456"
                  vectorEffect="non-scaling-stroke"
                  strokeWidth="3"
                />
              </g>
            );
          })}
        </svg>
        <div className="plot-targets">
          {points.map((p, i) => (
            <button
              key={i}
              type="button"
              aria-label={
                labels[i] +
                " " +
                (values[i] === null ? "未记录" : values[i] + unit)
              }
              aria-pressed={selected === i}
              onClick={() => pick(i)}
            >
              {p && <i style={{ top: p.y / 1.5 + "%" }} />}
              <span>
                {labels[i]}
                <strong>{values[i] ?? "—"}</strong>
              </span>
            </button>
          ))}
        </div>
      </div>
      <small>{caption}</small>
    </div>
  );
}

const metrics = {
  tension: ["下班紧绷", "分"],
  longest: ["最长坐时", "分钟"],
  sleep: ["睡眠", "小时"],
  weight: ["体重", "kg"],
  waist: ["腰围", "cm"],
};
type Metric = keyof typeof metrics;
function History({ rows, a }: { rows: TrendPoint[]; a: Insights }) {
  const keys = Object.keys(metrics) as Metric[];
  const [metric, change] = useState<Metric>(
    keys.find((k) => rows.some((r) => r[k] !== null)) ?? "tension",
  );
  const series = rows.filter(
    (r) => metric === "weight" || metric === "waist" || r.source !== "body",
  );
  const values = series.map((r) => r[metric]);
  const unit = metrics[metric][1],
    known = values.filter(measured);
  const delta =
    known.length >= 2
      ? Number((known.at(-1)! - known.at(-2)!).toFixed(1))
      : null;
  return (
    <section className="review-history">
      <div>
        <span className="kicker">复测对照 · {series.length} 份</span>
        <h2>这段时间，哪里变了？</h2>
        <p>{a.review}</p>
        <div className="choices">
          {keys.map((k) => (
            <button
              key={k}
              aria-pressed={k === metric}
              onClick={() => change(k)}
            >
              {metrics[k][0]}
            </button>
          ))}
        </div>
        <p aria-live="polite">
          {delta === null
            ? "有两次记录后，就能比较变化。"
            : "最近两次有记录的测评相比，" +
              metrics[metric][0] +
              (delta === 0
                ? "没有变化。"
                : (delta > 0 ? "增加 " : "减少 ") +
                  Math.abs(delta) +
                  " " +
                  unit +
                  "。")}
        </p>
        <small>
          仅展示本次及之前最近 8
          份测评，体重和腰围含独立身体测评。横轴按提交顺序排列，日期按 UTC
          标注。{metric === "tension" && "只比较同一部位的下班体感。"}{" "}
          忙碌程度、作息等都会影响结果。
        </small>
      </div>
      <Chart
        key={metric}
        labels={series.map((r) => r.date.slice(5, 10).replace("-", "/"))}
        values={values}
        scale={metric === "tension" ? [0, 10] : undefined}
        unit={unit}
        caption="点选日期查看数值。空白表示未记录或无法比较。"
      />
    </section>
  );
}

function Indicators({ a }: { a: Insights }) {
  const { body, bmi, ratio, aerobic, strengthDays, sleep, training } = a;
  const ref =
    body.age === null
      ? "成人一般至少 7 小时"
      : body.age >= 65
        ? "65 岁起参考 7–8 小时"
        : body.age >= 61
          ? "61–64 岁参考 7–9 小时"
          : "18–60 岁参考至少 7 小时";
  const bmiLabel =
    bmi === null
      ? ""
      : bmi < 18.5
        ? "偏低"
        : bmi < 24
          ? "正常范围"
          : bmi < 28
            ? "超重范围"
            : "肥胖范围";
  const waistLabel =
    ratio === null
      ? ""
      : ratio < 0.4
        ? "低于常用参考区间"
        : ratio < 0.5
          ? "在 0.4 至 0.5 之间，未到 0.5"
          : ratio < 0.6
            ? "在 0.5 至 0.6 之间，未到 0.6"
            : "达到或超过 0.6";
  const detail = [
    body.age && body.age + " 岁",
    body.heightCm && body.heightCm + " cm",
    body.weightKg && body.weightKg + " kg",
    body.waistCm && "腰围 " + body.waistCm + " cm",
  ]
    .filter(Boolean)
    .join(" · ");
  const cards = [
    {
      Icon: Activity,
      title: "一周有氧",
      value: aerobic,
      unit: "等效分钟",
      label:
        aerobic === null
          ? "信息不全"
          : aerobic < 150
            ? "距 150 分钟还差 " + (150 - aerobic) + " 分钟"
            : "达到每周建议下限",
      copy:
        aerobic === null
          ? "中等和高强度时间都填了，才能合并统计。没有运动可填 0。"
          : "中等 " +
            training.moderateMinutes +
            " 分钟 + 高强度 " +
            training.vigorousMinutes +
            " 分钟 × 2。" +
            (aerobic < 150
              ? "下周可试着把一段通勤换成快走，按体力逐渐增加。"
              : "延续平时的运动，工作间隙依然可以换换姿势。"),
      target: 150,
    },
    {
      Icon: Footprints,
      title: "力量训练",
      value: strengthDays,
      unit: "天 / 周",
      label:
        strengthDays === null
          ? "未记录"
          : strengthDays >= 2
            ? "频率达到每周 2 天"
            : "距每周 2 天还差 " + (2 - strengthDays) + " 天",
      copy:
        "成人建议每周至少 2 天做覆盖主要肌群的中等或更高强度力量训练。" +
        (body.age !== null && body.age >= 65
          ? "也留出每周至少 3 天练习平衡与力量。"
          : "工位上的舒展练习单独记录。"),
      target: 2,
    },
    {
      Icon: Moon,
      title: "平均睡眠",
      value: sleep,
      unit: "小时 / 天",
      label: ref,
      copy:
        sleep === null
          ? "把实际睡着的时间记上一周，比只看昨晚更有参考价值。"
          : sleep < 7
            ? "这一周睡得偏短，课里多留了休息时间。今晚试试把收尾工作提前，留出固定的睡眠时间。"
            : "时长只是睡眠的一面。也可以记下夜里醒几次、白天是否仍然困倦。",
      target: 7,
    },
  ];
  return (
    <section className="body-review" id="body-review">
      <div className="section-title">
        <h2>睡眠、运动与身体测量</h2>
        <Link href="/about#reference">计算方法与参考依据 ↗</Link>
      </div>
      <div className="indicator-grid">
        {cards.map(({ Icon, title, value, unit, label, copy, target }) => (
          <article key={title}>
            <div>
              <Icon size={19} />
              {title}
            </div>
            <strong>
              {value ?? "—"} <small>{unit}</small>
            </strong>
            {value !== null && (
              <progress
                aria-label={title + "与参考下限的对照"}
                value={Math.min(value, target)}
                max={target}
              />
            )}
            <b>{label}</b>
            <p>{copy}</p>
          </article>
        ))}
      </div>
      <div className="body-line">
        <div>
          <h3>
            <ScanLine size={19} /> 身体测量
          </h3>
          <p>{detail || "本次跳过了身体测量。"}</p>
          <small>体重和围度用来看变化，不决定练习难度。</small>
        </div>
        <div>
          <b>BMI　{bmi === null ? "—" : bmi.toFixed(2)}</b>
          <p>
            {bmi === null
              ? "填写身高和体重后可计算。"
              : "按中国成人标准，处于" +
                bmiLabel +
                "。BMI 无法区分肌肉和脂肪。"}{" "}
          </p>
        </div>
        <div>
          <b>腰高比　{ratio === null ? "—" : ratio.toFixed(3)}</b>
          <p>
            {ratio === null
              ? bmi !== null && bmi >= 35
                ? "BMI 达到 35 时，这里不再按腰高比解读。"
                : "需要身高、体重和腰围三项数据。"
              : "腰围与身高之比" +
                waistLabel +
                "。" +
                (ratio >= 0.5
                  ? "建议在相同位置复量，并与专业人员讨论。"
                  : "复测时尽量使用相同位置和姿势。")}
          </p>
        </div>
      </div>
    </section>
  );
}
export function PersonalReview({
  data,
  a,
  sample,
}: {
  data: CourseDTO;
  a: Insights;
  sample: boolean;
}) {
  const s = data.summary,
    first = s.first.steps[s.duration === 5 ? 1 : 2];
  const [morning, , end] = a.tension;
  const difference = morning === null || end === null ? null : end - morning;
  const impact = {
    none: "过去 5 个工作日都没因此中断工作。",
    some: "过去 5 个工作日里，有 1–2 天影响了工作。",
    often:
      "过去 5 个工作日里，有至少 3 天影响工作。若持续或加重，建议请专业人员评估。",
    unknown: "下次也留意一下，它会不会影响你集中注意力。",
  }[a.impact];
  const days = data.access === "full" ? data.details.history : null;
  return (
    <div className="personal-review">
      <div className="review-lead">
        <section>
          <span className="kicker">
            工作日身体报告　/　
            {sample ? "虚构示例" : data.computedAt.slice(0, 10)}
          </span>
          <h1>{a.headline}</h1>
          <p>
            {difference !== null &&
              (difference === 0
                ? "上下班时的体感相同。"
                : "下班比上班时" +
                  (difference > 0 ? "高" : "低") +
                  "了 " +
                  Math.abs(difference) +
                  " 分。")}
            {impact}
          </p>
          <div className="report-numbers">
            <div>
              <Armchair size={19} />
              工作坐时<strong>{s.daily}</strong>
            </div>
            <div>
              <Timer size={19} />
              最长一次<strong>{s.longest}</strong>
            </div>
          </div>
          <a className="button" href="#my-plan">
            去练 {s.duration} 分钟 <ArrowDown size={16} />
          </a>
        </section>
        <article>
          <h2>{a.area}紧绷曲线</h2>
          <Chart
            values={a.tension}
            labels={moments}
            scale={[0, 10]}
            unit="分"
            caption="上一个工作日自评 · 0 很放松，10 非常紧。曲线连接相邻记录，点选时段查看。"
          />
        </article>
      </div>
      <section className="rationale">
        <div className="section-title">
          <h2>为什么这样排课？</h2>
          <span>本周想{a.goal}</span>
        </div>
        <div className="rationale-items">
          <div>
            <b>01　热身后先做{moves[first].title}</b>
            <p>
              {a.when}第二天安排「{a.second}」，
              {a.priority === "release"
                ? "换个顺序活动同一部位。"
                : a.priority === "move"
                  ? "增加双腿活动的机会。"
                  : "先做轻松的坐姿动作。"}
            </p>
          </div>
          <div>
            <b>02　每分钟留 {60 - s.active} 秒休息</b>
            <p>
              {a.slowReasons.length
                ? a.slowReasons.join("，") +
                  "。" +
                  (a.requested === "steady"
                    ? "这周先把每组从 45 秒调到 35 秒。"
                    : "沿用你选的舒缓节奏。")
                : "按你选的节奏，每组活动 " + s.active + " 秒。"}
              做得舒服就好，疼痛或头晕时请停下来。
            </p>
          </div>
          <div>
            <b>03　{s.seated ? "坐在工位也能练" : "给离座留点时间"}</b>
            <p>
              {a.context}
              {a.change}
              {a.priority !== "move" &&
                a.legsFirst &&
                "所以把腿脚练习提前到第三天。"}
              {s.omit !== "没有" && "已避开" + s.omit + "。"}
            </p>
          </div>
        </div>
      </section>
      <div className="focus-action">
        <b>这周先试一件事</b>
        <p>
          {a.sittingPattern} {a.experiment}
        </p>
      </div>
      <Indicators a={a} />
      {days?.length ? (
        <History rows={days} a={a} />
      ) : (
        <aside className="recheck">
          <CalendarDays size={22} />
          <div>
            <b>五天后，再看一次</b>
            <p>{a.review} 完整方案可在一张图里对比历次记录。</p>
          </div>
          <a href="#plans">看看完整方案 ↓</a>
        </aside>
      )}
    </div>
  );
}
