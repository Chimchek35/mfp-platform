import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { loadStripe } from "@stripe/stripe-js";
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from "@stripe/react-stripe-js";
import { PRODUCTS, formatPrice, offersFor } from "./shared/contracts.js";
import { apiUrl } from "./site.js";

const stripeByKey = new Map();
const stripeFor = (key) => {
  if (!stripeByKey.has(key)) stripeByKey.set(key, loadStripe(key));
  return stripeByKey.get(key);
};

async function postBilling(body) {
  const response = await fetch(apiUrl("/api/billing"), {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Something went wrong");
  return data;
}

function CheckoutDialog({ ui, checkout, onClose, onComplete }) {
  const { T } = ui;
  const options = useMemo(() => ({ clientSecret: checkout.clientSecret, onComplete }), [checkout.clientSecret, onComplete]);
  return createPortal(
    <div role="presentation" onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 90, background: "rgba(14,28,57,.5)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div role="dialog" aria-modal="true" aria-label={`Checkout: ${checkout.label}`} onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 560, maxHeight: "92vh", overflowY: "auto", background: "#fff", borderRadius: 12, boxShadow: "0 20px 60px rgba(14,28,57,.3)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 18px", borderBottom: `1px solid ${T.border}` }}>
          <span style={{ fontWeight: 700, color: T.navy, fontSize: 15 }}>{checkout.label}</span>
          <button type="button" onClick={onClose} aria-label="Close checkout" style={{ border: "none", background: "transparent", fontSize: 22, lineHeight: 1, cursor: "pointer", color: T.fgM, padding: 4 }}>×</button>
        </div>
        <div style={{ padding: 8 }}>
          <EmbeddedCheckoutProvider stripe={stripeFor(checkout.publishableKey)} options={options}>
            <EmbeddedCheckout />
          </EmbeddedCheckoutProvider>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// Shown in place of a module the account has not bought yet.
export default function UnlockPanel({ ui, product, signedIn, entitlements, onUnlocked, children }) {
  const { T, btnStyle, Flag } = ui;
  const [checkout, setCheckout] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const info = PRODUCTS[product];
  const offers = offersFor(product, entitlements);
  const missing = info.requires.filter((required) => !entitlements.includes(required));

  const start = async (offer) => {
    setError("");
    setBusy(offer.id);
    try {
      const data = await postBilling({ action: "checkout", offer: offer.id });
      if (!data.publishableKey) throw new Error("Payments are not configured yet");
      setCheckout({ ...data, label: `${offer.label} · ${formatPrice(offer)}` });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  };

  const sessionId = checkout?.sessionId;
  const complete = useMemo(() => async () => {
    setConfirming(true);
    try {
      const data = await postBilling({ action: "confirm", sessionId });
      setCheckout(null);
      onUnlocked(data.entitlements || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setConfirming(false);
    }
  }, [sessionId, onUnlocked]);

  return (
    <section aria-labelledby="mfp-unlock-title" style={{ maxWidth: 760, margin: "0 auto", padding: "40px 24px", display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: T.blue }}>Locked module</span>
        <h2 id="mfp-unlock-title" style={{ margin: 0, fontSize: 28, lineHeight: 1.2, color: T.navy, textWrap: "balance" }}>Unlock {info.label}</h2>
        <p style={{ margin: 0, color: T.fgM, fontSize: 15, lineHeight: 1.6, textWrap: "pretty" }}>
          Strategic Vision and your farm profile stay free. Buying a module unlocks it on your account, on every device, and lets it read what you have already entered.
        </p>
      </div>

      {children}

      {!signedIn ? (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 12, padding: 20, borderRadius: 12, border: `1px solid ${T.border}`, background: "#fff" }}>
          <p style={{ margin: 0, color: T.fgM, lineHeight: 1.6 }}>Sign in or create an account first, so the purchase is tied to you.</p>
          <button type="button" onClick={() => window.dispatchEvent(new Event("mfp:open-sign-in"))} style={btnStyle("primary")}>Sign in to unlock</button>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
          {offers.map((offer) => {
            const blocked = offer.grants.length === 1 && missing.length > 0;
            return (
              <div key={offer.id} style={{ display: "flex", flexDirection: "column", gap: 10, padding: 20, borderRadius: 12, background: "#fff", border: `1px solid ${offer.grants.length > 1 ? T.blue : T.border}` }}>
                <span style={{ fontWeight: 700, color: T.navy, fontSize: 16 }}>{offer.label}</span>
                <span style={{ fontSize: 26, fontWeight: 800, color: T.navy }}>{formatPrice(offer)}</span>
                <p style={{ margin: 0, color: T.fgM, fontSize: 14, lineHeight: 1.5, flex: 1 }}>{offer.description}</p>
                {blocked && <span style={{ fontSize: 13, color: T.amberT, lineHeight: 1.5 }}>Requires {missing.map((p) => PRODUCTS[p].label).join(", ")}.</span>}
                <button type="button" disabled={blocked || !!busy} onClick={() => start(offer)} style={{ ...btnStyle("primary"), opacity: blocked || busy ? 0.55 : 1, cursor: blocked || busy ? "not-allowed" : "pointer" }}>
                  {busy === offer.id ? "Opening checkout…" : offer.mode === "subscription" ? "Subscribe" : "Unlock"}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {confirming && <Flag type="info">Confirming your payment…</Flag>}
      {error && <div role="alert"><Flag type="warn">{error}</Flag></div>}
      {checkout && <CheckoutDialog ui={ui} checkout={checkout} onClose={() => setCheckout(null)} onComplete={complete} />}
    </section>
  );
}
