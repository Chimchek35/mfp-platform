import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { signIn, signOut, signUp } from "./auth-client.js";

const initialsOf = (user) => {
  const source = (user?.name || user?.email || "").trim();
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] || "") + (parts[1]?.[0] || "")).toUpperCase() || "?";
};

function AuthDialog({ ui, onClose }) {
  const { T, btnStyle, inputStyle, labelStyle, Flag } = ui;
  const [mode, setMode] = useState("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const creating = mode === "signup";

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    const result = creating
      ? await signUp.email({ name: name.trim() || email.split("@")[0], email: email.trim(), password })
      : await signIn.email({ email: email.trim(), password });
    setBusy(false);
    if (result?.error) {
      setError(creating ? "We couldn't create that account. Check the details and try again." : "That email and password didn't match an account.");
      return;
    }
    onClose();
  };

  return createPortal(
    <div role="presentation" onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 80, background: "rgba(14,28,57,.42)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div role="dialog" aria-modal="true" aria-labelledby="mfp-auth-title" onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 400, background: "#fff", borderRadius: 12, boxShadow: "0 20px 60px rgba(14,28,57,.25)", padding: 24, fontFamily: "'Open Sans', system-ui, sans-serif" }}>
        <div style={{ fontSize: 10.5, letterSpacing: "0.13em", textTransform: "uppercase", color: T.fgS, marginBottom: 6 }}>Maximum Farm Potential</div>
        <h2 id="mfp-auth-title" style={{ margin: "0 0 6px", fontSize: 21, color: T.navy }}>{creating ? "Create your account" : "Sign in"}</h2>
        <p style={{ margin: "0 0 18px", fontSize: 13.5, color: T.fgM, lineHeight: 1.55 }}>
          {creating ? "Your farm record saves to your account so it follows you to any computer. Strategic Vision is included free." : "Pick up your farm record where you left off."}
        </p>
        <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {creating && (
            <div>
              <label htmlFor="mfp-auth-name" style={labelStyle}>Your name</label>
              <input id="mfp-auth-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} style={inputStyle()} />
            </div>
          )}
          <div>
            <label htmlFor="mfp-auth-email" style={labelStyle}>Email</label>
            <input id="mfp-auth-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} style={inputStyle()} />
          </div>
          <div>
            <label htmlFor="mfp-auth-password" style={labelStyle}>Password</label>
            <input id="mfp-auth-password" type="password" required minLength={8} autoComplete={creating ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} style={inputStyle()} />
          </div>
          {error && <Flag type="danger">{error}</Flag>}
          <button type="submit" disabled={busy} style={{ ...btnStyle("primary"), width: "100%", opacity: busy ? 0.6 : 1 }}>
            {busy ? "One moment..." : creating ? "Create account" : "Sign in"}
          </button>
        </form>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 14, fontSize: 13, color: T.fgM }}>
          <span>{creating ? "Already have an account?" : "New to MFP?"}</span>
          <button type="button" onClick={() => { setMode(creating ? "signin" : "signup"); setError(""); }} style={{ ...btnStyle("ghost"), padding: "6px 10px" }}>
            {creating ? "Sign in" : "Create an account"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default function AccountMenu({ ui, session, pending, syncState }) {
  const { T, btnStyle } = ui;
  const [dialogOpen, setDialogOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const user = session?.user;

  useEffect(() => {
    const open = () => setDialogOpen(true);
    window.addEventListener("mfp:open-sign-in", open);
    return () => window.removeEventListener("mfp:open-sign-in", open);
  }, []);

  if (pending) return <div aria-hidden="true" style={{ width: 38, height: 38, borderRadius: "50%", background: T.silver }} />;

  if (!user) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13, color: T.fgM, whiteSpace: "nowrap" }}>
          <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: "50%", background: T.green }} />
          Saved on this browser only
        </span>
        <button type="button" onClick={() => setDialogOpen(true)} style={{ ...btnStyle("primary"), padding: "8px 14px", fontSize: 13, whiteSpace: "nowrap" }}>Sign in</button>
        {dialogOpen && <AuthDialog ui={ui} onClose={() => setDialogOpen(false)} />}
      </div>
    );
  }

  const status = syncState === "error" ? "Couldn't reach your account · retrying" : syncState === "saving" ? "Saving to your account..." : "Saved to your account · shared across modules";

  return (
    <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 12 }}>
      <span role="status" style={{ fontSize: 11, color: syncState === "error" ? T.amberT : T.fgS, maxWidth: 170, textAlign: "right", lineHeight: 1.4 }}>{status}</span>
      <button type="button" aria-haspopup="menu" aria-expanded={menuOpen} aria-label={`Account menu for ${user.email}`} onClick={() => setMenuOpen((open) => !open)}
        style={{ width: 38, height: 38, minHeight: 38, padding: 0, borderRadius: "50%", border: "none", background: T.blue, color: "#fff", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>
        {initialsOf(user)}
      </button>
      {menuOpen && (
        <>
          <div onClick={() => setMenuOpen(false)} style={{ position: "fixed", inset: 0, zIndex: 40 }} />
          <div role="menu" style={{ position: "absolute", right: 0, top: "calc(100% + 8px)", width: 260, background: "#fff", border: `1px solid ${T.border}`, borderRadius: 9, boxShadow: "0 6px 24px rgba(14,28,57,.12)", padding: 14, zIndex: 41 }}>
            <div style={{ fontWeight: 700, color: T.navy, fontSize: 14 }}>{user.name || "Your account"}</div>
            <div style={{ fontSize: 12.5, color: T.fgM, marginBottom: 12, overflowWrap: "anywhere" }}>{user.email}</div>
            <button type="button" role="menuitem" onClick={async () => { setMenuOpen(false); await signOut(); }} style={{ ...btnStyle("outline"), width: "100%" }}>Sign out</button>
          </div>
        </>
      )}
    </div>
  );
}
