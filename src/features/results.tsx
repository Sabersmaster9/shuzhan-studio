"use client";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  LockKeyhole,
  Check,
  Leaf,
  CalendarDays,
  Flame,
  Activity,
  ShieldCheck,
  MoveUpRight,
} from "lucide-react";
import { answerLabel, type AssessmentDTO } from "@/domain/assessment";
import { benefits, PLAN, type ReportDTO } from "@/domain/report";
import type { HealthReport } from "@/domain/health";
import { api } from "./api";
import { useSessionResource } from "./session-context";
import { DemoIdentitySwitch } from "./demo-identity";
import { StepIllustration } from "./step-illustration";
import { KnowledgeCards } from "./wellness-content";
import {
  Shell,
  Eyebrow,
  ErrorNotice,
  Loading,
  Button,
  TrustNote,
  CheckLine,
  BackLink,
  useResource,
} from "./ui";

const categories = {
  underweight: "偏低区间",
  normal: "常用参考区间",
  overweight: "偏高区间",
  obese: "较高区间",
};
const formatDate = (date: string) =>
  new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(date));
export function Results({ id }: { id: string }) {
  const { data, error, retry } = useResource<ReportDTO>(
    `/api/v1/assessments/${encodeURIComponent(id)}/result`,
  );
  const router = useRouter();
  const session = useSessionResource();
  const [busy, setBusy] = useState(false),
    [restartError, setRestartError] = useState<unknown>();
  async function restart() {
    setBusy(true);
    try {
      const a = await api<AssessmentDTO>("/api/v1/assessments", {
        method: "POST",
        data: {},
      });
      const current =
        session.data ??
        (await api<{ sessionId: string }>("/api/v1/sessions", {
          method: "POST",
          data: {},
        }));
      session.remember(current.sessionId, a);
      router.push(`/quiz/${a.nextStep === "review" ? "goal" : a.nextStep}`);
    } catch (e) {
      setRestartError(e);
      setBusy(false);
    }
  }
  return (
    <Shell>
      {error ? (
        <div className="narrow">
          <ErrorNotice error={error} retry={retry} />
          <Link className="back-link" href="/">
            回到首页
          </Link>
        </div>
      ) : !data ? (
        <Loading label="正在打开你的健康报告…" />
      ) : (
        <div className="wrap results-wrap">
          <div className="report-heading">
            <StepIllustration scene="report" />
            <div>
              <Eyebrow>YOUR WELLNESS, YOUR PACE</Eyebrow>
              <h1>
                属于你的<span className="text-accent">舒展起点。</span>
              </h1>
              <p>了解现在，才能温柔地走向下一步。</p>
            </div>
            <span
              className={`access-badge ${data.access === "full" ? "paid" : ""}`}
            >
              {data.access === "full" ? (
                <Check size={15} />
              ) : (
                <Leaf size={15} />
              )}
              {data.access === "full" ? "完整报告已解锁" : "免费健康摘要"}
            </span>
          </div>
          {data.access === "full" && (
            <p className="membership-note" role="status">
              当前浏览器的 30
              天模拟权益仍有效，有效期内的新报告会直接解锁，无需再次模拟支付。想查看付费界面，可在页面底部使用全新演示身份。
            </p>
          )}
          <div className="report-grid">
            <section className="card bmi-card">
              <span className="card-kicker">BODY MASS INDEX</span>
              <h2>先认识身体的一个侧面</h2>
              <div className="bmi-value">
                {data.summary.bmi.toFixed(1)}
                <span>BMI</span>
              </div>
              <span className="bmi-category">
                {categories[data.summary.bmiCategory]}
              </span>
              <div className="bmi-scale">
                <div
                  className="bmi-marker"
                  style={{
                    left: `${Math.max(2, Math.min(98, ((data.summary.bmi - 15) / 25) * 100))}%`,
                  }}
                />
                <div className="scale-labels">
                  <span>15</span>
                  <span>18.5</span>
                  <span>25</span>
                  <span>30</span>
                  <span>40</span>
                </div>
              </div>
              <p className="muted small">
                BMI 是粗略参考，不反映肌肉量、体脂或个人健康全貌。
              </p>
            </section>
            <section className="card intention-card">
              <span className="round-icon">
                <Leaf size={22} />
              </span>
              <span className="card-kicker">YOUR INTENTION</span>
              <h2>{answerLabel("goal", data.summary.goal)}</h2>
              <div className="weight-direction">
                <div>
                  <small>此刻</small>
                  <strong>
                    {data.summary.weightKg}
                    <em>kg</em>
                  </strong>
                </div>
                <ArrowRight size={24} strokeWidth={1} />
                <div>
                  <small>期待</small>
                  <strong>
                    {data.summary.targetKg}
                    <em>kg</em>
                  </strong>
                </div>
              </div>
              <div className="intention-bottom">
                <Activity size={18} />
                <div>
                  <small>目前的运动习惯</small>
                  <strong>
                    {answerLabel("exercise", data.summary.exercise)}
                  </strong>
                </div>
              </div>
            </section>
          </div>
          {data.access === "preview" ? (
            <section className="unlock-section">
              <div className="unlock-preview" aria-hidden="true">
                <div className="mini-card">
                  <span />
                  <span />
                  <span />
                </div>
                <svg viewBox="0 0 340 150">
                  <path
                    d="M10 25C70 25 75 85 145 75S240 140 330 120"
                    stroke="#9CA98E"
                    strokeWidth="3"
                    fill="none"
                    strokeDasharray="6 6"
                  />
                </svg>
                <div className="lock-circle">
                  <LockKeyhole size={25} strokeWidth={1.4} />
                </div>
                <span>完整报告预览 · 示意图</span>
              </div>
              <div className="unlock-copy">
                <Eyebrow>MAKE YOUR NEXT STEP CLEARER</Eyebrow>
                <h2>
                  让下一步，
                  <br />
                  更有<span className="text-accent">方向。</span>
                </h2>
                <p>
                  在免费摘要之外，更具体地了解能量需求、目标趋势和轻运动节奏。
                </p>
                <ul className="check-list">
                  {benefits.map((b) => (
                    <CheckLine key={b}>{b}</CheckLine>
                  ))}
                </ul>
                <Link className="button" href={`/checkout?assessment=${id}`}>
                  查看完整报告方案 <ArrowRight size={18} />
                </Link>
                <TrustNote>支持模拟支付，不会产生真实扣费</TrustNote>
              </div>
            </section>
          ) : (
            <>
              <div className="section-title">
                <h2>把期待，变得更清晰。</h2>
                <span>
                  已解锁 · 有效至{" "}
                  {data.subscription.expiresAt &&
                    formatDate(data.subscription.expiresAt)}
                </span>
              </div>
              <div className="metrics-grid">
                <Metric
                  icon={<Flame size={20} />}
                  label="每日摄入量估算"
                  value={String(data.details.suggestedKcal)}
                  unit="kcal / 天"
                  note={`估算基础代谢 ${data.details.bmr} · 维持摄入 ${data.details.maintenanceKcal}`}
                />
                <Metric
                  icon={<CalendarDays size={20} />}
                  label="目标日期估算"
                  value={
                    data.details.targetDate
                      ? formatDate(data.details.targetDate)
                      : "暂不估算"
                  }
                  note={
                    data.details.projectionStatus === "maintaining"
                      ? "维持状态，从今天的好习惯开始"
                      : data.details.estimatedDays !== null
                        ? `约 ${data.details.estimatedDays} 天 · ${data.details.algorithmVersion === "mifflin-demo-v1" ? "静态" : "动态"}情景估算`
                        : "超出模型适用条件或两年范围"
                  }
                />
                <Metric
                  icon={<Activity size={20} />}
                  label="每周轻运动起步参考"
                  value={String(data.details.weeklyMinutes)}
                  unit="分钟"
                  note="可分次完成，结合身体状态灵活调整"
                />
              </div>
              <section className="card curve-card">
                <div>
                  <span className="card-kicker">A POSSIBLE DIRECTION</span>
                  <h2>看见方向，也允许变化。</h2>
                  <p className="muted small">{data.details.projectionNote}</p>
                </div>
                <WeightCurve points={data.details.curve} />
                {data.details.algorithmVersion === "mifflin-demo-v1" && (
                  <p className="legacy-note">
                    这份报告保留了旧版静态估算。可在下方选择“重新测评”，使用更新后的动态情景模型生成一份新报告。
                  </p>
                )}
                <p className="chart-note">
                  曲线为模型估算，不是实际运动成效承诺。
                </p>
              </section>
              <section className="advice-section">
                <div>
                  <Eyebrow>A GENTLE START</Eyebrow>
                  <h2>
                    让运动，
                    <br />
                    轻轻融入<span className="text-accent">日常。</span>
                  </h2>
                </div>
                <div className="advice-list">
                  {data.details.advice.map((text, i) => (
                    <article key={text}>
                      <span>0{i + 1}</span>
                      <p>{text}</p>
                    </article>
                  ))}
                </div>
              </section>
              <KnowledgeCards />
              <div className="model-note">
                <ShieldCheck size={20} />
                <div>
                  <strong>关于这份估算</strong>
                  <p>
                    {data.details.modelNote} 使用{" "}
                    {data.details.algorithmVersion}；生成日期{" "}
                    {formatDate(data.computedAt)}。
                    <Link href="/about">
                      查看公式和适用范围 <MoveUpRight size={12} />
                    </Link>
                  </p>
                </div>
              </div>
            </>
          )}
          <div className="report-end">
            <span>身体值得被理解，也值得被耐心对待。</span>
            <button className="text-button" disabled={busy} onClick={restart}>
              重新测评 <ArrowRight size={15} />
            </button>
          </div>
          <ErrorNotice error={restartError} />
          <DemoIdentitySwitch />
        </div>
      )}
    </Shell>
  );
}
function Metric({
  icon,
  label,
  value,
  unit,
  note,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  unit?: string;
  note: string;
}) {
  return (
    <section className="card metric">
      <div>
        {icon}
        <span>{label}</span>
      </div>
      <strong>{value}</strong>
      {unit && <span className="metric-unit">{unit}</span>}
      <p>{note}</p>
    </section>
  );
}
function subscribeChartViewport(changed: () => void) {
  const query = window.matchMedia("(max-width: 700px)");
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
}
function WeightCurve({ points }: { points: HealthReport["curve"] }) {
  const mobile = useSyncExternalStore(
    subscribeChartViewport,
    () => window.matchMedia("(max-width: 700px)").matches,
    () => false,
  );
  if (!points.length)
    return (
      <div className="empty-chart">
        目前无法生成适用的预测曲线，请调整目标或咨询专业人士。
      </div>
    );
  const values = points.map((p) => p.weightKg),
    min = Math.min(...values) - 1,
    max = Math.max(...values) + 1;
  const startTime = Date.parse(points[0].date);
  const duration = Date.parse(points.at(-1)!.date) - startTime;
  const width = mobile ? 360 : 800,
    left = mobile ? 32 : 60,
    right = width - left;
  const coords = points.map(
    (p) =>
      `${left + (duration === 0 ? 0 : (Date.parse(p.date) - startTime) / duration) * (right - left)},${180 - ((p.weightKg - min) / (max - min)) * 145}`,
  );
  return (
    <svg
      className="weight-chart"
      viewBox={`0 0 ${width} 240`}
      role="img"
      aria-label={`体重估算曲线，从 ${points[0].weightKg} 到 ${points.at(-1)!.weightKg} 千克`}
    >
      {[45, 105, 165].map((y) => (
        <line
          key={y}
          x1={left}
          y1={y}
          x2={right}
          y2={y}
          stroke="#e5e8df"
          strokeDasharray="4 5"
        />
      ))}
      {points.length > 1 && (
        <path
          d={`M${coords.join(" L")} L${right},195 L${left},195 Z`}
          fill="#e7ecd9"
          opacity=".6"
        />
      )}
      <polyline
        points={coords.join(" ")}
        stroke="#637C49"
        fill="none"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {points
        .filter((_, i) => i === 0 || i === points.length - 1)
        .map((p, i, arr) => {
          const x = i === 0 ? left : right,
            y = 180 - ((p.weightKg - min) / (max - min)) * 145;
          return (
            <g key={`${i}-${p.date}`}>
              <circle cx={x} cy={y} r="5" fill="#637C49" />
              <text
                x={x}
                y={y - 14}
                textAnchor="middle"
                fill="#344a30"
                fontSize="14"
              >
                {p.weightKg} kg
              </text>
              <text
                x={x}
                y="222"
                textAnchor={i === 0 ? "start" : "end"}
                fill="#77816d"
                fontSize="12"
              >
                {arr.length === 1 ? "维持目标" : p.date}
              </text>
            </g>
          );
        })}
    </svg>
  );
}
export function Checkout({ assessmentId }: { assessmentId: string }) {
  const { invalidate } = useSessionResource();
  const report = useResource<ReportDTO>(
    `/api/v1/assessments/${encodeURIComponent(assessmentId)}/result`,
  );
  const [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>();
  const router = useRouter();
  async function pay() {
    setBusy(true);
    setError(undefined);
    const key = `payment:${assessmentId}`;
    try {
      let eventId = sessionStorage.getItem(key);
      if (!eventId) {
        eventId = crypto.randomUUID();
        sessionStorage.setItem(key, eventId);
      }
      await api("/pay", {
        method: "POST",
        data: { eventId, assessmentId, planCode: PLAN.code },
      });
      invalidate();
      router.push(`/results/${assessmentId}`);
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  }
  return (
    <Shell compact>
      <div className="checkout-wrap">
        <BackLink href={`/results/${assessmentId}`}>返回我的摘要</BackLink>
        <div className="checkout-grid">
          <div className="checkout-copy">
            <StepIllustration scene="checkout" />
            <Eyebrow>MORE CLARITY, LESS PRESSURE</Eyebrow>
            <h1>
              为自己，
              <br />
              多一点<span className="text-accent">了解。</span>
            </h1>
            <p className="lead">
              把零散的信息，变成清晰的下一步。
              <br />
              以自己的节奏，开启更自在的日常。
            </p>
            <ul className="check-list">
              {benefits.map((b) => (
                <CheckLine key={b}>{b}</CheckLine>
              ))}
            </ul>
            <div className="checkout-note">
              <Leaf size={22} />
              <p>
                进步有很多种样子。
                <br />
                <strong>更了解身体，也是一种。</strong>
              </p>
            </div>
          </div>
          <section className="pricing-card">
            <div className="pricing-label">舒展 · 完整报告</div>
            <span className="card-kicker">30 DAYS OF CLARITY</span>
            <h2>一次了解，温柔出发。</h2>
            <div className="price">
              <span>¥</span>
              {PLAN.priceCny}
              <small>/ 30 天</small>
            </div>
            <p className="muted small">演示标价 · 实际支付 ¥0 · 不自动续费</p>
            <div className="pricing-divider" />
            <ul className="pricing-list">
              <li>
                <Check size={17} />
                解锁本次及有效期内的新报告
              </li>
              <li>
                <Check size={17} />
                完整趋势图与模型计算说明
              </li>
              <li>
                <Check size={17} />
                答案与报告安全保存在当前会话
              </li>
            </ul>
            <ErrorNotice error={error ?? report.error} />
            {report.data ? (
              report.data.subscription.active ? (
                <Link className="button" href={`/results/${assessmentId}`}>
                  你已解锁，查看完整报告 <ArrowRight size={17} />
                </Link>
              ) : (
                <Button busy={busy} busyLabel="正在解锁报告…" onClick={pay}>
                  模拟支付并解锁 <ArrowRight size={18} />
                </Button>
              )
            ) : !report.error ? (
              <Loading label="正在确认报告…" />
            ) : null}
            <TrustNote>演示流程，不需要银行卡，不会扣款</TrustNote>
            <p className="pricing-disclaimer">
              本项目用于全栈开发挑战展示，提供健康数据估算，不提供诊断、治疗或个体化医疗处方。
            </p>
          </section>
        </div>
      </div>
    </Shell>
  );
}
