"use client";
import { TryBreak } from "./desk-player";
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
  Armchair,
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
          data: { schemaVersion: desk ? 3 : 2 },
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
      <section id="start" className="cover wrap">
        <div className="cover-copy">
          <Eyebrow>为久坐上班族设计 · 工位轻运动</Eyebrow>
          <h1>
            坐久了，
            <br />
            给自己<span>两分钟</span>。
          </h1>
          <p className="cover-desc">
            刚开完会，肩背发紧？趁下一件事还没开始，
            <br />
            在座位上舒展，或起身走一走。
          </p>
          <div className="cover-meta">
            <span>
              <Clock3 />约 1 分钟
            </span>
            <span>
              <ListChecks />5 个问题
            </span>
            <span>不用填体重</span>
          </div>
          <div className="cover-actions">
            <Button
              busy={busy}
              busyLabel="正在准备测评…"
              onClick={() => start(true)}
            >
              {!ready
                ? "开始 / 继续测评"
                : me?.deskDraft
                  ? "继续工位测评"
                  : "定制我的工位计划"}
              <ArrowRight size={19} />
            </Button>

            <a className="sample-link" href="#try">
              先跟练 1 分钟 <ArrowRight size={16} />
            </a>
          </div>
          <TrustNote>第一天免费跟练 · 无需注册 · 分步保存</TrustNote>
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
            src="/quiz/office.webp"
            width={1254}
            height={1254}
            alt="午后阳光洒进办公室，一位上班族暂时离开键盘，放松肩膀"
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
              name: "找个开始信号",
              copy: "散会、交稿，或放下水杯",
            },
            {
              Icon: Armchair,
              name: "留在座位也能练",
              copy: "肩背舒展、脚踝活动，无需换装",
            },
            {
              Icon: CalendarCheck2,
              name: "忙的时候也有备选",
              copy: "每次 1–3 分钟，可导入日历",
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
      <TryBreak />
      <section className="why-work">
        <div className="work-wrap">
          <div>
            <Eyebrow>为什么从轻运动开始</Eyebrow>
            <h2>
              一坐就是一上午？
              <br />
              先从一次小休息开始。
            </h2>
          </div>
          <div>
            <p>
              世界卫生组织建议用身体活动替代一部分久坐时间，轻强度活动也算。坐着活动可以换个姿势，能离座时再走几步。
            </p>
            <p>
              先把一个工作间隙用起来。第一天免费跟练，完整方案包括 5
              天的分段动作、备选练习和打卡回顾。
            </p>
            <Link href="/desk/sample">看完整工位方案 ↗</Link>　
            <Link href="/about">查看研究依据 ↗</Link>
          </div>
        </div>
      </section>
      <section className="work-wrap body-entry">
        <div>
          <h2>也想了解身体数据？</h2>
          <p>
            单独的身体测评 · 8 题和 6 项选填，含围度、睡眠、能量和体重趋势。
          </p>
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
      <section className="wrap demo-section">
        <p className="small muted">
          评审与体验入口：模拟权益会随当前浏览器身份保留。
        </p>
        <DemoIdentitySwitch />
      </section>
    </Shell>
  );
}
