"use client";
import { LessonPlayer } from "./lesson-player";
import { buildCourse, sampleAnswers, type Answers } from "@/domain/course";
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

const library: {
  title: string;
  description: string;
  art: string;
  config: Partial<Answers>;
}[] = [
  {
    title: "肩颈松一松",
    description: "屏幕看久了，放下鼠标活动肩背。",
    art: "open",
    config: { area: "shoulders", place: "chair", length: "12" },
  },
  {
    title: "唤醒双腿",
    description: "坐着抬膝，再扶着椅背踮脚。",
    art: "march",
    config: { area: "lower", place: "stand", length: "10" },
  },
  {
    title: "全身舒展",
    description: "活动全身，起身走一小段路。",
    art: "walk",
    config: { area: "all", place: "walk", length: "15" },
  },
];
export function Home() {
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
          data: { schemaVersion: desk ? 4 : 2 },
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
              用 10 到 15 分钟，松松肩、活动腰背。
              <br />
              在工位就能练。
            </p>
            <Button
              busy={busy}
              busyLabel="正在打开…"
              onClick={() => start(true)}
            >
              {!ready
                ? "开始测评"
                : me?.courseDraft
                  ? "继续工位测评"
                  : "定制我的课程"}{" "}
              <ArrowRight size={18} />
            </Button>
            <div className="hero-info">11 个问题 · 约 2 分钟 · 第一节免费</div>
          </div>
        </section>
        {(me?.subscription.active || me?.latestReportId || me?.deskDraft) && (
          <div className="home-resume">
            {me?.latestReportId && (
              <Link href={"/results/" + me.latestReportId}>
                回到上次的计划 <MoveUpRight size={14} />
              </Link>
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
              看五日课表 <ArrowRight size={16} />
            </Link>
          </div>
          <div className="lesson-shelf">
            {library.map(({ title, description, art, config }) => {
              const a = { ...sampleAnswers, ...config },
                day = buildCourse(a).days[0];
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
                      {a.length} 分钟
                    </span>
                  </div>
                  <section>
                    <h3>{title}</h3>
                    <p>{description}</p>
                    <LessonPlayer
                      title={title}
                      steps={day.steps}
                      active={45}
                      cta={"跟练" + title}
                      storage={"trial-" + art}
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
            <span className="kicker">我的五日课表</span>
            <h2>给工作日留点空闲</h2>
            <p>
              旁边有同事，就选全坐姿。电话随时会来，暂停后接着练。不想做的动作，排课时直接跳过。
            </p>
            <Link className="button secondary" href="/desk/sample">
              <PlayCircle size={18} />
              体验完整课表
            </Link>
          </div>
          <div className="mini-list">
            {["肩颈舒展", "肩背与双手", "双腿和脚踝"].map((title, i) => (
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
                <small>12 分钟</small>
              </div>
            ))}
          </div>
        </section>
      </div>
      <section className="work-wrap body-entry">
        <div>
          <h2>也想了解身体数据？</h2>
          <p>看看睡眠、活动量、围度和体重趋势。</p>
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
