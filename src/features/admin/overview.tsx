import type { Panels } from "@/server/operations";
import { useState } from "react";
import {
  ArrowDownToLine,
  ClipboardList,
  CheckCheck,
  Ticket,
  CalendarDays,
} from "lucide-react";
type Data = Panels["overview"];
const ratio = (a: number, b: number) =>
  b ? ((100 * a) / b).toFixed(1) + "%" : "—";
export function Cards({ rows }: { rows: [string, string | number, string][] }) {
  return (
    <div className="ops-cards">
      {rows.map(([label, value, note], i) => {
        const Icon = [ClipboardList, CheckCheck, Ticket, CalendarDays][i];
        return (
          <section key={label}>
            <div>
              {label}
              <Icon size={18} />
            </div>
            <strong>{value}</strong>
            <small>{note}</small>
          </section>
        );
      })}
    </div>
  );
}
function download(rows: Data["trend"]) {
  const text = [
    "日期,开始测评,提交测评,有效模拟开通",
    ...rows.map((r) => [r.day, r.started, r.submitted, r.paid].join(",")),
  ].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\ufeff" + text], { type: "text/csv;charset=utf-8;" }),
  );
  a.download = "studio-" + rows.at(-1)!.day + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function Trend({ rows }: { rows: Data["trend"] }) {
  const [hover, show] = useState<number>();
  const picked = rows[hover ?? rows.length - 1] ?? rows.at(-1)!;
  const max = Math.max(
    4,
    Math.ceil(Math.max(...rows.map((r) => r.started)) / 4) * 4,
  );
  const x = (i: number) => (i * 580) / (rows.length - 1);
  const y = (v: number) => 180 - (v * 170) / max;
  return (
    <section className="ops-panel trend">
      <div className="panel-title">
        <h2>测评趋势</h2>
        <button onClick={() => download(rows)}>
          <ArrowDownToLine size={15} />
          导出 CSV
        </button>
      </div>
      <div className="legend">
        <b>{picked.day.slice(5)}</b>
        <span>开始 {picked.started}</span>
        <span>提交 {picked.submitted}</span>
        <span>模拟开通 {picked.paid}</span>
      </div>
      <div className="trend-plot">
        <div className="y-axis">
          {[4, 3, 2, 1, 0].map((i) => (
            <small key={i}>{(i * max) / 4}</small>
          ))}
        </div>
        <svg
          viewBox="0 0 580 190"
          preserveAspectRatio="none"
          aria-label="按测评创建日期分组的趋势图"
          role="img"
        >
          <defs>
            <linearGradient id="softfill" x1="0" x2="0" y1="0" y2="1">
              <stop stopColor="#2e8464" stopOpacity=".21" />
              <stop offset="1" stopColor="#2e8464" stopOpacity=".015" />
            </linearGradient>
          </defs>
          {[4, 3, 2, 1, 0].map((i) => (
            <path
              key={i}
              stroke="#dde6e0"
              strokeDasharray="4 4"
              d={"M0 " + y((max * i) / 4) + " H580"}
            />
          ))}
          {(["started", "submitted", "paid"] as const).map((key, i) => {
            const d = rows
              .map((r, k) => (k ? "L" : "M") + x(k) + " " + y(r[key]))
              .join(" ");
            const color = ["#206c55", "#d67a49", "#8c9a54"][i];
            return (
              <g key={key}>
                {!i && <path d={d + " L580 180 H0 Z"} fill="url(#softfill)" />}
                <path
                  d={d}
                  stroke={color}
                  strokeLinejoin="round"
                  strokeWidth={2.5}
                  fill="none"
                  vectorEffect="non-scaling-stroke"
                />
                <circle
                  cx={x(rows.indexOf(picked))}
                  cy={y(picked[key])}
                  r="4"
                  fill={color}
                  stroke="white"
                  strokeWidth="1.5"
                />
              </g>
            );
          })}
        </svg>
        <input
          type="range"
          aria-label="查看当日数据"
          min="0"
          max={rows.length - 1}
          value={rows.indexOf(picked)}
          onChange={(e) => show(Number(e.target.value))}
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            show(
              Math.max(
                0,
                Math.min(
                  rows.length - 1,
                  Math.round(
                    ((e.clientX - r.left) / r.width) * (rows.length - 1),
                  ),
                ),
              ),
            );
          }}
        />
      </div>
      <div className="x-axis">
        {Array.from({ length: 5 }, (_, i) => (
          <small key={i}>
            {rows[Math.round((i * (rows.length - 1)) / 4)].day.slice(5)}
          </small>
        ))}
      </div>
    </section>
  );
}
function Bars({ rows, max }: { rows: [string, number][]; max: number }) {
  return (
    <div className="ops-bars">
      {rows.map(([title, n]) => (
        <div key={title}>
          <label>{title}</label>
          <div>
            <i
              style={{ width: max ? Math.min((n / max) * 100, 100) + "%" : 0 }}
            />
          </div>
          <b>{n}</b>
        </div>
      ))}
    </div>
  );
}
export function Overview({ data: d }: { data: Data }) {
  const t = d.totals;
  const rows: [string, number][] = [
    ["开始测评", t.started],
    ["提交测评", t.submitted],
    ["打开课表", t.views],
    ["进入结算", t.checkout],
    ["模拟开通", t.paid],
  ];
  const share = (n: number) => (t.submitted ? (n / t.submitted) * 100 : 0);
  return (
    <>
      <Cards
        rows={[
          ["新增测评", t.started, "新增账户 " + d.registered],
          ["提交率", ratio(t.submitted, t.started), t.submitted + " 份已提交"],
          [
            "模拟开通",
            t.paid,
            "占提交 " + ratio(t.paid, t.submitted) + " · 退款 " + t.refunded,
          ],
          [
            "次日回看率",
            ratio(t.d1, t.eligible),
            t.d1 + " / " + t.eligible + " 份可观察课表",
          ],
        ]}
      />
      <div className="ops-grid">
        <Trend rows={d.trend} />
        <section className="ops-panel">
          <h2>从测评到开通</h2>
          <Bars rows={rows} max={t.started} />
          <small>按课表去重。访问事件可关闭，各环节独立计数。</small>
        </section>
      </div>
      <div className="ops-grid">
        <section className="ops-panel">
          <h2>问卷进度</h2>
          <p>综合测评各题已保存的份数，含主动跳过。</p>
          <Bars
            max={t.started}
            rows={d.progress.map((r, i) => [i + 1 + " · " + r.label, r.n])}
          />
        </section>
        <div className="ops-stack">
          <section className="ops-panel">
            <h2>大家想练多久</h2>
            <div className="ops-durations">
              <div
                className="ring"
                style={{
                  background: t.submitted
                    ? "conic-gradient(#206c55 " +
                      share(t.five) +
                      "%,#d67a49 0 " +
                      share(t.five + t.ten) +
                      "%,#9aa766 0 " +
                      share(t.five + t.ten + t.fifteen) +
                      "%,#b3b1a6 0)"
                    : "#dae3da",
                }}
              >
                <b>
                  {t.submitted}
                  <small>份课表</small>
                </b>
              </div>
              <div className="legend">
                {[
                  t.five,
                  t.ten,
                  t.fifteen,
                  ...(t.twelve ? [t.twelve] : []),
                ].map((v, i) => (
                  <span key={i}>
                    {[5, 10, 15, "旧版 12"][i]} 分钟　{ratio(v, t.submitted)}
                  </span>
                ))}
              </div>
            </div>
          </section>
          <section className="ops-panel">
            <h2>跟练与反馈</h2>
            <p>
              开始计时 {t.played} 份 · 计时结束 {t.finished} 份<br />
              累计打卡 {t.checks} 次 · 当前有效权益 {d.active} 人
            </p>
            <Bars
              rows={[
                ["太轻松", t.light],
                ["刚刚好", t.right],
                ["有点累", t.hard],
              ]}
              max={t.checks}
            />
          </section>
        </div>
      </div>
      <section className="ops-panel">
        <h2>首页试练</h2>
        <p>
          首页浏览 {d.home} 次　·　开始试练 {d.trial} 次　·　计时结束{" "}
          {d.trialFinish} 次
        </p>
        <small>
          首页按事件次数计算。其余指标按 UTC
          日期筛选期间新增的工作日测评，汇总至今的状态。次日回看指提交后第二个自然日再次打开课表，仅统计已过完整次日的样本。开通按实际授予权益且未退款的模拟订单关联课表去重，历史订单不回填。计时结束与主动打卡单独记录。
        </small>
      </section>
    </>
  );
}
