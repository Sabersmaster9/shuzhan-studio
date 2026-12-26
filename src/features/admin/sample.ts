import type { Panels } from "@/server/operations";
import { initialCatalog } from "@/domain/studio";
import { questions } from "@/domain/course";
export function samplePanels(days: number): Panels {
  const now = new Date("2026-12-20T10:30:00Z").getTime();
  const date = (i: number) => new Date(now - i * 86400000).toISOString();
  const trend = Array.from({ length: days }, (_, i) => {
    const j = days - 1 - i;
    const started = Math.round(
      70 + Math.cos(j * 1.25) * 22 + Math.sin(j * 2.2) * 12 - j * 0.25,
    );
    const submitted = Math.round(started * (0.65 + 0.1 * Math.cos(j)));
    return {
      day: date(j).slice(0, 10),
      started,
      submitted,
      paid: Math.round(submitted * 0.16),
    };
  });
  const sum = (key: "started" | "submitted" | "paid") =>
    trend.reduce((s, x) => s + x[key], 0);
  const started = sum("started"),
    submitted = sum("submitted"),
    paid = sum("paid"),
    fraction = (v: number) => Math.round(v * submitted);
  const ten = fraction(0.28),
    twelve = fraction(0.47);
  const totals = {
    started,
    submitted,
    paid,
    views: fraction(0.98),
    played: fraction(0.71),
    finished: fraction(0.53),
    checkout: fraction(0.32),
    refunded: 2,
    eligible: fraction((days - 2) / days),
    d1: fraction(0.19),
    checks: fraction(0.36),
    hard: fraction(0.05),
    light: fraction(0.06),
    right: fraction(0.17),
    ten,
    twelve,
    fifteen: submitted - ten - twelve,
  };
  const log = ["发布课程与问卷", "模拟退款", "角色 member → editor"];
  return {
    overview: {
      totals,
      trend,
      registered: fraction(0.38),
      active: 176,
      home: started * 4,
      trial: started + 27,
      trialFinish: started - 31,
      progress: questions.map((q, i) => ({
        label: q.name,
        n:
          started -
          Math.round(
            (started - submitted) *
              [0.13, 0.19, 0.25, 0.51, 0.58, 0.6, 0.63, 0.69, 0.71, 0.82, 0.96][
                i
              ],
          ),
      })),
    },
    users: {
      more: false,
      items: Array.from({ length: 9 }, (_, i) => ({
        id: "e72d0f5" + i,
        alias: [
          "jo•••n",
          "al•••i",
          "访客",
          "li•••y",
          "ar•••e",
          "hy•••t",
          "访客",
          "yu•••a",
          "访客",
        ][i],
        role: i % 3 === 2 ? "guest" : i === 1 ? "editor" : "member",
        since: date(i),
        count: (i % 4) + 1,
        active: i % 3 === 0,
        until: i % 3 === 0 ? date(i - 28) : null,
        recent: [
          { date: date(i), kind: 4, status: i % 2 ? "draft" : "submitted" },
        ],
      })),
    },
    orders: {
      more: false,
      items: Array.from({ length: 8 }, (_, i) => ({
        id: "ab37e29" + i,
        user: "e72d0f5" + i,
        kind: 4,
        created: date(i),
        status: i === 2 ? "已退款" : i === 4 ? "已记录" : "已开通",
        canRefund: i !== 2 && i !== 4,
      })),
    },
    content: {
      data: initialCatalog,
      version: 3,
      history: [
        { version: 3, date: date(0) },
        { version: 2, date: date(4) },
      ],
    },
    health: {
      total: 1480,
      errors: 1,
      slow: 2,
      p50: 36,
      p95: 102,
      p99: 228,
      routes: [
        "GET me",
        "PUT steps",
        "POST submit",
        "GET result",
        "POST pay",
      ].map((route, i) => ({
        route,
        total: [601, 525, 161, 157, 36][i],
        errors: i === 3 ? 1 : 0,
        slow: i === 1 ? 2 : 0,
        p50: 25 + i * 9,
        p95: 69 + i * 25,
        p99: 160 + i * 41,
      })),
      alerts: [
        {
          route: "GET result",
          at: date(0),
          ms: 121,
          status: 500,
          requestId: "sample-47",
        },
        {
          route: "PUT steps",
          at: date(0),
          ms: 1240,
          status: 200,
          requestId: "sample-11",
        },
      ],
    },
    audit: {
      more: false,
      items: log.map((action, i) => ({
        id: i,
        action,
        actor: "c78102a8",
        target: ["v3", "ab37e292", "e72d0f51"][i],
        createdAt: date(i),
      })),
    },
  };
}
