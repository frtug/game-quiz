import Link from "next/link";
import { FOGCAST_TOOLS, FOG_SITE, QUIZCAST_TOOL } from "@/lib/family";

/** All tools run by the same owner, styled like the Fogcast home page so visitors recognise them. */
export function FamilyTools() {
  return (
    <section className="family-tools" aria-labelledby="family-title">
      <p className="eyebrow">Free tools from the same team</p>
      <h2 id="family-title">Fogcast and QuizCast</h2>
      <p className="family-lede">
        Fogcast runs Dead by Daylight stream tools at{" "}
        <a href={FOG_SITE} target="_blank" rel="noreferrer">dbd.cabon.in</a>. QuizCast is the live quiz for every game. One account works across both.
      </p>

      <div className="family-group">
        <h3>Fogcast · Dead by Daylight stream tools</h3>
        <ul className="family-grid">
          {FOGCAST_TOOLS.map((tool) => (
            <li key={tool.id}>
              <a className="family-card" href={tool.href} target="_blank" rel="noreferrer">
                <span className="family-name">{tool.name}</span>
                <span className="family-summary">{tool.summary}</span>
                <span className="family-go">Open on Fogcast →</span>
              </a>
            </li>
          ))}
        </ul>
      </div>

      <div className="family-group">
        <h3>QuizCast · live quiz overlay</h3>
        <ul className="family-grid">
          <li>
            <Link className="family-card is-current" href={QUIZCAST_TOOL.href}>
              <span className="family-name">{QUIZCAST_TOOL.name}</span>
              <span className="family-summary">{QUIZCAST_TOOL.summary}</span>
              <span className="family-go">You are here</span>
            </Link>
          </li>
        </ul>
      </div>

      <p className="family-foot">FOGCAST / QUIZCAST · Unofficial fan project · Not affiliated with Behaviour Interactive</p>
    </section>
  );
}
