"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  CheckCheck,
  PencilLine,
  MessageCircle,
} from "lucide-react";
import {
  steps,
  fields,
  answerSchema,
  answerLabel,
  type AssessmentDTO,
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
  const stepIndex = steps.findIndex((s) => s.key === stepKey);
  if (stepIndex < 0)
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
  const nextPath =
    index === steps.length - 1 ? "/review" : `/quiz/${steps[index + 1].key}`;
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
  async function save(event: React.FormEvent) {
    event.preventDefault();
    setValidation("");
    setError(undefined);
    if (!fields[step.field].safeParse(parsedValue).success) {
      setValidation(
        step.options
          ? "请选择一个适合你的选项。"
          : `请填写 ${step.min}–${step.max} ${step.unit}之间的${step.field === "age" ? "整数" : "数字，最多一位小数"}。`,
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
      if (!trial.success) {
        setValidation(trial.error.issues[0]?.message ?? "请检查目标体重。");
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
            data: { [step.field]: parsedValue },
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
        <BackLink href={index === 0 ? "/" : `/quiz/${steps[index - 1].key}`}>
          上一步
        </BackLink>
        <span>
          了解自己 <b>{String(index + 1).padStart(2, "0")}</b> / 08
        </span>
      </div>
      <div
        className="progress-segments"
        aria-label={`第 ${index + 1} 步，共 8 步`}
      >
        {steps.map((s, i) => (
          <span key={s.key} className={i <= index ? "filled" : ""} />
        ))}
      </div>
      <form className="quiz-form" onSubmit={save} noValidate>
        <StepIllustration
          scene={step.key}
          sex={character}
          answered={!!feedback}
          value={parsedValue}
        />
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
                aria-checked={value === o.value}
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
                id={step.field}
                name={step.field}
                type="number"
                inputMode={step.field === "age" ? "numeric" : "decimal"}
                step={step.field === "age" ? "1" : "0.1"}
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
                autoFocus
              />
              <span>{step.unit}</span>
            </div>
            <p id="measurement-help" className="field-help">
              支持范围 {step.min}–{step.max} {step.unit}
              {step.field !== "age" && "，最多一位小数"}
            </p>
            {step.field === "targetKg" &&
              assessment.answers.goal === "maintain" && (
                <button
                  type="button"
                  className="text-button"
                  onClick={() =>
                    setValue(String(assessment.answers.weightKg ?? ""))
                  }
                >
                  使用当前体重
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
            {index === steps.length - 1 ? "检查我的答案" : "保存并继续"}
            <ArrowRight size={18} />
          </Button>
          <TrustNote>
            <CheckCheck size={14} />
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
  const { data, error, retry, submitted } = useSessionResource();
  const [busy, setBusy] = useState(false),
    [submitError, setSubmitError] = useState<unknown>();
  const router = useRouter();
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
          <BackLink href="/quiz/activity">返回测评</BackLink>
          <StepIllustration scene="review" sex={data.draft.answers.sex} />
          <Eyebrow>ONE MOMENT FOR YOURSELF</Eyebrow>
          <h1>
            来，认识一下<span className="text-accent">此刻的你。</span>
          </h1>
          <p className="lead">
            确认下面的信息，我们将据此生成你的健康测评报告。
          </p>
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
          <ErrorNotice
            error={submitError}
            retry={() => {
              retry();
              setSubmitError(undefined);
            }}
          />
          {data.draft.completedSteps.length < 8 ? (
            <Link href={`/quiz/${data.draft.nextStep}`} className="button">
              补齐未完成的信息 <ArrowRight size={18} />
            </Link>
          ) : (
            <Button busy={busy} busyLabel="正在生成报告…" onClick={submit}>
              生成我的免费报告 <ArrowRight size={18} />
            </Button>
          )}
          <TrustNote>数据只用于测评估算，不构成医疗建议</TrustNote>
        </div>
      )}
    </Shell>
  );
}
