"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import {
  Shell,
  BackLink,
  ErrorNotice,
  Loading,
  useResource,
} from "@/features/ui";
import { answerLabel, type Answers } from "@/domain/assessment";

type HistoryPage = {
  items: {
    id: string;
    submittedAt: string;
    kind?: "desk" | "course";
    goal: Answers["goal"];
    weightKg: number;
    targetKg: number;
  }[];
  next: string | null;
};

export default function History() {
  const [cursors, setCursors] = useState<string[]>([]);
  const before = cursors.at(-1);
  const { data, error, retry } = useResource<HistoryPage>(
    "/api/v1/assessments" +
      (before ? "?before=" + encodeURIComponent(before) : ""),
  );
  return (
    <Shell>
      <div className="review-wrap history">
        <BackLink href="/">返回首页</BackLink>
        <h1>历史报告</h1>
        <p className="lead">
          按提交时间排列。打开一份报告，继续当时的计划。早期版本仅保留原有估算。
        </p>
        {error ? (
          <ErrorNotice error={error} retry={retry} />
        ) : !data ? (
          <Loading />
        ) : !data.items.length ? (
          <p className="lead">还没有已提交的测评。</p>
        ) : (
          <div className="history-list">
            {data.items.map((item) => (
              <Link key={item.id} href={`/results/${item.id}`}>
                <span>
                  <time dateTime={item.submittedAt}>
                    {new Date(item.submittedAt).toLocaleString("zh-CN", {
                      hour12: false,
                    })}
                  </time>
                  <strong>
                    {item.kind === "course"
                      ? "工作日舒展 · 5 节课"
                      : item.kind === "desk"
                        ? "工位轻运动 · 5 个工作日"
                        : answerLabel("goal", item.goal) +
                          " · " +
                          item.weightKg +
                          " → " +
                          item.targetKg +
                          " kg"}
                  </strong>
                </span>
                <ArrowRight size={18} />
              </Link>
            ))}
          </div>
        )}
        <div className="history-links">
          {before && (
            <button
              className="text-button"
              onClick={() => setCursors((c) => c.slice(0, -1))}
            >
              上一页
            </button>
          )}
          {data?.next && (
            <button
              className="text-button"
              onClick={() => setCursors([...cursors, data.next!])}
            >
              更早的报告
            </button>
          )}
        </div>
      </div>
    </Shell>
  );
}
