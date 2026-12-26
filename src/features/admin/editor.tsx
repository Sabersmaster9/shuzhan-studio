import { useState } from "react";
import Image from "next/image";
import { edition, trialArt } from "@/domain/studio";
import { integratedQuestions } from "@/domain/integrated";
import { moves, questions, type Motion } from "@/domain/course";
import type { Panels } from "@/server/operations";
import { LessonPlayer } from "../lesson-player";
export type Action = (
  route: string,
  data: Record<string, unknown>,
  message: string,
) => void;
export function Editor({
  content,
  act,
  busy,
}: {
  content: Panels["content"];
  act: Action;
  busy: boolean;
}) {
  const [data, set] = useState(content.data),
    [page, tab] = useState(0),
    [index, pick] = useState(0);
  const item = data.trials[index],
    prompt = data.prompts[index],
    q =
      integratedQuestions.find(
        (item) => item.field === questions[index]?.field,
      ) ?? questions[index];
  const trial = (patch: Partial<typeof item>) =>
    set({
      ...data,
      trials: data.trials.map((t, i) => (i === index ? { ...t, ...patch } : t)),
    });
  const question = (patch: Partial<typeof prompt>) =>
    set({
      ...data,
      prompts: data.prompts.map((t, i) =>
        i === index ? { ...t, ...patch } : t,
      ),
    });
  const valid = edition.safeParse(data).success;
  const dirty = JSON.stringify(data) !== JSON.stringify(content.data);
  return (
    <section className="ops-panel editor">
      <div className="panel-title">
        <div className="ops-segments">
          {["试练课程", "问卷", "动作库", "版本记录"].map((t, i) => (
            <button
              key={i}
              aria-pressed={page === i}
              onClick={() => {
                tab(i);
                pick(0);
              }}
            >
              {t}
            </button>
          ))}
        </div>
        <span className="pill">当前版本 v{content.version}</span>
      </div>
      {page <= 1 && (
        <div className="edit-grid">
          <div className="editor-list">
            {(page
              ? questions.map((q) => q.name)
              : data.trials.map((t) => t.title)
            ).map((name, i) => (
              <button
                key={i}
                aria-pressed={index === i}
                onClick={() => pick(i)}
              >
                {String(i + 1).padStart(2, "0")}　{name}
                {!page && !data.trials[i].live ? " · 已下架" : ""}
              </button>
            ))}
          </div>
          <fieldset disabled={busy}>
            {page === 0 ? (
              <>
                <div className="trial-preview">
                  <Image
                    src={"/quiz/" + trialArt[index] + ".webp"}
                    width={88}
                    height={88}
                    alt=""
                    unoptimized
                  />
                  <div>
                    <b>
                      {item.title} · {item.steps.length} 分钟
                    </b>
                    <p>{item.description}</p>
                  </div>
                </div>
                <label>
                  课程名称
                  <input
                    maxLength={16}
                    value={item.title}
                    onChange={(e) => trial({ title: e.target.value })}
                  />
                </label>
                <label>
                  课程介绍
                  <input
                    maxLength={52}
                    value={item.description}
                    onChange={(e) => trial({ description: e.target.value })}
                  />
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={item.live}
                    onChange={() => trial({ live: !item.live })}
                  />{" "}
                  在首页展示
                </label>
                <h3>动作编排</h3>
                <p>每组 1 分钟。保留开场和放松，替换中间动作。</p>
                <div className="move-list">
                  {item.steps.map((m, i) => (
                    <label key={i}>
                      {i + 1}
                      <select
                        disabled={i === 0 || i === item.steps.length - 1}
                        value={m}
                        onChange={(e) =>
                          trial({
                            steps: item.steps.map((x, j) =>
                              i === j ? (e.target.value as Motion) : x,
                            ),
                          })
                        }
                      >
                        {Object.entries(moves).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v.title}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
                <LessonPlayer
                  key={index + "-" + item.steps.join()}
                  steps={item.steps}
                  title={item.title}
                  active={45}
                  cta="预览课程"
                />
              </>
            ) : (
              <>
                <label>
                  题目
                  <input
                    maxLength={54}
                    value={prompt.title}
                    onChange={(e) => question({ title: e.target.value })}
                  />
                </label>
                <label>
                  填写提示
                  <textarea
                    rows={3}
                    maxLength={108}
                    value={prompt.hint}
                    onChange={(e) => question({ hint: e.target.value })}
                  />
                </label>
                <h3>问卷预览</h3>
                <div className="question-preview">
                  <Image
                    width={92}
                    height={92}
                    src={"/quiz/" + q.art + ".webp"}
                    alt=""
                    unoptimized
                  />
                  <b>{prompt.title}</b>
                  <p>{prompt.hint}</p>
                  {q.options.map(([k, t]) => (
                    <div key={k}>{t}</div>
                  ))}
                  {!q.options.length && <div>小时　 /　分钟　 /　没留意</div>}
                  {q.field === "omit" && <div>都可以</div>}
                </div>
                <small>
                  可编辑 11 道通用题。安全确认、体感和身体数据等 7
                  道题由测评版本管理。
                </small>
              </>
            )}
          </fieldset>
        </div>
      )}
      {page === 2 && (
        <div className="motion-library">
          {Object.values(moves).map((m) => (
            <article key={m.title}>
              <Image
                src={"/quiz/" + m.art + ".webp"}
                alt=""
                unoptimized
                width={150}
                height={150}
              />
              <b>{m.title}</b>
              <p>{m.cue}</p>
            </article>
          ))}
        </div>
      )}
      {page === 3 && (
        <>
          <p>保留最近十个版本的入口。恢复时会发布一个新版本。</p>
          {content.version > 0 && (
            <div className="ops-row">
              <b>内置 v0</b>
              <button
                disabled={busy}
                onClick={() =>
                  act(
                    "content",
                    { version: content.version, restore: 0 },
                    "恢复内置问卷和试练课程并发布？",
                  )
                }
              >
                恢复内置版本
              </button>
            </div>
          )}
          {!content.history.length ? (
            <p>正在使用内置版本。</p>
          ) : (
            content.history.map((v) => (
              <div className="ops-row" key={v.version}>
                <b>v{v.version}</b>
                {new Date(v.date).toLocaleString("zh-CN")}
                <button
                  disabled={busy || v.version === content.version}
                  onClick={() =>
                    act(
                      "content",
                      { version: content.version, restore: v.version },
                      "恢复 v" + v.version + " 的问卷和课程并发布？",
                    )
                  }
                >
                  恢复版本
                </button>
              </div>
            ))
          )}
        </>
      )}
      {page < 2 && (
        <>
          <div className="editor-save">
            <div>
              <b>{dirty ? "有未发布的修改" : "与当前版本一致"}</b>
              <small>
                发布后刷新首页可见。已开填的问卷保持原版。切换后台栏目会放弃未发布修改。
              </small>
            </div>
            <button
              disabled={busy || !dirty || !valid}
              className="solid"
              onClick={() =>
                act(
                  "content",
                  { version: content.version, data },
                  "把问卷和试练课程发布到首页？",
                )
              }
            >
              发布更新
            </button>
          </div>
          {!valid && (
            <p role="alert">
              请核对题目和提示、课程标题和介绍长度。至少上架一节课，标题需唯一，相邻动作不能重复。
            </p>
          )}
        </>
      )}
    </section>
  );
}
