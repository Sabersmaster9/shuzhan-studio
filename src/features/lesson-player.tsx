"use client";
import { useState, useEffect, useRef } from "react";
import { trackEvent } from "./signals";
import Image from "next/image";
import { Play, Pause, SkipForward, SkipBack, X, RotateCcw } from "lucide-react";
import { moves, type Motion } from "@/domain/course";
const stamp = (s: number) =>
  Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
export const phase = (i: number, n: number) =>
  i < (n === 5 ? 1 : 2)
    ? "热身"
    : i >= n - (n === 5 ? 1 : 2)
      ? "放松"
      : "重点练习";
export function LessonPlayer({
  steps,
  title,
  active,
  storage,
  track,
  finish,
  cta,
}: {
  steps: Motion[];
  title: string;
  active: number;
  storage?: string;
  track?: string;
  finish?: () => void;
  cta: string;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    point = useRef(0);
  const [time, setTime] = useState(0),
    [running, run] = useState(false),
    [started, start] = useState(false);
  const duration = steps.length * 60;
  const done = time >= duration;
  const idx = Math.min(steps.length - 1, Math.floor(time / 60));
  const rest = time % 60 >= active;
  const move = moves[steps[idx]];
  function seek(second: number) {
    run(false);
    point.current = second * 1000;
    setTime(second);
    start(second > 0);
    if (storage && second === 0)
      try {
        sessionStorage.removeItem(storage);
      } catch {}
  }
  function show() {
    let saved = 0;
    if (storage)
      try {
        saved = Number(sessionStorage.getItem(storage));
      } catch {}
    if (storage)
      seek(
        Number.isInteger(saved) && saved > 0 && saved < duration ? saved : 0,
      );
    else if (done) seek(0);
    ref.current?.showModal();
  }
  useEffect(() => {
    if (!running) return;
    const offset = performance.now() - point.current;
    let last = -1;
    function tick() {
      const ms = Math.min(duration * 1000, performance.now() - offset);
      point.current = ms;
      const second = Math.floor(ms / 1000);
      if (last !== second) {
        setTime(second);
        last = second;
      }
      if (second >= duration) {
        run(false);
        if (track)
          trackEvent(
            track === "trial" ? "trialFinish" : "finish",
            track === "trial" ? undefined : track,
          );
      }
    }
    function hide() {
      if (document.hidden) {
        tick();
        run(false);
      }
    }
    const t = setInterval(tick, 150);
    document.addEventListener("visibilitychange", hide);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [duration, running, track]);
  useEffect(() => {
    if (!storage || !started) return;
    try {
      if (done) sessionStorage.removeItem(storage);
      else sessionStorage.setItem(storage, String(time));
    } catch {}
  }, [storage, time, started, done]);
  return (
    <>
      <button type="button" className="button start-lesson" onClick={show}>
        <Play size={16} fill="currentColor" />
        {cta}
      </button>
      <dialog
        aria-label={title + "跟练"}
        ref={ref}
        className="lesson-modal"
        onClose={() => run(false)}
      >
        <header>
          <b>{title}</b>
          <button aria-label="关闭跟练" onClick={() => ref.current?.close()}>
            <X size={21} />
          </button>
        </header>
        {done ? (
          <section className="lesson-finish">
            <Image
              unoptimized
              src="/quiz/water.webp"
              width={142}
              height={142}
              alt=""
            />
            <h2>今天就练到这儿</h2>
            <p>放松双手，感受一下肩膀和腿。现在比刚才舒服些吗？</p>
            <button
              className="button"
              onClick={() => {
                ref.current?.close();
                finish?.();
              }}
            >
              {finish ? "记录这次练习" : "结束练习"}
            </button>
          </section>
        ) : (
          <div className="lesson-body">
            <Image
              src={"/quiz/" + move.art + ".webp"}
              width={460}
              height={460}
              priority
              unoptimized
              alt=""
            />
            <section>
              <div className="phase-label">
                <span>
                  {phase(idx, steps.length)} · {idx + 1} / {steps.length}
                </span>
                <span>剩余 {stamp(duration - time)}</span>
              </div>
              <progress aria-label="课程进度" value={time} max={duration} />
              <div aria-live="polite">
                <h2>{rest ? "歇一会儿" : move.title}</h2>
                <p>
                  {rest
                    ? steps[idx + 1]
                      ? "调整姿势，下一步做「" +
                        moves[steps[idx + 1]].title +
                        "」。"
                      : "放松身体，慢慢呼吸。"
                    : move.cue}
                </p>
              </div>
              <div className="big-clock">
                <strong>{stamp((rest ? 60 : active) - (time % 60))}</strong>
                <span>
                  {rest ? "休息" : "动作"} · {60 - active} 秒间歇
                </span>
              </div>
              <div className="playbar">
                <button
                  disabled={idx === 0}
                  onClick={() => seek((idx - 1) * 60)}
                  aria-label="上个动作"
                >
                  <SkipBack size={20} />
                </button>
                <button
                  className="button"
                  onClick={() => {
                    if (track && !started)
                      trackEvent(
                        track === "trial" ? "trial" : "start",
                        track === "trial" ? undefined : track,
                      );
                    start(true);
                    run(!running);
                  }}
                >
                  {running ? (
                    <Pause size={16} />
                  ) : (
                    <Play size={16} fill="currentColor" />
                  )}
                  {running ? "暂停" : started ? "继续" : "开始计时"}
                </button>
                <button
                  aria-label="下个动作"
                  disabled={idx === steps.length - 1}
                  onClick={() => seek((idx + 1) * 60)}
                >
                  <SkipForward size={20} />
                </button>
              </div>
              <div className="reset-row">
                <button onClick={() => seek(0)}>
                  <RotateCcw size={14} />
                  从头练
                </button>
                <span>
                  {!running && time > 0 ? "已暂停" : "有疼痛或头晕就停下"}
                </span>
              </div>
            </section>
          </div>
        )}
      </dialog>
    </>
  );
}
