"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, PencilLine, MessageCircle } from "lucide-react";
import {
  stepsFor,
  fields,
  answerSchema,
  answerLabel,
  type AssessmentDTO,
  type TimeLimit,
  type StepDefinition,
} from "@/domain/assessment";
import { api, RequestError } from "./api";
import { stepFeedback } from "@/domain/feedback";
import { useSessionResource } from "./session-context";
import { StepIllustration } from "./step-illustration";
import {
  Shell,
  Button,
  ErrorNotice,
  Loading,
  TrustNote,
  BackLink,
  Icon,
  Eyebrow,
} from "./ui";

export function Quiz({ stepKey }: { stepKey: string }) {
  const resource = useSessionResource();
  const steps = stepsFor(resource.data?.draft?.schemaVersion);
  const stepIndex = steps.findIndex((s) => s.key === stepKey);
  if (resource.ready && !resource.error && stepIndex < 0)
    return (
      <Shell compact>
        <div className="narrow empty-state">
          <h1>这一步走丢了</h1>
          <Link href="/">回到首页</Link>
        </div>
      </Shell>
    );
  if (resource.error)
    return (
      <Shell compact>
        <div className="narrow">
          <ErrorNotice error={resource.error} retry={resource.retry} />
        </div>
      </Shell>
    );
  if (!resource.data)
    return (
      <Shell compact>
        <Loading />
      </Shell>
    );
  if (!resource.data.draft)
    return (
      <Shell compact>
        <div className="narrow empty-state">
          <h1>准备开始新的一次舒展？</h1>
          <p>你还没有进行中的测评。</p>
          <Link className="button" href="/">
            回到首页 <ArrowRight size={18} />
          </Link>
        </div>
      </Shell>
    );
  return (
    <Shell compact>
      <QuizForm
        key={`${resource.data.draft.id}-${stepKey}`}
        initial={resource.data.draft}
        step={steps[stepIndex]}
        index={stepIndex}
      />
    </Shell>
  );
}
function QuizForm({
  initial,
  step,
  index,
}: {
  initial: AssessmentDTO;
  step: StepDefinition;
  index: number;
}) {
  const router = useRouter();
  const { updateDraft, invalidate } = useSessionResource();
  const steps = stepsFor(initial.schemaVersion);
  const reviewing = initial.completedSteps.length === steps.length;
  const nextPath =
    reviewing || index === steps.length - 1
      ? "/review"
      : `/quiz/${steps[index + 1].key}`;
  useEffect(() => {
    router.prefetch(nextPath);
  }, [router, nextPath]);
  const [assessment, setAssessment] = useState(initial);
  const [value, setValue] = useState(String(initial.answers[step.field] ?? ""));
  const [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>();
  const [conflict, setConflict] = useState<AssessmentDTO>();
  const [validation, setValidation] = useState("");
  const parsedValue = step.options
    ? value
    : value.trim() === ""
      ? undefined
      : Number(value);
  const feedback = stepFeedback(step, parsedValue, assessment.answers);
  const character =
    step.key === "sex" && (value === "male" || value === "female")
      ? value
      : assessment.answers.sex;
  async function save(skip = false) {
    if (busy) return;
    setValidation("");
    setError(undefined);
    if (!fields[step.field].safeParse(skip ? null : parsedValue).success) {
      setValidation(
        step.options
          ? "请选择一个适合你的选项。"
          : `请填写 ${step.min}–${step.max} ${step.unit}之间的${step.field === "age" || step.integer ? "整数" : "数字，最多一位小数"}。`,
      );
      return;
    }
    if (
      step.field === "targetKg" &&
      assessment.answers.weightKg !== undefined &&
      assessment.answers.heightCm !== undefined &&
      assessment.answers.goal
    ) {
      const trial = answerSchema.safeParse({
        ...assessment.answers,
        targetKg: parsedValue,
        exercise: "rarely",
        activity: "sedentary",
      });
      const targetError = trial.error?.issues.find(
        (i) => i.path[0] === "targetKg",
      );
      if (targetError) {
        setValidation(targetError.message);
        return;
      }
    }
    if (step.optional && !skip) {
      const trial = answerSchema.safeParse({
        ...assessment.answers,
        [step.field]: parsedValue,
      });
      const issue = trial.error?.issues.find((i) => i.path[0] === step.field);
      if (issue) {
        setValidation(issue.message);
        return;
      }
    }
    setBusy(true);
    try {
      const saved = await api<AssessmentDTO>(
        `/api/v1/assessments/${assessment.id}/steps/${step.key}`,
        {
          method: "PUT",
          data: {
            expectedVersion: assessment.version,
            data: { [step.field]: skip ? null : parsedValue },
          },
        },
      );
      updateDraft(saved);
      router.push(nextPath);
    } catch (e) {
      if (e instanceof RequestError && e.status === 401) invalidate();
      if (e instanceof RequestError && e.code === "VERSION_CONFLICT") {
        try {
          setConflict(
            await api<AssessmentDTO>(`/api/v1/assessments/${assessment.id}`),
          );
        } catch {
          /* Original conflict is still shown. */
        }
      }
      setError(e);
      setBusy(false);
    }
  }
  return (
    <div className="quiz-wrap">
      <div className="quiz-progress">
        <BackLink
          href={
            reviewing
              ? "/review"
              : index === 0
                ? "/"
                : `/quiz/${steps[index - 1].key}`
          }
        >
          {reviewing ? "返回确认" : "上一步"}
        </BackLink>
        <span>
          {step.optional ? "选填" : "基础测评"}{" "}
          <b>{String(index + 1).padStart(2, "0")}</b> / {steps.length}
        </span>
      </div>
      <div
        className="progress-segments"
        aria-label={`第 ${index + 1} 步，共 ${steps.length} 步`}
      >
        {steps.map((s, i) => (
          <span key={s.key} className={i <= index ? "filled" : ""} />
        ))}
      </div>
      <form
        className="quiz-form"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
        noValidate
      >
        <StepIllustration scene={step.key} sex={character} />
        <Eyebrow>{step.eyebrow}</Eyebrow>
        <h1>{step.title}</h1>
        <p className="lead">{step.description}</p>
        {step.options ? (
          <div className="options" role="radiogroup" aria-label={step.title}>
            {step.options.map((o) => (
              <button
                key={o.value}
                type="button"
                role="radio"
                tabIndex={
                  (value ? value === o.value : o === step.options?.[0]) ? 0 : -1
                }
                disabled={busy}
                aria-checked={value === o.value}
                onKeyDown={(event) => {
                  const offset = {
                    ArrowDown: 1,
                    ArrowRight: 1,
                    ArrowUp: -1,
                    ArrowLeft: -1,
                  }[event.key];
                  if (!offset) return;
                  event.preventDefault();
                  const options = Array.from(
                    event.currentTarget.parentElement!.querySelectorAll(
                      "button",
                    ),
                  );
                  const next =
                    options[
                      (options.indexOf(event.currentTarget) +
                        offset +
                        options.length) %
                        options.length
                    ];
                  next.focus();
                  next.click();
                }}
                className={`option ${value === o.value ? "selected" : ""}`}
                onClick={() => {
                  setValue(o.value);
                  setValidation("");
                }}
              >
                <span className="option-icon">
                  <Icon name={o.icon} />
                </span>
                <span>
                  <strong>{o.label}</strong>
                  <small>{o.description}</small>
                </span>
                <span className="radio-circle">
                  {value === o.value && <Check size={13} />}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="measurement">
            <label htmlFor={step.field} className="sr-only">
              {step.title}
            </label>
            <div className={`number-box ${validation ? "invalid" : ""}`}>
              <input
                disabled={busy}
                id={step.field}
                name={step.field}
                type="number"
                inputMode={
                  step.field === "age" || step.integer ? "numeric" : "decimal"
                }
                step={step.field === "age" || step.integer ? "1" : "0.1"}
                min={step.min}
                max={step.max}
                value={value}
                onChange={(e) => {
                  setValue(e.target.value);
                  setValidation("");
                }}
                placeholder={step.placeholder}
                aria-describedby="measurement-help"
                aria-invalid={!!validation}
                autoComplete="off"
              />
              <span>{step.unit}</span>
            </div>
            <p id="measurement-help" className="field-help">
              支持范围 {step.min}–{step.max} {step.unit}
              {step.field !== "age" && !step.integer && "，最多一位小数"}
            </p>
            {step.field === "targetKg" &&
              assessment.answers.weightKg !== undefined && (
                <button
                  type="button"
                  className="text-button"
                  disabled={busy}
                  onClick={() => {
                    setValidation("");
                    setValue(String(assessment.answers.weightKg));
                  }}
                >
                  保持当前体重 · {assessment.answers.weightKg} kg
                </button>
              )}
          </div>
        )}
        <div
          className="answer-feedback"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          {feedback && (
            <p>
              <MessageCircle size={16} aria-hidden="true" />
              <span>{feedback}</span>
            </p>
          )}
        </div>
        {validation && (
          <p className="validation" role="alert">
            {validation}
          </p>
        )}
        <ErrorNotice error={error} />
        {conflict && (
          <div className="conflict">
            <p>
              当前已保存：
              {answerLabel(step.field, conflict.answers[step.field])}
              。请载入后确认，再修改。
            </p>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setAssessment(conflict);
                updateDraft(conflict);
                setValue(String(conflict.answers[step.field] ?? ""));
                setError(undefined);
                setConflict(undefined);
              }}
            >
              载入最新答案
            </button>
          </div>
        )}
        <div className="quiz-actions">
          <Button type="submit" busy={busy} busyLabel="正在保存…">
            {reviewing
              ? "保存并返回确认"
              : index === steps.length - 1
                ? "检查我的答案"
                : "保存并继续"}
            <ArrowRight size={18} />
          </Button>
          {step.optional && (
            <button
              className="skip-step text-button"
              type="button"
              disabled={busy}
              onClick={() => save(true)}
            >
              {assessment.answers[step.field] != null
                ? "清除并跳过"
                : "暂时跳过"}
            </button>
          )}
          <TrustNote>
            {assessment.completedSteps.length
              ? "先前答案已保存，继续后保存本步"
              : "继续后自动保存，随时可以回来"}
          </TrustNote>
        </div>
      </form>
      <span className="quiz-bottom-note">小小一步，也值得认真对待。</span>
    </div>
  );
}
export function Review() {
  const { data, error, retry, submitted, updateDraft } = useSessionResource();
  const steps = stepsFor(data?.draft?.schemaVersion);
  const [savingTime, setSavingTime] = useState(false);
  const valid = answerSchema.safeParse(data?.draft?.answers);
  const targetIssue = valid.success
    ? undefined
    : valid.error.issues.find((i) => i.code === "custom");
  const problem = steps.find((s) => s.field === targetIssue?.path[0]);
  const [busy, setBusy] = useState(false),
    [submitError, setSubmitError] = useState<unknown>();
  const router = useRouter();
  async function saveTime(minutes: TimeLimit | null) {
    if (!data?.draft || busy || savingTime) return;
    setSavingTime(true);
    setSubmitError(undefined);
    try {
      updateDraft(
        await api<AssessmentDTO>(
          `/api/v1/assessments/${data.draft.id}/steps/time`,
          {
            method: "PUT",
            data: {
              expectedVersion: data.draft.version,
              data: { sessionMinutes: minutes },
            },
          },
        ),
      );
    } catch (e) {
      setSubmitError(e);
    } finally {
      setSavingTime(false);
    }
  }
  async function submit() {
    if (!data?.draft) return;
    setBusy(true);
    setSubmitError(undefined);
    try {
      await api(`/api/v1/assessments/${data.draft.id}/submit`, {
        method: "POST",
        data: { expectedVersion: data.draft.version },
      });
      submitted(data.draft.id);
      router.push(`/results/${data.draft.id}`);
    } catch (e) {
      setSubmitError(e);
      setBusy(false);
    }
  }
  return (
    <Shell compact>
      {error ? (
        <div className="narrow">
          <ErrorNotice error={error} retry={retry} />
        </div>
      ) : !data ? (
        <Loading />
      ) : !data.draft ? (
        <div className="narrow empty-state">
          <h1>你的报告已经准备好了</h1>
          <Link
            href={data.latestReportId ? `/results/${data.latestReportId}` : "/"}
            className="button"
          >
            {data.latestReportId ? "查看报告" : "开始测评"}
          </Link>
        </div>
      ) : (
        <div className="review-wrap">
          <BackLink href="/">返回首页</BackLink>
          <StepIllustration scene="review" sex={data.draft.answers.sex} />
          <Eyebrow>ONE MOMENT FOR YOURSELF</Eyebrow>
          <h1>
            确认你的<span className="text-accent">练习起点</span>
          </h1>
          <p className="lead">点任意一行即可修改，保存后直接回到这里。</p>
          <div className="answer-list">
            {steps.map((s) => (
              <Link key={s.key} href={`/quiz/${s.key}`}>
                <span>
                  {
                    {
                      goal: "我的目标",
                      sex: "计算参数",
                      age: "年龄",
                      heightCm: "身高",
                      weightKg: "当前体重",
                      targetKg: "目标体重",
                      exercise: "运动频率",
                      activity: "日常活动",
                      waistCm: "腰围",
                      moderateMinutes: "中等强度",
                      vigorousMinutes: "高强度",
                      strengthDays: "力量训练",
                      sittingHours: "日均坐姿",
                      sleepHours: "日均睡眠",
                    }[s.field]
                  }
                </span>
                <strong>
                  {answerLabel(s.field, data.draft!.answers[s.field])}
                </strong>
                <PencilLine size={15} />
              </Link>
            ))}
          </div>
          <fieldset className="time-picker" disabled={busy || savingTime}>
            <legend>
              一次能留出多久？ <small>选填</small>
            </legend>
            <div>
              {([null, 10, 20, 30] as const).map((n) => (
                <button
                  key={n ?? 0}
                  aria-pressed={(data.draft?.sessionMinutes ?? null) === n}
                  onClick={() => saveTime(n)}
                >
                  {n ? n + " 分钟" : "随习惯"}
                </button>
              ))}
            </div>
            <p role="status">
              {savingTime
                ? "正在保存…"
                : data.draft.sessionMinutes
                  ? "已保存 · 每次最多 " +
                    data.draft.sessionMinutes +
                    " 分钟，时间紧就缩短练习。"
                  : "按运动频率安排。这里的选择只影响练习时长，不改变热量估算。"}
            </p>
          </fieldset>
          {targetIssue && (
            <p className="validation" role="alert">
              {targetIssue.message}{" "}
              <Link href={`/quiz/${problem?.key ?? "target"}`}>修改答案 →</Link>
            </p>
          )}
          <ErrorNotice
            error={submitError}
            retry={() => {
              retry();
              setSubmitError(undefined);
            }}
          />
          {data.draft.completedSteps.length < steps.length ? (
            <Link href={`/quiz/${data.draft.nextStep}`} className="button">
              补齐未完成的信息 <ArrowRight size={18} />
            </Link>
          ) : (
            <Button
              busy={busy}
              disabled={savingTime || !!targetIssue || !!submitError}
              busyLabel="正在生成报告…"
              onClick={submit}
            >
              {data.subscription.active
                ? "生成我的完整报告"
                : "生成我的免费报告"}{" "}
              <ArrowRight size={18} />
            </Button>
          )}
          <TrustNote>数据只用于测评估算，不构成医疗建议</TrustNote>
        </div>
      )}
    </Shell>
  );
}
