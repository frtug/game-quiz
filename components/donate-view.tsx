"use client";

import { useState } from "react";
import { DONATE, upiLink } from "@/lib/donate";

// Support options: UPI (India), PayPal (international) and Buy Me a Coffee.
export function DonateView() {
  const [copied, setCopied] = useState(false);

  async function copyUpi() {
    try {
      await navigator.clipboard.writeText(DONATE.upi.id);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable: the ID is still shown */
    }
  }

  return (
    <div className="donate-grid">
      <section className="panel donate-option">
        <header>
          <span className="donate-flag" aria-hidden="true">🇮🇳</span>
          <div>
            <h3>India · UPI</h3>
            <p className="muted small">GPay, PhonePe, Paytm or any UPI app</p>
          </div>
        </header>
        <img className="donate-qr" src={DONATE.upi.qr} alt="UPI QR code to support QuizCast" width={400} height={400} loading="lazy" />
        <button type="button" className="donate-id" onClick={copyUpi}>
          <span>{DONATE.upi.id}</span>
          <span className="donate-copy">{copied ? "Copied" : "Copy UPI ID"}</span>
        </button>
        <a className="btn btn-ghost btn-block donate-mobile" href={upiLink()}>
          Open UPI app
        </a>
      </section>

      <section className="panel donate-option">
        <header>
          <span className="donate-flag" aria-hidden="true">🌍</span>
          <div>
            <h3>International · PayPal</h3>
            <p className="muted small">Card or PayPal, any currency</p>
          </div>
        </header>
        <img className="donate-qr" src={DONATE.paypal.qr} alt="PayPal QR code to support QuizCast" width={450} height={450} loading="lazy" />
        <a className="btn btn-primary btn-block" href={DONATE.paypal.url} target="_blank" rel="noreferrer">
          Donate with PayPal ↗
        </a>
      </section>

      <section className="panel donate-option">
        <header>
          <span className="donate-flag" aria-hidden="true">☕</span>
          <div>
            <h3>Buy me a coffee</h3>
            <p className="muted small">One-off or monthly, by card</p>
          </div>
        </header>
        <p className="muted small">Pick a one-off tip or a monthly supporter plan on the page.</p>
        <a className="btn btn-ghost btn-block" href={DONATE.buyMeACoffee} target="_blank" rel="noreferrer">
          Buy me a coffee ↗
        </a>
      </section>
    </div>
  );
}
