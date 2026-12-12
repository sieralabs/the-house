import Link from "next/link";

export default function NotFound() {
  return <main className="methodology-page not-found-page">
    <p className="eyebrow">The House · 404</p>
    <h1>Evidence not found.</h1>
    <p className="methodology-lede">This route is outside the current snapshot. Nothing was inferred or substituted.</p>
    <div className="hero-actions not-found-actions"><Link className="primary-action" href="/">Open dashboard <span>→</span></Link><Link className="text-action" href="/methodology">Read methodology <span>→</span></Link></div>
    <footer className="footer"><span>The House · Solana wallet intelligence</span><a href="https://github.com/sieralabs/the-house" target="_blank" rel="noreferrer">GitHub repository</a></footer>
  </main>;
}
