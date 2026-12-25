"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  MoveUpRight,
  Clock3,
  ListChecks,
  BookOpen,
  ClipboardList,
  ChartNoAxesCombined,
  CalendarCheck2,
} from "lucide-react";
import Image from "next/image";
import type { AssessmentDTO } from "@/domain/assessment";
import { api, RequestError } from "./api";
import { useSessionResource } from "./session-context";
import { DemoIdentitySwitch } from "./demo-identity";
import { Shell, Eyebrow, Button, TrustNote, ErrorNotice } from "./ui";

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
          data: { schemaVersion: 2 },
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
      <section className="cover wrap">
        <div className="cover-copy">
          <Eyebrow>居家轻运动测评</Eyebrow>
          <h1>
            舒展身体，
            <br />
            也舒展<span>生活</span>。
          </h1>
          <p className="cover-desc">
            读懂身体围度、活动量和睡眠，
            <br />
            找到这周可以坚持的居家练习。
          </p>
          <div className="cover-meta">
            <span>
              <Clock3 />约 3 分钟
            </span>
            <span>
              <ListChecks />8 题 + 6 项选填
            </span>
            <span>免费摘要</span>
          </div>
          <div className="cover-actions">
            <Button busy={busy} busyLabel="正在准备测评…" onClick={start}>
              {!ready
                ? "开始 / 继续测评"
                : me?.draft
                  ? "继续我的测评"
                  : "找到我的舒展节奏"}
              <ArrowRight size={19} />
            </Button>

            <Link className="sample-link" href="/sample">
              <BookOpen size={17} />
              先看报告示例
            </Link>
          </div>
          <TrustNote>无需注册 · 分步保存 · 模拟解锁不扣费</TrustNote>
          {me?.subscription.active && (
            <p className="membership-note">
              当前浏览器已有有效的 30
              天模拟权益，新报告会直接解锁，无需再次模拟支付。
            </p>
          )}
          {me?.latestReportId && (
            <div className="history-links">
              <Link
                className="previous-report"
                href={`/results/${me.latestReportId}`}
              >
                查看上次的报告 <MoveUpRight size={14} />
              </Link>
              <Link className="previous-report" href="/history">
                全部历史报告
              </Link>
            </div>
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
        </div>
        <div className="cover-art">
          <Image
            src="/studio.webp"
            width={1254}
            height={1254}
            alt="湖畔晨光中，一位女性坐在垫上侧身伸展"
            decoding="sync"
            priority
            unoptimized
          />
        </div>
      </section>
      <section className="journey" aria-label="测评流程">
        <div className="wrap">
          {[
            {
              Icon: ClipboardList,
              name: "记录日常",
              copy: "随时离开，回来接着填",
            },
            {
              Icon: ChartNoAxesCombined,
              name: "读懂身体数据",
              copy: "免费查看 BMI、目标和第一个动作",
            },
            {
              Icon: CalendarCheck2,
              name: "安排第一周",
              copy: "解锁分段练习和每日打卡",
            },
          ].map(({ Icon, name, copy }) => (
            <article key={name}>
              <Icon strokeWidth={1.45} />
              <div>
                <h2>{name}</h2>
                <p>{copy}</p>
              </div>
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
