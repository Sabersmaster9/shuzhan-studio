import Link from "next/link";
export default function NotFound() {
  return (
    <div className="empty-state narrow">
      <h1>这片空间还没展开。</h1>
      <p>页面不存在，请回到首页继续。</p>
      <Link className="button" href="/">
        回到舒展 Studio
      </Link>
    </div>
  );
}
