import { useEffect, useState } from "react";
import { clearSsoReason, requestedSsoReason } from "./site.js";

const MESSAGES = {
  expired: {
    title: "That sign-in link from Idealyst didn't work",
    body: "It may have expired or already been used, or your email isn't verified in Idealyst yet. Open the module again from your Idealyst dashboard, or sign in here with your MFP account.",
  },
  signin: {
    title: "Sign in to connect your Idealyst account",
    body: "An MFP account already uses your email address. Sign in here with that account's password, then open the module again from your Idealyst dashboard to connect them.",
  },
  unavailable: {
    title: "Sign-in from Idealyst isn't available right now",
    body: "You can still sign in here with your MFP account, or try again from Idealyst later.",
  },
};

const FOLLOW_UP = {
  title: "You're signed in",
  body: "Now open the module again from Idealyst to finish connecting.",
};

const REASON = requestedSsoReason();

export default function SsoNotice({ ui, signedIn }) {
  const { T, Flag } = ui;
  const [reason, setReason] = useState(REASON);

  useEffect(() => { clearSsoReason(); }, []);

  // Every message asks the farmer to sign in, so it has done its job once they have.
  // Only the signin reason has a second step: opening the module again from Idealyst.
  if (!reason || (signedIn && reason !== "signin")) return null;
  const message = signedIn ? FOLLOW_UP : MESSAGES[reason];

  return (
    <div role="alert" style={{ flexShrink: 0, padding: "12px 28px 2px", background: T.bgAlt, borderBottom: `1px solid ${T.border}` }}>
      <Flag type={reason === "unavailable" ? "info" : "warn"}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
          <div style={{ flex: 1 }}>
            <strong style={{ display: "block", fontWeight: 700, marginBottom: 2 }}>{message.title}</strong>
            {message.body}
          </div>
          <button type="button" onClick={() => setReason(null)} aria-label="Dismiss" style={{ flexShrink: 0, background: "none", border: "none", color: "inherit", cursor: "pointer", fontSize: 18, lineHeight: 1, padding: 2 }}>×</button>
        </div>
      </Flag>
    </div>
  );
}
