"use client";

import Link from "next/link";
import {
  ArrowRight,
  Check,
  Flower2,
  Leaf,
  Sun,
  Sparkles,
  Heart,
  UserRound,
  ShieldCheck,
  ArrowLeft,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useSessionResource } from "./session-context";
import { api, RequestError } from "./api";

export function Shell({
  children,
  compact = false,
}: {
  children: ReactNode;
  compact?: boolean;
}) {
  const account = useSessionResource().data?.account;
  return (
    <div className={compact ? "app compact" : "app"}>
      <header className="site-header">
        <Link href="/" className="brand" aria-label="舒展 Studio 首页">
          <Flower2 size={30} strokeWidth={1.4} />
          <span>
            舒展 <small>STUDIO</small>
          </span>
        </Link>
        <nav>
          <Link className="quiet-link studio-trial-link" href="/#try">
            免费课程
          </Link>
          <Link href="/desk/sample" className="quiet-link">
            课表示例
          </Link>
          <Link href="/about" className="quiet-link more-about">
            关于舒展 <ArrowRight size={14} />
          </Link>
          <Link className="quiet-link account-link" href="/account">
            <UserRound size={16} />
            {account ? "我的账户" : "登录"}
          </Link>
        </nav>
      </header>
      <main>{children}</main>
      <footer className="site-footer">
        <span>舒展 STUDIO · 工作日轻运动</span>
        <div>
          <Link href="/about">模型与隐私说明</Link>
          <Link href="/admin">运营后台</Link>
          <span>演示项目 · 无真实扣费</span>
        </div>
      </footer>
    </div>
  );
}
export function Icon({ name, size = 22 }: { name: string; size?: number }) {
  const Component =
    { leaf: Leaf, sun: Sun, spark: Sparkles, heart: Heart, person: UserRound }[
      name
    ] ?? Leaf;
  return <Component size={size} strokeWidth={1.5} />;
}
export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <div className="eyebrow">
      <span />
      {children}
    </div>
  );
}
export function Button({
  children,
  busy,
  busyLabel = "正在处理…",
  onClick,
  secondary = false,
  type = "button",
  disabled = false,
}: {
  children: ReactNode;
  busy?: boolean;
  busyLabel?: string;
  onClick?: () => void;
  secondary?: boolean;
  type?: "button" | "submit";
  disabled?: boolean;
}) {
  return (
    <button
      type={type}
      className={`button ${secondary ? "secondary" : ""}`}
      disabled={busy || disabled}
      onClick={onClick}
    >
      {busy ? (
        <>
          <span className="spinner" />
          {busyLabel}
        </>
      ) : (
        children
      )}
    </button>
  );
}
export function TrustNote({
  children = "无需注册 · 答案仅用于本次测评",
}: {
  children?: ReactNode;
}) {
  return (
    <p className="trust-note">
      <ShieldCheck size={15} />
      {children}
    </p>
  );
}
export function ErrorNotice({
  error,
  retry,
}: {
  error: unknown;
  retry?: () => void;
}) {
  if (!error) return null;
  const expired = error instanceof RequestError && error.status === 401;
  return (
    <div className="error-notice" role="alert">
      <strong>{expired ? "我们需要重新开始" : "还差一点，请检查一下"}</strong>
      <p>
        {error instanceof Error ? error.message : "网络连接不稳定，请重试。"}
      </p>
      {error instanceof RequestError &&
        error.fields &&
        Object.values(error.fields)
          .flat()
          .filter((message) => /[\u4e00-\u9fff]/.test(message))
          .slice(0, 3)
          .map((message) => <p key={message}>{message}</p>)}
      {error instanceof RequestError &&
        error.status >= 500 &&
        error.requestId && <small>请求编号 {error.requestId}</small>}
      {expired ? (
        <Link href="/">
          回到首页 <ArrowRight size={14} />
        </Link>
      ) : retry ? (
        <button onClick={retry}>重新载入</button>
      ) : null}
    </div>
  );
}
export function Loading({ label = "正在加载…" }: { label?: string }) {
  return (
    <div className="loading" role="status">
      <Flower2 className="loading-flower" size={38} strokeWidth={1} />
      <p>{label}</p>
    </div>
  );
}
export function useResource<T>(path: string) {
  const [state, setState] = useState<{
    path?: string;
    data?: T;
    error?: unknown;
  }>({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    api<T>(path, { signal: controller.signal }).then(
      (data) => {
        if (!controller.signal.aborted) setState({ path, data });
      },
      (error) => {
        if (!controller.signal.aborted) setState({ path, error });
      },
    );
    return () => controller.abort();
  }, [path, attempt]);
  return {
    data: state.path === path ? state.data : undefined,
    error: state.path === path ? state.error : undefined,
    retry: () => {
      setState({});
      setAttempt((n) => n + 1);
    },
  };
}
export function BackLink({
  href,
  children = "返回",
}: {
  href: string;
  children?: ReactNode;
}) {
  return (
    <Link href={href} className="back-link">
      <ArrowLeft size={16} />
      {children}
    </Link>
  );
}
export function CheckLine({ children }: { children: ReactNode }) {
  return (
    <li>
      <span className="check-icon">
        <Check size={14} />
      </span>
      {children}
    </li>
  );
}
