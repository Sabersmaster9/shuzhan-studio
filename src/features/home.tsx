"use client";
import { LessonPlayer } from "./lesson-player";
import { type LiveTrial } from "@/domain/studio";
import { SignalEvent } from "./signals";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  MoveUpRight,
  Clock3,
  BookOpen,
  PlayCircle,
} from "lucide-react";
import Image from "next/image";
import type { AssessmentDTO } from "@/domain/assessment";
import { api, RequestError } from "./api";
import { useSessionResource } from "./session-context";
import { DemoIdentitySwitch } from "./demo-identity";
import { Shell, Button, ErrorNotice } from "./ui";

export function Home({
  library,
  version,
}: {
  library: LiveTrial[];
  version: number;
}) {
  const router = useRouter();
  const {
    data: me,
    ready,
    error: sessionError,
    remember,
    invalidate,
  } = useSessionResource();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>();
  async function start(desk = false) {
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
          data: { schemaVersion: desk ? 5 : 2 },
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
      if (desk) {
        invalidate();
        router.push("/desk/" + a.id);
        return;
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
      <div className="studio-page">
        <SignalEvent kind="home" />
        <section id="start" className="studio-hero">
          <div className="cover-art">
            <Image
              src="/studio-work.webp"
              alt="阳光下，坐在办公桌旁伸个懒腰"
              width={1774}
              height={887}
              priority
              unoptimized
            />
          </div>
          <div className="hero-type">
            <span className="kicker">工作日轻运动</span>
            <h1>
              坐了一上午，
              <br />
              伸个懒腰吧。
            </h1>
            <p>
              5、10 或 15 分钟，给肩颈松松劲。
              <br />
              看看身体的变化，挑一节合适的课。
            </p>
            <Button
              busy={busy}
              busyLabel="正在打开…"
              onClick={() => start(true)}
            >
              {!ready
                ? "开始测评"
                : me?.integratedDraft
                  ? "继续工位测评"
                  : "定制我的课程"}{" "}
              <ArrowRight size={18} />
            </Button>
            <div className="hero-info">18 步 · 身体数据选填 · 首节免费</div>
          </div>
        </section>
        {(me?.subscription.active ||
          me?.latestReportId ||
          me?.deskDraft ||
          me?.courseDraft) && (
          <div className="home-resume">
            {me?.latestReportId && (
              <Link href={"/results/" + me.latestReportId}>
                回到上次的计划 <MoveUpRight size={14} />
              </Link>
            )}
            {me?.courseDraft && (
              <Link href={"/desk/" + me.courseDraft.id}>继续旧版工位测评</Link>
            )}
            {me?.deskDraft && (
              <Link href={"/desk/" + me.deskDraft.id}>继续旧版短练测评</Link>
            )}
            {me?.latestReportId && <Link href="/history">全部历史报告</Link>}
            {me?.subscription.active && (
              <span>
                已解锁至{" "}
                {new Date(me.subscription.expiresAt!).toLocaleDateString(
                  "zh-CN",
                )}
              </span>
            )}
          </div>
        )}
        <ErrorNotice
          error={
            error ??
            (sessionError instanceof RequestError && sessionError.status === 401
              ? undefined
              : sessionError)
          }
        />
        <section id="try" className="studio-library">
          <div className="shelf-heading">
            <h2>挑一节，直接练</h2>
            <Link href="/desk/sample">
              看报告和课表 <ArrowRight size={16} />
            </Link>
          </div>
          <div className="lesson-shelf">
            {library.map(({ title, description, art, steps }) => {
              return (
                <article key={title}>
                  <div>
                    <Image
                      src={"/quiz/" + art + ".webp"}
                      width={500}
                      height={500}
                      alt=""
                      unoptimized
                    />
                    <span>
                      <Clock3 size={14} />
                      {steps.length} 分钟
                    </span>
                  </div>
                  <section>
                    <h3>{title}</h3>
                    <p>{description}</p>
                    <LessonPlayer
                      title={title}
                      steps={steps}
                      track="trial"
                      active={45}
                      cta={"跟练" + title}
                      storage={"trial-" + version + "-" + art}
                    />
                  </section>
                </article>
              );
            })}
          </div>
          <small>
            准备一把稳固无轮的椅子。动作做到舒服就好，感到疼痛或头晕时请停下。
          </small>
        </section>
        <section className="preview-band">
          <div>
            <span className="kicker">工作日身体报告</span>
            <h2>下班前，肩颈最紧</h2>
            <p>
              看看这份示例。一天四次体感，一周的睡眠和运动，再加上最长连续坐时，决定这五天练什么、怎么练。
            </p>
            <Link className="button secondary" href="/desk/sample">
              <PlayCircle size={18} />
              体验完整课表
            </Link>
          </div>
          <div className="mini-list">
            {["肩颈舒展", "重点再练", "双腿和脚踝"].map((title, i) => (
              <div key={title}>
                <Image
                  width={60}
                  height={60}
                  alt=""
                  unoptimized
                  src={"/quiz/" + ["open", "turn", "ankle"][i] + ".webp"}
                />
                <span>
                  <small>第 {i + 1} 天</small>
                  <b>{title}</b>
                </span>
                <small>10 分钟</small>
              </div>
            ))}
          </div>
        </section>
      </div>
      <section className="work-wrap body-entry">
        <div>
          <h2>想单独看体重和能量？</h2>
          <p>用独立测评了解能量需求和目标体重情景。</p>
        </div>
        <Button disabled={busy} secondary onClick={() => start(false)}>
          {me?.draft ? "继续我的测评" : "开始身体测评"}
          <ArrowRight size={16} />
        </Button>
        <Link className="sample-link" href="/sample">
          <BookOpen size={17} />
          先看报告示例
        </Link>
      </section>
      <details className="work-wrap demo-settings">
        <summary>演示设置</summary>
        <DemoIdentitySwitch course />
      </details>
    </Shell>
  );
}
