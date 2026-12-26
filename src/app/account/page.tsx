"use client";
import Link from "next/link";
import Image from "next/image";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { ArrowRight, LogOut } from "lucide-react";
import { api, RequestError } from "@/features/api";
import { useSessionResource } from "@/features/session-context";
import { Shell, Button, Loading, ErrorNotice } from "@/features/ui";
import { roles } from "@/domain/studio";
const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
};
function Privacy() {
  const off = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return localStorage.getItem("studio:analytics") === "off";
      } catch {
        return true;
      }
    },
    () => true,
  );
  return (
    <label className="optout">
      <input
        type="checkbox"
        checked={off}
        onChange={(e) => {
          try {
            localStorage.setItem(
              "studio:analytics",
              e.target.checked ? "off" : "on",
            );
            window.dispatchEvent(new Event("storage"));
          } catch {}
        }}
      />
      关闭此浏览器的使用统计
    </label>
  );
}
const titles = {
  login: "登录",
  register: "创建账户",
  password: "更新密码",
  activate: "开通管理权限",
};
type Mode = keyof typeof titles;
export default function AccountPage() {
  const { ready, data, error: readError, retry } = useSessionResource();
  const user = data?.account,
    guest = !!data && !user;
  const [mode, change] = useState<Mode>(() =>
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).has("register")
        ? "register"
        : "login",
    ),
    [busy, work] = useState(false),
    [error, fail] = useState(""),
    [reset, renew] = useState(0);
  const [note, notify] = useState("");
  function choose(m: Mode) {
    change(m);
    fail("");
    notify("");
    renew((n) => n + 1);
  }
  async function send(action: string, payload: unknown) {
    work(true);
    fail("");
    notify("");
    try {
      await api("/api/v1/account/" + action, { method: "POST", data: payload });
      if (action === "password") {
        choose("login");
        notify("密码已更新，其他设备已退出。");
        return;
      }
      window.location.replace(
        action === "activate"
          ? "/admin"
          : action === "logout"
            ? "/"
            : "/account",
      );
    } catch (e) {
      fail(e instanceof Error ? e.message : "请稍后再试。");
    } finally {
      work(false);
    }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void send(mode, Object.fromEntries(new FormData(e.currentTarget)));
  }
  const form = (
    <form key={reset} onSubmit={submit}>
      {!user && (
        <label>
          用户名
          <input
            name="username"
            autoComplete="username"
            required
            pattern={"[a-zA-Z][a-zA-Z0-9_]{3,31}"}
            minLength={4}
            maxLength={32}
          />
          <small>4–32 位，英文字母开头，可含数字和下划线</small>
        </label>
      )}
      <label>
        {user ? "当前密码" : "密码"}
        <input
          name="password"
          type="password"
          autoComplete={
            mode === "register" ? "new-password" : "current-password"
          }
          minLength={12}
          maxLength={128}
          required
        />
        {mode === "register" && (
          <small>至少 12 位。请妥善保存，目前不支持找回密码。</small>
        )}
      </label>
      {mode === "activate" && (
        <label>
          一次性授权码
          <input
            name="code"
            required
            autoComplete="off"
            minLength={48}
            maxLength={48}
          />
        </label>
      )}
      {mode === "password" && (
        <label>
          新密码
          <input
            name="next"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={128}
          />
          <small>更新后其他设备会退出登录。</small>
        </label>
      )}
      {guest && mode === "login" && (
        <label className="accept">
          <input type="checkbox" required />
          我知道登录已有账户后，当前游客记录将无法再访问。想保留这些记录，可以改选注册。
        </label>
      )}
      <Button type="submit" busy={busy}>
        {titles[mode]} <ArrowRight size={16} />
      </Button>
    </form>
  );
  return (
    <Shell>
      <div className="member-page">
        <div className="account-art">
          <Image
            src="/quiz/sitting.webp"
            alt=""
            unoptimized
            width={700}
            height={700}
            priority
          />
        </div>
        <section>
          <span className="kicker">舒展 · 我的账户</span>
          {!ready ? (
            <Loading />
          ) : readError &&
            !(readError instanceof RequestError && readError.status === 401) ? (
            <ErrorNotice error={readError} retry={retry} />
          ) : user ? (
            <>
              <h1>{user.username}</h1>
              <p>
                {roles[user.role]} · {user.code}　
                {data?.subscription.active
                  ? "已解锁至 " +
                    new Date(data.subscription.expiresAt!).toLocaleDateString(
                      "zh-CN",
                    )
                  : "免费使用中"}
              </p>
              <div className="member-links">
                {user.role !== "member" && (
                  <Link href="/admin">
                    进入运营后台 <ArrowRight size={18} />
                  </Link>
                )}
                {data?.integratedDraft && (
                  <Link href={"/desk/" + data.integratedDraft.id}>
                    继续工位测评
                  </Link>
                )}
                {data?.courseDraft && (
                  <Link href={"/desk/" + data.courseDraft.id}>
                    继续旧版工位测评 <ArrowRight size={18} />
                  </Link>
                )}
                {data?.latestReportId && (
                  <Link href={"/results/" + data.latestReportId}>
                    打开最新计划 <ArrowRight size={18} />
                  </Link>
                )}
                <Link href="/history">
                  历史报告 <ArrowRight size={18} />
                </Link>
              </div>
              <div className="member-actions">
                <button
                  disabled={busy}
                  onClick={() =>
                    choose(mode === "password" ? "login" : "password")
                  }
                >
                  修改密码
                </button>
                {user.role !== "admin" && (
                  <button
                    disabled={busy}
                    onClick={() =>
                      choose(mode === "activate" ? "login" : "activate")
                    }
                  >
                    开通管理权限
                  </button>
                )}
              </div>
              {(mode === "password" || mode === "activate") && form}
              <div className="member-actions">
                <button disabled={busy} onClick={() => send("logout", {})}>
                  <LogOut size={15} />
                  退出登录
                </button>
                <button
                  disabled={busy}
                  onClick={() => send("logout", { all: true })}
                >
                  退出所有设备
                </button>
              </div>
            </>
          ) : (
            <>
              <h1>{mode === "login" ? "接着上次练" : "保存你的课表"}</h1>
              <p>
                {mode === "login"
                  ? "登录后，换一台设备也可以继续。"
                  : "这台设备上的游客草稿、报告和已解锁权益都会跟着你。"}
              </p>
              <div className="account-tabs">
                {(["login", "register"] as const).map((m) => (
                  <button
                    key={m}
                    disabled={busy}
                    aria-pressed={mode === m}
                    onClick={() => choose(m)}
                  >
                    {m === "login" ? "已有账户" : "注册"}
                  </button>
                ))}
              </div>
              {form}
            </>
          )}
          {error && <p role="alert">{error}</p>}
          {note && <p role="status">{note}</p>}
          <Privacy />
        </section>
      </div>
    </Shell>
  );
}
