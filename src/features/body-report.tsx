"use client";
import { useState, useSyncExternalStore } from "react";
import {
  Ruler,
  Armchair,
  Footprints,
  Dumbbell,
  Moon,
  ArrowRight,
} from "lucide-react";
import type { ReportDTO } from "@/domain/report";
import type { HealthReport } from "@/domain/health";
type Details = Extract<ReportDTO, { access: "full" }>["details"];
const icons = [Ruler, Footprints, Dumbbell, Armchair, Moon];

export function BodyReport({
  profile,
}: {
  profile: NonNullable<Details["profile"]>;
}) {
  return (
    <section className="body-report" id="habits">
      <div className="section-title">
        <h2>身体围度与生活习惯</h2>
        <span>已填写 {profile.recorded} / 6 项</span>
      </div>
      <div className="habit-grid">
        <article className="habit-focus">
          <span>这一周，先做一件事</span>
          <h3>{profile.focus}</h3>
          <a href="#week">
            查看练习表 <ArrowRight size={16} />
          </a>
        </article>
        {profile.items.map((item, i) => {
          const Icon = icons[i];
          return (
            <article key={item.key}>
              <span>
                <Icon size={18} />
                {item.name}
              </span>
              <strong>{item.value}</strong>
              <p>{item.note}</p>
            </article>
          );
        })}
      </div>
      <p className="sources">
        基于自报数据，供成年人对照参考。
        <a
          href="https://www.nice.org.uk/guidance/ng246/resources/overweight-and-obesity-management-pdf-66143959958725#page=37"
          target="_blank"
          rel="noreferrer"
        >
          NICE 腰高比
        </a>{" "}
        ·{" "}
        <a
          href="https://www.who.int/europe/news-room/fact-sheets/item/physical-activity/"
          target="_blank"
          rel="noreferrer"
        >
          WHO 身体活动
        </a>{" "}
        ·{" "}
        <a
          href="https://www.cdc.gov/sleep/about/index.html"
          target="_blank"
          rel="noreferrer"
        >
          CDC 睡眠
        </a>
      </p>
    </section>
  );
}

export function Trend({ details }: { details: Details }) {
  const [half, setHalf] = useState(false);
  const selected = half && details.comparison ? details.comparison : details;
  const { curve, estimatedDays, pace } = selected;
  const diff =
    half && details.comparison
      ? details.comparison.changeKcal
      : details.suggestedKcal - details.maintenanceKcal;
  const end = curve.at(-1);
  return (
    <>
      {details.comparison && (
        <div className="trend-controls">
          <div role="group" aria-label="对比摄入变化">
            <button aria-pressed={!half} onClick={() => setHalf(false)}>
              本次调整
            </button>
            <button aria-pressed={half} onClick={() => setHalf(true)}>
              调整减半
            </button>
          </div>
          <p aria-live="polite">
            相对维持量每天{diff > 0 ? "增加" : "减少"} {Math.abs(diff)} kcal ·{" "}
            {estimatedDays === null
              ? "两年内未达目标"
              : `约 ${estimatedDays} 天达到目标`}
          </p>
        </div>
      )}
      {end && curve.length > 1 ? (
        <Plot
          key={String(half)}
          points={curve}
          other={half ? details.curve : details.comparison?.curve}
          half={half}
        />
      ) : end ? (
        <p className="rest">
          当前与目标相同 · {end.weightKg} kg，暂无体重变化曲线。
        </p>
      ) : null}
      {pace && (
        <div className="pace">
          <div>
            <span>最初 {pace.days} 天</span>
            <strong>{pace.firstKg.toFixed(2)} kg</strong>
          </div>
          <ArrowRight size={22} />
          <div>
            <span>末段 {pace.days} 天</span>
            <strong>{pace.lastKg.toFixed(2)} kg</strong>
          </div>
          <p>
            同样长的时间里，模型中的体重变化幅度逐渐缩小。末段取终点前的完整时段，避开最后一天的目标截断。
          </p>
        </div>
      )}
      {details.comparison && (
        <details className="curve-method">
          <summary>为什么变化会放慢？</summary>
          <p>
            体重变化后，维持体重所需的能量也会改变。这里用长期变化量的一半约需一年的简化假设推演，每天持续改变约
            24 kcal 对应长期约 1 kg
            的差异。切换情景只改变这张图，原报告保留不变。
          </p>
          <p>
            依据{" "}
            <a
              href="https://doi.org/10.1016/S0140-6736(11)60812-X"
              target="_blank"
              rel="noreferrer"
            >
              Hall 等，The Lancet（2011）
            </a>{" "}
            对超重成年人的群体估算。对其他人群、短期或大幅变化尤其不确定。水分、睡眠、摄入和活动的实际波动没有建模。
          </p>
        </details>
      )}
    </>
  );
}
function subscribe(changed: () => void) {
  const q = window.matchMedia("(max-width: 700px)");
  q.addEventListener("change", changed);
  return () => q.removeEventListener("change", changed);
}
// Interpolate only between persisted samples. The faster scenario stops at its goal.
function compareAt(points: HealthReport["curve"], date: string) {
  const i = points.findIndex((p) => p.date >= date);
  if (i < 0) return null;
  const b = points[i];
  if (b.date === date) return b.weightKg;
  if (i === 0) return null;
  const a = points[i - 1];
  const fraction =
    (Date.parse(date) - Date.parse(a.date)) /
    (Date.parse(b.date) - Date.parse(a.date));
  return a.weightKg + fraction * (b.weightKg - a.weightKg);
}
function Plot({
  points,
  other,
  half,
}: {
  points: HealthReport["curve"];
  other?: HealthReport["curve"];
  half: boolean;
}) {
  const mobile = useSyncExternalStore(
    subscribe,
    () => window.matchMedia("(max-width: 700px)").matches,
    () => false,
  );
  const [index, setIndex] = useState(Math.floor(points.length / 2));
  const start = points[0],
    end = points.at(-1)!;
  const duration = (Date.parse(end.date) - Date.parse(start.date)) / 86400000;
  const width = mobile ? 350 : 840,
    height = mobile ? 208 : 255;
  const left = mobile ? 58 : 65,
    right = width - 14;
  const reference = other?.filter((p) => p.date <= end.date) ?? [];
  const last = other && compareAt(other, end.date);
  if (last != null && reference.at(-1)?.date !== end.date)
    reference.push({ date: end.date, weightKg: last });
  const values = [
    start.weightKg,
    end.weightKg,
    reference.at(-1)?.weightKg ?? end.weightKg,
  ];
  const min = Math.min(...values),
    range = Math.max(...values) - min || 1;
  const toXY = (p: HealthReport["curve"][number]) => {
    const day = (Date.parse(p.date) - Date.parse(start.date)) / 86400000;
    return {
      x: left + (day / duration) * (right - left),
      y: height - ((p.weightKg - min) / range) * (height - 25),
      day,
    };
  };
  const coords = points.map(toXY);
  const line = coords.map(({ x, y }) => x + "," + y).join(" ");
  const active = coords[index],
    point = points[index];
  const precision = range < 0.1 ? 3 : range < 1 ? 2 : 1;
  const sameDay = other && compareAt(other, point.date);
  const otherLabel = half ? "本次调整" : "调整减半";
  const format = (value: number) => value.toFixed(Math.max(precision, 2));
  return (
    <>
      {other && (
        <div className="curve-key">
          <span>{half ? "调整减半" : "本次调整"}</span>
          <span>{otherLabel}</span>
          <small>到目标即止</small>
        </div>
      )}
      <svg
        className="weight-chart"
        role="img"
        aria-label={`体重估算曲线，从 ${start.weightKg} 到 ${end.weightKg} 千克`}
        viewBox={`0 0 ${width} ${height + 45}`}
      >
        <defs>
          <linearGradient id="area" x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="#73b18d" stopOpacity=".32" />
            <stop offset="1" stopColor="#73b18d" stopOpacity=".04" />
          </linearGradient>
        </defs>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const y = height - f * (height - 25);
          return (
            <g key={f}>
              <line
                x1={left}
                x2={right}
                y1={y}
                y2={y}
                stroke="#d4e2d6"
                strokeDasharray="4 5"
              />
              <text x={left - 9} y={y + 4} textAnchor="end">
                {(min + range * f).toFixed(precision)}
              </text>
            </g>
          );
        })}
        <text x={left - 9} y={10} textAnchor="end">
          kg
        </text>
        <polygon
          points={
            left +
            "," +
            (height + 7) +
            " " +
            line +
            " " +
            right +
            "," +
            (height + 7)
          }
          fill="url(#area)"
        />
        {other && (
          <polyline
            points={reference
              .map(toXY)
              .map(({ x, y }) => x + "," + y)
              .join(" ")}
            stroke="#935433"
            strokeDasharray="6 5"
            strokeWidth="2"
            fill="none"
          />
        )}
        <polyline
          points={line}
          stroke="#21624d"
          fill="none"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <line
          x1={active.x}
          x2={active.x}
          y1={active.y}
          y2={height + 7}
          stroke="#b35329"
          strokeDasharray="3 3"
        />
        {coords.map(({ x, y }, i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={i === index ? 6 : i === 0 || i === coords.length - 1 ? 4 : 2}
            fill={i === index ? "#c36332" : "#21624d"}
            stroke={i === index ? "white" : "none"}
            strokeWidth={2}
          />
        ))}
        <text x={left} y={height + 30}>
          {start.date}
        </text>
        <text x={right} y={height + 30} textAnchor="end">
          {end.date}
        </text>
      </svg>
      <div className="scrub">
        <label htmlFor="projection-point">查看估算节点</label>
        <output htmlFor="projection-point">
          {point.date} · {active.day === 0 ? "起点" : active.day + " 天后"} ·{" "}
          <b>{format(point.weightKg)} kg</b>
          {other && (
            <span className="same-day">
              {otherLabel} ·{" "}
              {sameDay == null
                ? "已到目标，停止推演"
                : "约 " + format(sameDay) + " kg"}
            </span>
          )}
        </output>
        <input
          id="projection-point"
          type="range"
          min="0"
          max={points.length - 1}
          value={index}
          aria-valuetext={point.date + "，" + format(point.weightKg) + " 千克"}
          onChange={(e) => setIndex(Number(e.target.value))}
        />
      </div>
    </>
  );
}
