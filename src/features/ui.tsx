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
import { api, RequestError } from "./api";

export function Shell({
  children,
  compact = false,
}: {
  children: ReactNode;
  compact?: boolean;
}) {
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
          <span className="header-note">为更自在的每一天</span>
          <Link href="/about" className="quiet-link">
            关于测评 <ArrowRight size={14} />
          </Link>
        </nav>
      </header>
      <main>{children}</main>
      <footer className="site-footer">
        <span>舒展 STUDIO · 慢慢来，也是在向前。</span>
        <div>
          <Link href="/about">模型与隐私说明</Link>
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

export function StudioIllustration() {
  return (
    <svg
      className="studio-illustration"
      viewBox="0 0 560 600"
      fill="none"
      role="img"
      aria-label="阳光下，一位练习者在瑜伽垫上舒展身体的原创插画"
    >
      <defs>
        <linearGradient
          id="wall"
          x1="90"
          y1="50"
          x2="470"
          y2="600"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#E7E6D6" />
          <stop offset="1" stopColor="#D4D8BB" />
        </linearGradient>
        <linearGradient id="light" x1="400" x2="150" y1="100" y2="500">
          <stop stopColor="#FFFBEA" stopOpacity=".7" />
          <stop offset="1" stopColor="#FFFBEA" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M65 560V237a215 215 0 0 1 430 0v323Z" fill="url(#wall)" />
      <path
        d="M85 310 310 50h90L85 450Zm0 190L430 85l35 65L130 560Z"
        fill="url(#light)"
      />
      <path d="M75 483h420" stroke="#B1B69A" />
      <path
        d="M124 560V280a156 156 0 0 1 312 0v280"
        stroke="#F6F4E8"
        strokeWidth="2"
      />
      <ellipse cx="280" cy="535" rx="210" ry="25" fill="#B1B799" opacity=".2" />
      <path d="m119 506 256-27 125 34-249 33Z" fill="#EAE5D4" />
      <path d="m119 506 132 35 249-28" stroke="#CAC3AC" strokeWidth="2" />
      <path d="M352 260c-12 10-15 23-15 39l-4 13 23 9 10-28Z" fill="#C68D70" />
      <path
        d="M311 355c3 29-5 51-27 75l-63 55-45 14c-12 4-8 15 5 15l54-8 77-50c30-21 51-54 43-84Z"
        fill="#485D46"
      />
      <path
        d="M342 365c15 16 25 35 32 64l13 57 41 12c10 3 8 13-3 13h-49c-8 0-13-4-15-13l-22-60-35-42Z"
        fill="#566D50"
      />
      <path
        d="M333 306c-21 4-35 25-38 57 11 17 30 26 58 25 15-19 20-50 6-72Z"
        fill="#F4F0DF"
      />
      <path
        d="M308 321c-19-4-38-18-54-40l-39-51c-7-10-16-4-11 6l29 62c14 28 36 48 66 53Z"
        fill="#D5A082"
      />
      <path
        d="M353 322c17-7 28-22 27-43l-8-63c-2-12 9-13 12-3l18 65c7 28-4 54-37 70Z"
        fill="#D5A082"
      />
      <ellipse
        cx="363"
        cy="265"
        rx="26"
        ry="33"
        transform="rotate(20 363 265)"
        fill="#D5A082"
      />
      <path
        d="M342 262c-18-20-6-49 19-47 26 2 39 24 27 45-2-13-13-11-24-17-9 16-14 17-22 19Z"
        fill="#3A3C30"
      />
      <circle cx="342" cy="219" r="16" fill="#3A3C30" />
      <path
        d="M361 281c7 4 13 1 15-3"
        stroke="#A46F55"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M456 493v-98m0 42c-29 0-38-20-37-38 26 0 38 18 37 38Zm0-16c29-1 36-22 34-39-23 2-35 19-34 39Z"
        fill="#7E8B66"
      />
      <path d="m432 485 9 46h33l9-46Z" fill="#BAA98E" />
      <circle cx="152" cy="192" r="35" stroke="#F9F8EA" />
      <path
        d="M152 173v38m-19-19h38m-32-13 26 26m0-26-26 26"
        stroke="#F9F8EA"
        strokeLinecap="round"
      />
    </svg>
  );
}
