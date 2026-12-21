"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="empty-state narrow" role="alert">
      <h1>稍作停顿，再试一次。</h1>
      <p>页面暂时未能打开，已保存的答案仍留在服务端。</p>
      <button className="button" onClick={reset}>
        重新打开
      </button>
    </div>
  );
}
