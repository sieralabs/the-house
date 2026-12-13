import Link from "next/link";
import { SiteNavbar, SiteFooter } from "@/components/SiteChrome";

export default function NotFound() {
  return (
    <>
      <SiteNavbar sourceText="Snapshot" />
      <main className="methodology-page not-found-page">
        <p className="eyebrow">The House · 404</p>
        <h1>Evidence not found.</h1>
        <p className="methodology-lede">
          This route is outside the current snapshot. Nothing was inferred or
          substituted.
        </p>
        <div className="wallet-actions" style={{ marginTop: 24 }}>
          <Link className="ember-btn" href="/">
            Open dashboard →
          </Link>
          <Link className="ghost-btn" href="/methodology">
            Read methodology →
          </Link>
        </div>
        <SiteFooter sourceText="Snapshot" analysisWindow="bounded window" />
      </main>
    </>
  );
}
