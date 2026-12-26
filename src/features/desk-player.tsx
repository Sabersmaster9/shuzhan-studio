"use client";
import { useEffect, useState, useRef } from "react";
import Image from "next/image";
import { ArrowRight, Play, Pause, RotateCcw, X } from "lucide-react";
import { moves, type Move } from "@/domain/desk";

export function Player({
  steps,
  label,
  finish,
  after,
}: {
  after?: () => void;
  steps: Move[];
  label: string;
  finish?: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [elapsed, setElapsed] = useState(0);
  const [running, run] = useState(false);
  const duration = steps.length * 30;
  const done = elapsed >= duration;
  const position = Math.min(steps.length - 1, Math.floor(elapsed / 30));
  const move = moves[steps[position]];
  const pausedAt = useRef(0);
  useEffect(() => {
    if (!running) return;
    const start = performance.now() - pausedAt.current;
    const tick = () => {
      const ms = Math.min(duration * 1000, performance.now() - start);
      pausedAt.current = ms;
      setElapsed(Math.floor(ms / 1000));
      if (ms >= duration * 1000) run(false);
    };
    const interval = setInterval(tick, 200);
    function hide() {
      if (document.hidden) {
        tick();
        run(false);
      }
    }
    document.addEventListener("visibilitychange", hide);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [running, duration]);
  function reset() {
    run(false);
    setElapsed(0);
    pausedAt.current = 0;
  }
  return (
    <>
      <button
        type="button"
        className="button play-trigger"
        onClick={() => {
          reset();
          ref.current?.showModal();
        }}
      >
        <Play size={17} fill="currentColor" />
        {label}
      </button>
      <dialog
        className="work-player"
        aria-label="轻运动跟练"
        ref={ref}
        onClose={reset}
      >
        <button
          className="stop-player"
          onClick={() => ref.current?.close()}
          aria-label="结束跟练"
        >
          <X size={20} />
        </button>
        {done ? (
          <div className="finish-panel">
            <h2>这一轮结束了</h2>
            <p>
              现在感觉怎么样？如果不舒服，今天就停在这里。若不适持续，请咨询专业人士。
            </p>
            <button
              className="button"
              onClick={() => {
                ref.current?.close();
                finish?.();
                after?.();
              }}
            >
              {finish ? "确认完成并打卡" : "结束本次练习"}
              <ArrowRight size={16} />
            </button>
          </div>
        ) : (
          <>
            <Image
              src={"/quiz/" + move.art + ".webp"}
              width={280}
              height={280}
              unoptimized
              alt=""
            />
            <div>
              <div className="countdown">
                <span>
                  第 {position + 1} / {steps.length} 段
                </span>
                <strong>{30 - (elapsed % 30)} 秒</strong>
              </div>
              <progress value={elapsed} max={duration} />
              <div aria-live="polite">
                <h2>{move.title}</h2>
                <p>{move.cue}</p>
              </div>
              <small>
                {steps[position + 1]
                  ? "接下来 · " + moves[steps[position + 1]].title
                  : "最后一段 · 结束后稍作休息"}
              </small>
              <p className="safety">
                使用稳固无轮椅子，量力而行，做完可休息。疼痛、头晕或不适请立即停下。
              </p>
              <div className="player-controls">
                <button className="button" onClick={() => run(!running)}>
                  {running ? <Pause size={15} /> : <Play size={15} />}
                  {running ? "暂停" : elapsed ? "继续计时" : "开始计时"}
                </button>
                <button className="plain" onClick={reset}>
                  <RotateCcw size={15} /> 重置
                </button>
                <button className="plain" onClick={() => ref.current?.close()}>
                  停止
                </button>
              </div>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
export function TryBreak() {
  const [tried, setTried] = useState(false);
  const [mode, set] = useState<Move>("open");
  const options: [Move, string][] = [
    ["open", "肩背发紧"],
    ["march", "双腿想动一动"],
    ["walk", "可以离座"],
  ];
  const move = moves[mode];
  return (
    <section id="try" className="work-wrap try-break">
      <Image
        alt=""
        src={"/quiz/" + move.art + ".webp"}
        width={500}
        height={500}
        unoptimized
      />
      <div>
        <span className="card-kicker">工位体验 · 无需填写资料</span>
        <h2>现在，给自己一分钟。</h2>
        <div className="work-pills">
          {options.map(([key, label]) => (
            <button
              key={key}
              aria-pressed={mode === key}
              onClick={() => set(key)}
            >
              {label}
            </button>
          ))}
        </div>
        <h3>{move.title}</h3>
        <p>{move.cue}</p>
        <p className="safety">
          适合能自由活动的成年人。坐姿练习请用稳固无轮椅子，若有不适立即停止。
        </p>
        <Player
          key={mode}
          steps={[mode, mode === "walk" ? "walk" : "reset"]}
          label="免费跟练 1 分钟"
          after={() => setTried(true)}
        />
        {tried && (
          <p role="status">
            刚才的节奏适合你吗？下次可以自己挑时长和开始时机。
            <a className="work-cross" href="#start">
              定制我的工位计划 ↑
            </a>
          </p>
        )}
      </div>
    </section>
  );
}
