"use client";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Flower2,
  ChartNoAxesCombined,
  Users,
  WalletCards,
  BookOpen,
  Activity,
  ScrollText,
  RefreshCw,
  ChevronRight,
  ArrowUpRight,
  Search,
} from "lucide-react";
import type { Panels } from "@/server/operations";
import { roles, type Role } from "@/domain/studio";
import { api, RequestError } from "@/features/api";
import { useSessionResource } from "@/features/session-context";
import { ErrorNotice, Loading } from "@/features/ui";
import { Cards, Overview } from "@/features/admin/overview";
import { Editor, type Action } from "@/features/admin/editor";
import { samplePanels } from "@/features/admin/sample";
import "./admin.css";
const nav = [
  ["overview", "数据总览", ChartNoAxesCombined],
  ["users", "用户管理", Users],
  ["orders", "模拟订单", WalletCards],
  ["content", "内容管理", BookOpen],
  ["health", "服务监控", Activity],
  ["audit", "操作审计", ScrollText],
] as const;
type Tab = keyof Panels;
const names = ["", "身体测评", "身体测评", "工位短练", "工作日课程"];
const stamp = (v: string) =>
  new Date(v).toLocaleString("zh-CN", { hour12: false });
export default function Admin() {
  const { ready, data, error, retry } = useSessionResource();
  if (!ready) return <Loading />;
  if (error && !(error instanceof RequestError && error.status === 401))
    return <ErrorNotice error={error} retry={retry} />;
  const role = data?.account?.role ?? "member";
  return <Console key={data?.sessionId + role} role={role} />;
}
function Console({ role }: { role: Role }) {
  const demo = role === "member";
  const tabs = nav.filter(
    ([key]) =>
      demo ||
      role === "admin" ||
      key === (role === "editor" ? "content" : "overview"),
  );
  const [tab, change] = useState<Tab>(tabs[0][0]),
    [page, go] = useState(1),
    [q, filter] = useState(""),
    [range, days] = useState(7),
    [revision, bump] = useState(0);
  const [detail, open] = useState(""),
    [response, load] = useState<{ key: string; results: Partial<Panels> }>(),
    [error, fail] = useState<unknown>(),
    [busy, work] = useState(false),
    [message, say] = useState("");
  const confirm = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState<{
    route: string;
    data: Record<string, unknown>;
    message: string;
  }>();
  const act: Action = (route, data, message) => {
    setPending({ route, data, message });
    confirm.current?.showModal();
  };
  const refresh = () => {
    open("");
    fail(undefined);
    bump((n) => n + 1);
  };
  const key = [tab, page, range, revision, q].join(":");
  const results: Partial<Panels> = demo
    ? samplePanels(range)
    : response?.key === key
      ? response.results
      : {};
  useEffect(() => {
    const controller = new AbortController();
    async function read() {
      if (demo) return;
      try {
        const value = await api(
          "/api/v1/admin/" +
            tab +
            "?page=" +
            page +
            "&range=" +
            range +
            "&q=" +
            encodeURIComponent(q),
          { signal: controller.signal },
        );
        if (!controller.signal.aborted) {
          fail(undefined);
          load({ key, results: { [tab]: value } });
        }
      } catch (e) {
        if (!controller.signal.aborted) fail(e);
      }
    }
    void read();
    return () => controller.abort();
  }, [tab, page, range, revision, q, demo, key]);
  function select(t: Tab) {
    fail(undefined);
    change(t);
    filter("");
    go(1);
    say("");
    open("");
  }
  async function perform() {
    if (!pending || busy) return;
    work(true);
    fail(undefined);
    try {
      if (!demo)
        await api("/api/v1/admin/" + pending.route, {
          method: "POST",
          data: pending.data,
        });
      say(
        demo
          ? "预览结束。样例数据未写入数据库。"
          : "已保存，操作已记入审计记录。",
      );
      confirm.current?.close();
      refresh();
    } catch (e) {
      confirm.current?.close();
      fail(e);
    } finally {
      work(false);
    }
  }
  const { overview, users, orders, content, health, audit } = results;
  const table = users ?? orders ?? audit;
  const match = (s: string) =>
    !demo || !q || s.toLowerCase().includes(q.toLowerCase());
  return (
    <div className="ops">
      <aside className="ops-nav">
        <Link className="ops-logo" href="/">
          <Flower2 size={28} strokeWidth={1.4} />
          舒展 <span>STUDIO</span>
        </Link>
        <small>运营工作台</small>
        <nav>
          {tabs.map(([key, title, Icon]) => (
            <button
              key={key}
              aria-pressed={tab === key}
              onClick={() => select(key)}
            >
              <Icon size={18} />
              {title}
            </button>
          ))}
        </nav>
        <div className="ops-foot">
          <Link href="/account">
            {demo ? "登录账户" : roles[role]}
            <ChevronRight size={16} />
          </Link>
          <Link href="/">
            回到网站 <ArrowUpRight size={16} />
          </Link>
        </div>
      </aside>
      <main>
        {demo && (
          <div className="demo-banner">
            <span>演示模式 · 全部为虚构样例，操作不会影响网站。</span>
            <Link href="/account">账户与授权 ↗</Link>
          </div>
        )}
        <div className="ops-header">
          <div>
            <small>舒展 Studio　 /　 {demo ? "示例工作台" : roles[role]}</small>
            <h1>{nav.find(([key]) => key === tab)![1]}</h1>
          </div>
          <div className="tools">
            {tab === "overview" && (
              <div className="ops-segments">
                {[7, 30, 90].map((n) => (
                  <button
                    key={n}
                    aria-pressed={range === n}
                    onClick={() => days(n)}
                  >
                    {n} 天
                  </button>
                ))}
              </div>
            )}
            <button
              className="refresh"
              aria-label="刷新数据"
              onClick={() => {
                say("");
                refresh();
              }}
            >
              <RefreshCw size={17} />
            </button>
          </div>
        </div>
        {message && (
          <p className="ops-msg" role="status">
            {message}
          </p>
        )}
        {error ? <ErrorNotice error={error} retry={refresh} /> : null}
        {!results[tab] && !error && <Loading />}
        {tab === "overview" && overview && <Overview data={overview} />}
        {tab === "content" && content && (
          <Editor key={revision} content={content} act={act} busy={busy} />
        )}
        {tab === "health" && health && (
          <>
            <Cards
              rows={[
                ["请求数", health.total, "当前实例 · 最近一小时"],
                ["P50", health.p50 + " ms", "接口处理时间中位数"],
                ["P95", health.p95 + " ms", "P99 · " + health.p99 + " ms"],
                ["服务端错误", health.errors, "慢请求 " + health.slow + " 次"],
              ]}
            />
            <section className="ops-panel">
              <h2>接口表现</h2>
              <p>
                当前进程最近 2,000 次业务 API 调用，重启会清空。耗时达到 1
                秒记为慢请求。
              </p>
              <div className="ops-scroll">
                <table>
                  <thead>
                    <tr>
                      {[
                        "接口",
                        "请求",
                        "P50 (ms)",
                        "P95 (ms)",
                        "P99 (ms)",
                        "慢请求",
                        "5xx",
                      ].map((k) => (
                        <th key={k}>{k}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {health.routes.map((r) => (
                      <tr key={r.route}>
                        <td>{r.route}</td>
                        <td>{r.total}</td>
                        <td>{r.p50}</td>
                        <td>{r.p95}</td>
                        <td>{r.p99}</td>
                        <td>{r.slow}</td>
                        <td>{r.errors}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
            <section className="ops-panel">
              <h2>最近异常与慢请求</h2>
              {!health.alerts.length ? (
                <p>当前没有记录。</p>
              ) : (
                health.alerts.map((a) => (
                  <div className="ops-row" key={a.requestId}>
                    <b>{a.route}</b>
                    {stamp(a.at)} · HTTP {a.status} · {a.ms} ms
                    <code>{a.requestId}</code>
                  </div>
                ))
              )}
            </section>
          </>
        )}
        {table &&
          ((tab === "users" && users) ||
            (tab === "orders" && orders) ||
            (tab === "audit" && audit)) && (
            <section className="ops-panel">
              {tab !== "audit" && (
                <form
                  key={tab + q}
                  className="ops-search"
                  onSubmit={(e) => {
                    e.preventDefault();
                    filter(
                      String(new FormData(e.currentTarget).get("q")).trim(),
                    );
                    go(1);
                  }}
                >
                  <Search size={17} />
                  <input
                    name="q"
                    aria-label="搜索"
                    placeholder={demo ? "搜索样例编号" : "按用户名开头查找"}
                    defaultValue={q}
                    pattern="[a-zA-Z0-9_]*"
                    maxLength={32}
                  />
                  <button>查找</button>
                  {q && (
                    <button
                      type="button"
                      onClick={() => {
                        filter("");
                        go(1);
                      }}
                    >
                      清空
                    </button>
                  )}
                </form>
              )}
              {tab === "users" && users && (
                <>
                  <p>
                    仅显示脱敏用户名和最近三份测评的状态。点击用户行查看详情。
                  </p>
                  {users.items
                    .filter((r) => match(r.id))
                    .map((r) => (
                      <div key={r.id} className="user-block">
                        <button
                          className="user-summary"
                          aria-expanded={detail === r.id}
                          onClick={() => open(detail === r.id ? "" : r.id)}
                        >
                          <b>
                            {r.alias} <small>#{r.id.slice(0, 8)}</small>
                          </b>
                          <span>{roles[r.role as Role] ?? "游客"}</span>
                          <span>{r.count} 份测评</span>
                          <span className={r.active ? "pill" : ""}>
                            {r.active ? "已解锁" : "免费"}
                          </span>
                          <ChevronRight size={16} />
                        </button>
                        {detail === r.id && (
                          <div className="user-detail">
                            <p>
                              首次访问 {stamp(r.since)}　
                              {r.active && r.until
                                ? "权益到期 " + stamp(r.until)
                                : ""}
                            </p>
                            {r.recent.map((a, i) => (
                              <p key={i}>
                                {stamp(a.date)}　{names[a.kind]}　
                                {a.status === "draft" ? "填写中" : "已提交"}
                              </p>
                            ))}
                            {r.role !== "guest" && r.role !== "admin" && (
                              <div className="ops-segments">
                                {(["member", "analyst", "editor"] as const).map(
                                  (k) => (
                                    <button
                                      key={k}
                                      disabled={r.role === k}
                                      aria-pressed={r.role === k}
                                      onClick={() =>
                                        act(
                                          "role",
                                          {
                                            id: r.id,
                                            previous: r.role,
                                            role: k,
                                          },
                                          "将 " +
                                            r.alias +
                                            " 的角色改为" +
                                            roles[k] +
                                            "？该账户需要重新登录。",
                                        )
                                      }
                                    >
                                      {roles[k]}
                                    </button>
                                  ),
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                </>
              )}
              {tab === "orders" && orders && (
                <>
                  <p>演示订单实付均为 ¥0。仅当前有效的开通订单可以模拟退款。</p>
                  <div className="ops-scroll">
                    <table>
                      <thead>
                        <tr>
                          {[
                            "事件编号",
                            "用户编号",
                            "产品",
                            "时间",
                            "状态",
                            "操作",
                          ].map((k) => (
                            <th key={k}>{k}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {orders.items
                          .filter((r) => match(r.id))
                          .map((r) => (
                            <tr key={r.id}>
                              <td>{r.id.slice(0, 8)}</td>
                              <td>{r.user}</td>
                              <td>{names[r.kind]}</td>
                              <td>{stamp(r.created)}</td>
                              <td>{r.status}</td>
                              <td>
                                {r.canRefund ? (
                                  <button
                                    onClick={() =>
                                      act(
                                        "refund",
                                        { id: r.id },
                                        "模拟退款并立即停止用户 " +
                                          r.user +
                                          " 本期的解锁权益？",
                                      )
                                    }
                                  >
                                    模拟退款
                                  </button>
                                ) : (
                                  "—"
                                )}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
              {tab === "audit" && audit && (
                <>
                  <p>
                    角色调整、内容发布和退款记录与业务变更在同一事务内保存。
                  </p>
                  {audit.items.map((a) => (
                    <div key={a.id} className="ops-row">
                      <b>{a.action}</b>
                      <span>
                        操作人 {a.actor}　对象 {a.target}
                      </span>
                      <small>{stamp(a.createdAt)}</small>
                    </div>
                  ))}
                </>
              )}
              {!table.items.some((r) => match(String(r.id))) && (
                <p>暂无记录。</p>
              )}
              <div className="tools pagination">
                <button disabled={page === 1} onClick={() => go(page - 1)}>
                  上一页
                </button>
                <span>{page}</span>
                <button disabled={!table.more} onClick={() => go(page + 1)}>
                  下一页
                </button>
              </div>
            </section>
          )}
      </main>
      <dialog ref={confirm} className="ops-confirm">
        <h2>{pending?.message}</h2>
        {demo && <p>演示模式只预览操作。</p>}
        <div className="tools">
          <button disabled={busy} onClick={() => confirm.current?.close()}>
            取消
          </button>
          <button className="solid" disabled={busy} onClick={perform}>
            {busy ? "处理中…" : "确认操作"}
          </button>
        </div>
      </dialog>
    </div>
  );
}
