"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  MoveUpRight,
  Check,
  Clock3,
  Sprout,
  Activity,
} from "lucide-react";
import type { AssessmentDTO } from "@/domain/assessment";
import { api, RequestError } from "./api";
import { useSessionResource } from "./session-context";
import { DemoIdentitySwitch } from "./demo-identity";
import {
  Shell,
  Eyebrow,
  Button,
  TrustNote,
  ErrorNotice,
  StudioIllustration,
} from "./ui";

export function Home() {
  const router = useRouter();
  const {
    data: me,
    ready,
    error: sessionError,
    remember,
  } = useSessionResource();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>();
  async function start() {
    setBusy(true);
    setError(undefined);
    try {
      let session =
        me ??
        (await api<{ sessionId: string }>("/api/v1/sessions", {
          method: "POST",
          data: {},
        }));
      const createDraft = () =>
        api<AssessmentDTO>("/api/v1/assessments", {
          method: "POST",
          data: {},
        });
      let a: AssessmentDTO;
      try {
        a = await createDraft();
      } catch (failure) {
        if (!(failure instanceof RequestError && failure.status === 401 && me))
          throw failure;
        session = await api<{ sessionId: string }>("/api/v1/sessions", {
          method: "POST",
          data: {},
        });
        a = await createDraft();
      }
      remember(session.sessionId, a);
      router.push(a.nextStep === "review" ? "/review" : `/quiz/${a.nextStep}`);
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  }
  return (
    <Shell>
      <section className="hero wrap">
        <div className="hero-copy">
          <Eyebrow>YOUR SPACE TO FEEL GOOD</Eyebrow>
          <h1>
            舒展身体，
            <br />
            也舒展<span className="text-accent">生活。</span>
          </h1>
          <p className="hero-description">
            从了解自己开始，找到适合你的
            <br className="desktop-only" />
            居家轻运动节奏。每一点改变，都可以很温柔。
          </p>
          <div className="hero-meta">
            <span>
              <Clock3 size={15} />约 2 分钟
            </span>
            <span>
              <Check size={15} />8 个简单问题
            </span>
            <span>免费测评</span>
          </div>
          <Button busy={busy} busyLabel="正在准备测评…" onClick={start}>
            {!ready
              ? "开始 / 继续测评"
              : me?.draft
                ? "继续我的测评"
                : "找到我的舒展节奏"}
            <ArrowRight size={19} />
          </Button>
          <TrustNote />
          {me?.subscription.active && (
            <p className="membership-note">
              当前浏览器已有有效的 30
              天模拟权益，新报告会直接解锁，无需再次模拟支付。
            </p>
          )}
          {me?.latestReportId && (
            <Link
              className="previous-report"
              href={`/results/${me.latestReportId}`}
            >
              查看上次的报告 <MoveUpRight size={14} />
            </Link>
          )}
          <ErrorNotice
            error={
              error ??
              (sessionError instanceof RequestError &&
              sessionError.status === 401
                ? undefined
                : sessionError)
            }
          />
          <div className="hero-bottom">
            <span className="little-line" />
            <p>
              不急着成为谁。
              <br />
              <strong>先好好感受，此刻的自己。</strong>
            </p>
          </div>
        </div>
        <div className="hero-art">
          <span className="art-index">
            A LITTLE MOVEMENT.
            <br />A LITTLE MORE YOU.
          </span>
          <StudioIllustration />
          <div className="floating-note note-top">
            <span className="round-icon">
              <Sprout size={20} />
            </span>
            <div>
              <strong>从适合你的起点出发</strong>
              <small>认识身体，也尊重身体</small>
            </div>
          </div>
          <div className="floating-note note-bottom">
            <Activity size={25} strokeWidth={1.3} />
            <div>
              <small>温和 · 有序 · 可持续</small>
              <strong>找到自己的节奏</strong>
            </div>
            <span className="note-dot" />
          </div>
          <span className="art-caption">BREATHE IN. STRETCH OUT.</span>
        </div>
      </section>
      <section className="intro-strip">
        <div className="wrap">
          <span className="strip-label">为自己，留一点空间</span>
          <span>了解身体</span>
          <i /> <span>设定温和目标</span>
          <i />
          <span>发现日常的可能</span>
        </div>
      </section>
      <section className="wrap how-section">
        <div>
          <Eyebrow>SMALL STEPS, REAL CARE</Eyebrow>
          <h2>
            一份更了解你的<span className="text-accent">开始。</span>
          </h2>
          <p>简单的几个步骤，把期待变成清晰的方向。</p>
        </div>
        <div className="how-grid">
          {[
            [
              "01",
              "聊聊你的日常",
              "回答关于身体和运动习惯的小问题。每一步都会保存，随时可以回来。",
            ],
            [
              "02",
              "认识此刻的身体",
              "免费查看 BMI 和目标摘要。用清楚的数据认识起点，不用标签定义自己。",
            ],
            [
              "03",
              "看见下一步",
              "可通过模拟支付解锁完整报告，查看热量估算、目标趋势与轻运动建议。",
            ],
          ].map(([n, title, copy]) => (
            <article key={n}>
              <span className="step-num">{n}</span>
              <h3>{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="wrap demo-section">
        <p className="small muted">
          评审与体验入口：模拟权益会随当前浏览器身份保留。
        </p>
        <DemoIdentitySwitch />
      </section>
    </Shell>
  );
}
