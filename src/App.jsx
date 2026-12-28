import { Children, Fragment, isValidElement, useState, useMemo, useRef, useEffect, useCallback } from "react";
import { loadSavedWork, loadFarm, syncSavedWork, syncFarmContracts, resetFarmSyncCache } from "./backend.js";
import { useSession } from "./auth-client.js";
import AccountMenu from "./AccountMenu.jsx";
import { profileContract, visionContract, financialContract, teamContract, adoptionContract, hasAccess, owns, FREE_ACCESS, PRODUCTS } from "./shared/contracts.js";
import EagleEye from "./EagleEye.jsx";
import { HOME_MODULE, apiUrl, externalUrlFor, requestedModule } from "./site.js";
import UnlockPanel from "./UnlockPanel.jsx";
import SsoNotice from "./SsoNotice.jsx";
import { statementInputs, statementReadiness, templateStatements, checkStatement, modelPayload, wordCount, MAX_STATEMENT_WORDS } from "./vision-statement.js";
import { RiskReadyModule, RiskReadyRail, resolvePlan, planProgress, STEPS as RISK_STEPS } from "./risk-ready";
import { TeamStructureModule, TeamStructureRail } from "./team-structure/index.jsx";
import { TS_DEFAULT, TS_STAGES, resolveTeam, trackScores } from "./team-structure/lib/model.js";
import { AdoptionEfficiencyModule, AdoptionEfficiencyRail } from "./adoption-efficiency/index.jsx";
import { adoptionState } from "./adoption-efficiency/lib/state.js";
import { AE_DEFAULT, AE_STAGES } from "./adoption-efficiency/lib/model.js";
import { RecordsCheck } from "./financial-records/components/RecordsCheck.jsx";
import { RecordsView, RecordsRailRow, RecordsFlag, RecordsPrompt, ReliabilityChip, RecordsHelpLink } from "./financial-records/components/RecordsView.jsx";
import { RECORD_ITEMS, configureRecords, recordsGateActive, recordsPromptActive, recordsViewOpen, openRecords, closeRecords, recordsNextStep, recordItems } from "./financial-records/lib/model.js";
import { MFP_BLOCKS, MFP_UNCOVERED_BLOCKS, isMFPProfile, validateProfile, importProfile, applyOverrides as applyProfileOverrides, computeBlockScores, exportProfile, noProfileSummary, coverageOf, to100, clamp5 } from "./mfp-profile.js";
import { peerClassOf, peerKindOf, peerBand, peerBenchText, surveyShareText, surveyBlockMean, SURVEY } from "./peer-class.js";

// ─────────────────────────────────────────────────────────────────────────────
// FONTS  (system stack, matching the MFP action plan design language)
// Idealyst brand system used in the design export. In production, swap this
// @import for the bundled TTFs shipped in /fonts in the .dc.html package.)
// ─────────────────────────────────────────────────────────────────────────────
const FontStyles = () => (
  <style>{`
    *{box-sizing:border-box;}
  .mfp-root{font-family:"Open Sans",system-ui,sans-serif;color:#17233d;font-size:16px;line-height:1.65;-webkit-font-smoothing:antialiased;}
  .mfp-root h1,.mfp-root h2,.mfp-root h3,.mfp-root h4{margin:0;font-family:"Open Sans",system-ui,sans-serif;font-weight:700;line-height:1.18;letter-spacing:-.015em;}
    .mfp-root h1{font-size:clamp(24px,2.2vw,30px);}
    .mfp-root h2{font-size:clamp(20px,1.8vw,25px);}
    .mfp-root h3{font-size:18px;}
    .mfp-root a{color:#0C4477;text-decoration:none;}
    .mfp-root input,.mfp-root select,.mfp-root textarea,.mfp-root button{font-family:inherit;}
    .mfp-root input,.mfp-root select,.mfp-root textarea{font-size:16px;min-height:44px;}
    .mfp-root input:focus,.mfp-root select:focus,.mfp-root textarea:focus{border-color:#0C4477!important;box-shadow:0 0 0 3px rgba(12,68,119,0.14);outline:none;}
    .mfp-root button{min-height:42px;}
    .mfp-root input[type=range]{accent-color:#0C4477;}
    .mfp-root ::-webkit-scrollbar{width:10px;height:10px;}
    .mfp-root ::-webkit-scrollbar-thumb{background:#d3d8e0;border-radius:5px;}
    .mfp-root ::-webkit-scrollbar-track{background:transparent;}
    @media (max-width:760px){.mfp-root{font-size:16px}.mfp-root button{min-height:46px}.mfp-body-shell{padding:20px 16px!important}.mfp-stage-rail{overflow-x:auto!important;padding-bottom:8px}.mfp-stage-rail>div{min-width:145px}}
    @keyframes mfpFade{from{opacity:0;transform:translateY(6px);}to{opacity:1;transform:none;}}
    .mfp-body-anim{animation:mfpFade .32s cubic-bezier(0.16,1,0.3,1);}
  .mfp-stage-card{max-width:none;margin:0;width:100%;}
  .mfp-stage-card>*{scroll-margin-top:20px;}
  .mfp-root.mfp-turbotax-flow{background:#f4f6fa!important;color:#17233d;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-header{min-height:84px!important;padding:0 28px!important;border-bottom:1px solid #e6eaf1!important;box-shadow:none;background:#fff!important;gap:24px!important;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-header>div:nth-child(2){display:none;}
 .mfp-root.mfp-turbotax-flow .mfp-flow-header>div:nth-child(1){min-width:280px;flex-shrink:0;}
 .mfp-root.mfp-turbotax-flow .mfp-flow-header>div:nth-child(1)>div:first-child{background:#17375e!important;width:44px!important;height:44px!important;border-radius:50%!important;font-size:15px!important;}
 .mfp-root.mfp-turbotax-flow .mfp-flow-header>div:nth-child(1) span:first-child{color:#17375e!important;font-size:17px!important;}
 .mfp-root.mfp-turbotax-flow .mfp-flow-header>div:nth-child(1) span:last-child{color:#5a6a85!important;}
 .mfp-root.mfp-turbotax-flow .mfp-flow-header>div:nth-child(3){gap:6px!important;flex:1;justify-content:safe center;scrollbar-width:thin;}
 .mfp-root.mfp-turbotax-flow .mfp-flow-header>div:nth-child(3)>div{flex-shrink:0;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-header>div:nth-child(3)>div{padding:10px 14px!important;border-radius:12px!important;border:1px solid transparent!important;background:transparent!important;gap:0!important;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-header>div:nth-child(3)>div[style*="background: rgb(238, 242, 247)"]{background:#eef2f9!important;border:1px solid #17375e!important;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-header>div:nth-child(3)>div>svg,.mfp-root.mfp-turbotax-flow .mfp-flow-header>div:nth-child(3)>div>img{display:none!important;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-header>div:nth-child(3)>div>div>div:first-child{color:#17375e!important;font-size:14.5px!important;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-header>div:nth-child(3)>div div[style*="width: 62px"]{width:96px!important;background:#d9dfe9!important;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-header>div:nth-child(3)>div div[style*="width: 62px"]>div{background:#17375e!important;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-header button{border-radius:10px!important;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-header button[style*="background: rgb(53, 135, 51)"],.mfp-root.mfp-turbotax-flow .mfp-flow-header button[style*="background: rgb(12, 68, 119)"]{background:#17375e!important;border-color:#17375e!important;color:#fff!important;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-header{flex-wrap:wrap;row-gap:6px;padding-top:10px!important;padding-bottom:10px!important;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-header>div:nth-child(3){flex:1 1 440px;min-width:0;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-header>div:nth-child(4){margin-left:auto;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-rail{width:320px!important;margin:24px 0 24px 28px;align-self:flex-start;max-height:calc(100% - 48px);border-radius:18px;background:#fff!important;border:1px solid #e6eaf1!important;color:#5a6a85!important;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-rail div,.mfp-root.mfp-turbotax-flow .mfp-flow-rail span{color:#5a6a85!important;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-rail>div:first-child{padding:26px 24px 8px!important;background:transparent!important;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-rail>div:first-child>div:first-child{color:#17375e!important;font-size:12px!important;letter-spacing:.22em!important;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-rail>div[style*="height: 1px"]{display:none;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-rail nav{padding:10px 12px;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-rail nav>div{border-left:0!important;border-radius:12px;padding:12px 12px!important;margin:2px 0;background:transparent!important;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-rail nav>div[style*="rgba(123, 191, 50"]{background:#eaf0f8!important;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-rail nav>div>div:first-child{width:30px!important;height:30px!important;font-size:12.5px!important;background:#eef1f6!important;color:#5a6a85!important;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-rail nav>div[style*="rgba(123, 191, 50"]>div:first-child{background:#17375e!important;color:#fff!important;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-rail nav>div>div:first-child[style*="rgb(53, 135, 51)"]{background:#17375e!important;color:#fff!important;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-rail nav>div>div:nth-child(2)>div:first-child,.mfp-root.mfp-turbotax-flow .mfp-flow-rail nav>div>div:only-child{color:#17375e!important;font-size:14.5px!important;font-weight:700!important;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-rail nav>div>div:nth-child(2)>div:nth-child(2){color:#5a6a85!important;font-size:12.5px!important;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-rail>div[style*="rgba(123, 191, 50, 0.1)"]{background:#f4f6fa!important;border-color:#e6eaf1!important;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-rail>div:last-child{border-top:1px solid #eef1f6;margin:6px 24px 0;padding:16px 0 22px!important;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-rail>div:last-child>div:first-child{font-size:12.5px!important;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-rail>div:last-child>div:last-child{background:#d9dfe9!important;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-rail>div:last-child>div:last-child>div{background:#17375e!important;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-rail button{color:#17375e!important;background:#fff!important;border:1px solid #cfd8e6!important;border-radius:10px!important;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-main{background:transparent;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-main>div:first-child{height:78px!important;padding:0 42px!important;background:#fff!important;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-main>div:nth-child(2){height:6px!important;background:#eef0f4!important;}
  .mfp-root.mfp-turbotax-flow .mfp-flow-main>div:nth-child(2)>div{background:linear-gradient(90deg,#0C4477,#358733)!important;}
  .mfp-root.mfp-turbotax-flow .mfp-stage-card{background:transparent;border:0;border-radius:0;padding:0;box-shadow:none;}
  .mfp-root.mfp-turbotax-flow .mfp-stage-card h1{font-size:clamp(30px,3.2vw,44px)!important;line-height:1.05!important;letter-spacing:-.04em!important;color:#0E1C39;max-width:860px;margin-bottom:8px!important;}.mfp-root.mfp-turbotax-flow .mfp-stage-card h1 + p{margin-bottom:12px!important;}
  .mfp-root.mfp-turbotax-flow .mfp-stage-card h2{font-size:clamp(22px,2.5vw,32px)!important;}
  .mfp-root.mfp-turbotax-flow .mfp-stage-card button{border-radius:999px;}
  .mfp-root.mfp-turbotax-flow .mfp-stage-card button[style*="background"]{box-shadow:0 4px 12px rgba(12,68,119,.14);}
  .mfp-root.mfp-turbotax-flow .mfp-stage-card input,.mfp-root.mfp-turbotax-flow .mfp-stage-card select,.mfp-root.mfp-turbotax-flow .mfp-stage-card textarea{border-radius:12px!important;background:#fff;}
  .mfp-root.mfp-turbotax-flow .mfp-stage-card>div[style*="border"]{border-radius:18px!important;box-shadow:0 8px 24px rgba(14,28,57,.06);}
  .mfp-root.mfp-turbotax-flow .mfp-stage-card>div[style*="background: rgb(241"]{background:#f7f8fa!important;border-color:#eef0f4!important;box-shadow:none;}
  @media(max-width:760px){.mfp-root.mfp-turbotax-flow .mfp-flow-header{padding:0 16px!important}.mfp-root.mfp-turbotax-flow .mfp-flow-header>div:nth-child(3){display:none}.mfp-root.mfp-turbotax-flow .mfp-flow-rail{display:none}.mfp-root.mfp-turbotax-flow .mfp-flow-main>div:first-child{padding:0 18px!important}.mfp-root.mfp-turbotax-flow .mfp-stage-card{padding:25px 20px;border-radius:10px}}

  `}</style>
);

// ─────────────────────────────────────────────────────────────────────────────
// DESIGN TOKENS — extracted verbatim from the Idealyst brand palette
// ─────────────────────────────────────────────────────────────────────────────
const T = {
  navy:"#0E1C39", blue:"#0C4477", blueH:"#0A3760", green:"#358733", dgreen:"#2C5C11",
  moss:"#97BC62", water:"#0C4477", skies:"#eef2f7", amber:"#C98A2C", amberT:"#8A5C10", tan:"#C98A2C",
  red:"#B3261E", redD:"#8A1E18", silver:"#e2e5ea",
  bg:"#fff", bgAlt:"#f1f3f6", fg:"#181c24", fgM:"#4b5261", fgS:"#858c9a",
  border:"#e2e5ea", div:"#eef0f4", greenL:"#f2f6ec", amberL:"#fdf5e8",
  redL:"#fbeae8", waterL:"#eef2f7", blueL:"#eef2f7",
};

// ─────────────────────────────────────────────────────────────────────────────
// ICONS — small line-icon set matching the design export
// ─────────────────────────────────────────────────────────────────────────────
const Apex = ({ color = T.green, size = 8 }) => (
  <span style={{ display:"inline-block", width:0, height:0, borderLeft:`${size*0.6}px solid transparent`, borderRight:`${size*0.6}px solid transparent`, borderBottom:`${size}px solid ${color}` }} />
);

const Fic = ({ type, size = 15 }) => {
  const c = { ok:T.dgreen, warn:T.amberT, danger:T.red, info:"#0A6E8C", link:"#0A6E8C" }[type];
  const common = { fill:"none", stroke:c, strokeWidth:2, strokeLinecap:"round", strokeLinejoin:"round" };
  const body = {
    ok: <path d="M20 6L9 17l-5-5" />,
    warn: <><path d="M12 9v4" /><path d="M12 17h.01" /><path d="M10.3 3.9L2 18a2 2 0 001.7 3h16.6a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" /></>,
    danger: <><path d="M12 9v4" /><path d="M12 17h.01" /><path d="M10.3 3.9L2 18a2 2 0 001.7 3h16.6a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" /></>,
    info: <><circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" /></>,
    link: <><path d="M10 13a5 5 0 007 0l3-3a5 5 0 00-7-7l-1 1" /><path d="M14 11a5 5 0 00-7 0l-3 3a5 5 0 007 7l1-1" /></>,
  }[type];
  return <svg width={size} height={size} viewBox="0 0 24 24" {...common} style={{ flexShrink:0, marginTop:1 }}>{body}</svg>;
};

const EntIcon = ({ type, color, size = 22 }) => {
  const p = { fill:"none", stroke:color, strokeWidth:1.8, strokeLinecap:"round", strokeLinejoin:"round" };
  const body = {
    grain: <><path d="M12 20V9" /><path d="M12 9c0-2 1.5-3.5 3.5-3.5C15.5 7.5 14 9 12 9z" /><path d="M12 9c0-2-1.5-3.5-3.5-3.5C8.5 7.5 10 9 12 9z" /><path d="M12 13c0-1.6 1.3-3 3-3 0 1.6-1.3 3-3 3z" /><path d="M12 13c0-1.6-1.3-3-3-3 0 1.6 1.3 3 3 3z" /></>,
    dairy: <><path d="M9 3h6" /><path d="M9 3l-.5 3.5a4 4 0 00-.5 2V19a2 2 0 002 2h4a2 2 0 002-2V8.5a4 4 0 00-.5-2L15 3" /><path d="M7.7 11h8.6" /></>,
    beef: <><path d="M4 7c0-2 2-3 4-2l1 1h6l1-1c2-1 4 0 4 2 0 1.5-1 2.5-2 3v2a5 5 0 01-10 0V10C6 9.5 4 8.5 4 7z" /><circle cx="10" cy="12" r=".6" fill={color} /><circle cx="14" cy="12" r=".6" fill={color} /></>,
  }[type];
  return <svg width={size} height={size} viewBox="0 0 24 24" {...p}>{body}</svg>;
};

const IconChart = ({ color = "#0A4576", size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 3v18h18" /><rect x="7" y="11" width="3" height="6" /><rect x="12" y="7" width="3" height="10" /><rect x="17" y="13" width="3" height="4" />
  </svg>
);
const IconSprout = ({ color = "#0A4576", size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 22c0-6 0-9 6-13" /><path d="M12 14C7 12 5 8 5 3c5 0 9 2 10 6" /><path d="M12 22c0-5-1-8-5-11" />
  </svg>
);
const IconShield = ({ color = "#0A4576", size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6l8-4z" /><path d="M9 12l2 2 4-4" />
  </svg>
);
const IconProfile = ({ color = "#0A4576", size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="M5 17c.7-2 2.3-3 4-3s3.3 1 4 3" /><path d="M14 8h5" /><path d="M14 12h5" />
  </svg>
);
const IconCheckSm = ({ color = "#fff", size = 11 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg>
);

// ─────────────────────────────────────────────────────────────────────────────
// STYLE HELPERS
// ─────────────────────────────────────────────────────────────────────────────
const cardStyle = (extra={}) => ({ background:"#fff", border:`1px solid ${T.border}`, borderRadius:16, padding:"24px 28px", marginBottom:20, boxShadow:"0 8px 24px rgba(14,28,57,.06)", ...extra });
const h1Style = { fontSize:26, fontWeight:650, color:T.navy, margin:"0 0 6px", letterSpacing:"-0.01em", lineHeight:1.28 };
const eyebrowStyle = { fontSize:12, fontWeight:650, letterSpacing:"0.12em", textTransform:"uppercase", color:T.fgS, marginBottom:8 };
const subStyle = { fontSize:16, color:T.fgM, margin:"8px 0 24px", maxWidth:700, lineHeight:1.65 };
const cardLblStyle = (extra={}) => ({ fontSize:13, fontWeight:650, letterSpacing:"0.08em", textTransform:"uppercase", color:T.fgS, marginBottom:14, display:"flex", alignItems:"center", gap:8, ...extra });
const inputStyle = (extra={}) => ({ width:"100%", padding:"11px 13px", border:`1px solid ${T.border}`, borderRadius:6, fontSize:16, minHeight:44, background:"#fff", color:T.fg, boxSizing:"border-box", ...extra });
const labelStyle = { fontSize:14, fontWeight:650, color:T.fgM, marginBottom:7, display:"block" };
const btnStyle = (variant, color) => {
  const col = color || T.green;
  if (variant === "outline") return { padding:"10px 18px", minHeight:44, borderRadius:6, cursor:"pointer", fontSize:15, fontWeight:600, background:"#fff", color:T.blue, border:`1px solid #cbd6e2`, transition:"all .15s" };
  if (variant === "ghost") return { padding:"9px 14px", minHeight:42, borderRadius:6, cursor:"pointer", fontSize:14, fontWeight:600, background:T.div, color:T.fgM, border:"none" };
  return { padding:"11px 19px", minHeight:44, borderRadius:6, border:"none", cursor:"pointer", fontSize:15, fontWeight:650, background:col, color:"#fff", transition:"all .15s" };
};
const pillStyle = (s) => {
  const m = { strong:{bg:T.greenL,c:T.dgreen}, ready:{bg:T.greenL,c:T.dgreen}, watch:{bg:T.amberL,c:T.amberT}, caution:{bg:T.amberL,c:T.amberT}, vuln:{bg:T.redL,c:T.redD}, foundation:{bg:T.redL,c:T.redD}, info:{bg:T.blueL,c:T.blue}, blank:{bg:"#eceef2",c:T.fgS} };
  const st = m[s] || m.blank;
  return { display:"inline-block", padding:"3px 8px", borderRadius:3, fontSize:9.5, fontWeight:600, background:st.bg, color:st.c, letterSpacing:"0.12em", textTransform:"uppercase" };
};
const scColor = (s) => ({ strong:T.dgreen, watch:T.amberT, vuln:T.red, blank:"#9FA4B0" }[s] || "#9FA4B0");
const fmt$ = (n, d=0) => { if (n===null||n===undefined||isNaN(n)) return "—"; const s=Math.abs(n).toFixed(d).replace(/\B(?=(\d{3})+(?!\d))/g,","); return (n<0?"-$":"$")+s; };
const classify = (r, val) => { if (val===""||val===null||val===undefined||isNaN(parseFloat(val))) return "blank"; const v=parseFloat(val); return r.lb ? (v<=r.sv?"strong":v>=r.vv?"vuln":"watch") : (v>=r.sv?"strong":v<=r.vv?"vuln":"watch"); };

const Flag = ({ type, children }) => {
  const m = { ok:{bg:T.greenL,c:T.dgreen,b:T.moss}, warn:{bg:T.amberL,c:T.amberT,b:T.amber}, danger:{bg:T.redL,c:T.redD,b:T.red}, info:{bg:T.blueL,c:T.blue,b:T.blue} }[type];
  return <div style={{ background:m.bg, color:m.c, borderLeft:`2px solid ${m.b}`, borderRadius:"0 5px 5px 0", padding:"9px 13px", fontSize:12.5, marginBottom:10, lineHeight:1.55 }}>{children}</div>;
};

const flattenSectionChildren = (children) => Children.toArray(children).flatMap(c => isValidElement(c) && c.type === Fragment ? flattenSectionChildren(c.props.children) : [c]);

// Flags and elements marked data-section-lead are hints, so they travel with the section that follows them.
const SectionSteps = ({ children }) => {
  const groups = [];
  let leads = [];
  flattenSectionChildren(children).forEach(c => {
    const isLead = isValidElement(c) && (c.type === Flag || c.props?.["data-section-lead"]);
    if (isLead) leads.push(c);
    else { groups.push([...leads, c]); leads = []; }
  });
  if (leads.length) { if (groups.length) groups[groups.length - 1].push(...leads); else groups.push(leads); }
  const [current, setCurrent] = useState(0);
  const ref = useRef(null);
  const index = Math.min(current, Math.max(0, groups.length - 1));
  if (groups.length <= 1) return <>{groups[0]}</>;
  const isLast = index === groups.length - 1;
  const go = (next) => {
    setCurrent(next);
    const top = ref.current?.getBoundingClientRect().top;
    if (top !== undefined && top < 0) ref.current.scrollIntoView({ behavior:"smooth", block:"start" });
  };
  return (
    <div ref={ref} style={{ scrollMarginTop:16 }}>
      <div style={{ display:"flex", alignItems:"center", gap:14, marginBottom:16 }}>
        <span style={{ fontSize:11, fontWeight:700, letterSpacing:"0.1em", textTransform:"uppercase", color:T.fgS, whiteSpace:"nowrap" }} aria-live="polite">Section {index + 1} of {groups.length}</span>
        <div style={{ display:"flex", gap:4, flex:1 }} aria-hidden="true">
          {groups.map((_, k) => <div key={k} style={{ flex:1, height:4, borderRadius:2, background:k < index ? T.green : k === index ? T.blue : T.border }} />)}
        </div>
      </div>
      <div key={index}>{groups[index]}</div>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:12, marginTop:6, flexWrap:"wrap" }}>
        {index > 0 ? <button type="button" onClick={() => go(index - 1)} style={{ ...btnStyle("ghost"), fontSize:13 }}>← Previous section</button> : <span />}
        {isLast
          ? <span style={{ fontSize:12.5, color:T.fgS }}>Last section on this page</span>
          : <button type="button" onClick={() => go(index + 1)} style={btnStyle("primary")}>Next section →</button>}
      </div>
    </div>
  );
};

const Head = ({ eyebrow, title, sub, showFinancialVisual = true }) => {
  const isFinancial = eyebrow?.startsWith("Financial Analysis");
  const isRevenue = eyebrow?.startsWith("Revenue Diversification");
  const isVision = eyebrow?.toLowerCase().startsWith("strategic vision");
  return <div>
  {(isFinancial || isRevenue) && showFinancialVisual && <img src={isRevenue ? "/revenue-diversification-operations.png" : "/financial-analysis-dashboard.png"} alt={isRevenue ? "Diversified farm business campus with crops, grain bins, cattle, an equipment repair shop, a farm store, trucking, a tile and excavation crew, and solar" : "Farm headquarters office overlooking grain bins, machinery shed, and farmland, run like a family office"} style={{ display:"block", width:"100%", height:"auto", aspectRatio:"5 / 1", maxHeight:"none", objectFit:"cover", objectPosition:"center 58%", borderRadius:16, marginBottom:22 }} />}
  {!isFinancial && !isVision && <div style={eyebrowStyle}>{eyebrow}</div>}
  <h1 style={h1Style}>{title}</h1>
  <p style={subStyle}>{sub}</p>
  </div>;
};

// ─────────────────────────────────────────────────────────────────────────────
// DATA
// ─────────────────────────────────────────────────────────────────────────────
const FA_STAGES = [
  { n:1, label:"Before you start" }, { n:2, label:"Your accounting profile" }, { n:3, label:"Enterprise registry & shared costs" },
  { n:4, label:"Documents needed" }, { n:5, label:"Confirm your figures" }, { n:6, label:"Peer benchmarking" }, { n:7, label:"Budgeting & working capital" },
  ];

const BOOK_PREPARER = [
  ["self", "I do it myself"], ["family", "My spouse or a family member"], ["bookkeeper", "A bookkeeper we employ"],
  ["accountant", "Our accountant does the whole thing"], ["service", "A farm business management service"],
];
const BOOK_SYSTEM = [
  ["paper", "Paper or the checkbook register"], ["sheet", "A spreadsheet I maintain"],
  ["generic", "QuickBooks, Quicken, or similar"], ["farm", "Farm-specific software"], ["service", "Handled entirely by an outside service"],
];
const TAX_DISTORTIONS = [
  ["prepaid", "Prepaid inputs at year end", "Inputs bought early can pull next season's costs into this year."],
  ["deferred", "Deferred sales", "Holding product past year end can move revenue into the next year."],
  ["sec179", "Section 179 or bonus depreciation", "Tax depreciation can make a profitable year look like a loss."],
  ["inventory", "Significant inventory change", "Cash records miss the value of product still on hand."],
];
const CONVERSION_CHECKS = ["Balance sheet at the start of the year", "Balance sheet at the end of the year", "Both statements match your fiscal year", "Detail for receivables, payables, inventory, and prepaid inputs"];

const FINANCIAL_CATEGORIES = ["Seed & crop inputs", "Feed & livestock inputs", "Fertilizer & chemicals", "Fuel & repairs", "Labor & payroll", "Equipment & machinery", "Land & rent", "Insurance & taxes", "Utilities & communications", "Interest & financing", "Professional services", "Owner draw / personal", "Shared / allocate", "Uncategorized"];
const CATEGORY_RULES = [
  [/seed|fert|chemical|herbicide|pesticide|spray|crop input/i, "Seed & crop inputs"],
  [/feed|hay|vet|livestock|animal|cattle|hog|dairy/i, "Feed & livestock inputs"],
  [/fuel|diesel|gas|repair|maintenance|parts|tire/i, "Fuel & repairs"],
  [/wage|payroll|labor|employee|hired/i, "Labor & payroll"],
  [/tractor|equipment|machinery|implement|combine|depreciation/i, "Equipment & machinery"],
  [/rent|lease|land|mortgage/i, "Land & rent"],
  [/insurance|tax|property tax/i, "Insurance & taxes"],
  [/electric|utility|phone|internet|water/i, "Utilities & communications"],
  [/interest|bank|loan|credit/i, "Interest & financing"],
  [/account|legal|attorney|consult|professional/i, "Professional services"],
  [/owner|personal|draw/i, "Owner draw / personal"],
];
const categorizeFinancialRow = (row) => {
  const text = Object.values(row).join(" ");
  const match = CATEGORY_RULES.find(([pattern]) => pattern.test(text));
  const shared = /shared|general|home|farm & home|multiple|overhead/i.test(text);
  return { ...row, category: shared ? "Shared / allocate" : (match?.[1] || "Uncategorized"), allocation: shared ? 50 : 100, confidence: shared ? "Review" : (match ? "Suggested" : "Needs review") };
};
// Character-level CSV tokenizer: handles quoted commas, doubled quotes, CRLF, a UTF-8 BOM,
// line breaks inside quoted fields, and the semicolon/tab delimiters some exports use.
const csvToRows = (text) => {
  const src = String(text || "").replace(/^\uFEFF/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] || "";
  const delimiter = [",", ";", "\t"].map(d => [d, firstLine.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = []; let field = ""; let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') { if (src[i + 1] === '"') { field += '"'; i++; } else quoted = false; }
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delimiter) { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && src[i + 1] === "\n") i++; row.push(field); rows.push(row); row = []; field = ""; }
    else field += ch;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows.map(r => r.map(v => v.trim())).filter(r => r.some(v => v !== ""));
};
// Inflow/outflow totals from a raw header+rows table. Handles a single signed Amount
// column or separate Debit/Credit (Withdrawal/Deposit) columns; dates give the span.
const parseMoney = (v) => { const s = String(v ?? "").trim(); if (!s) return null; const neg = /^\(.*\)$/.test(s) || /^-/.test(s) || /-$/.test(s); const n = Number(s.replace(/[^0-9.]/g, "")); return Number.isFinite(n) && s.replace(/[^0-9]/g, "") !== "" ? (neg ? -n : n) : null; };
// Three layouts are recognized: a signed Amount column (bank export), Debit/Credit pairs
// (bank export), or a budget: line items down the side with a Total/Budget/Annual column
// or a column per month, income and expense told apart by a Type column, a section
// heading row ("INCOME", "EXPENSES"), or the line-item wording. Subtotal rows are skipped.
const MONTH_HEADER = /^(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?(\s*'?\d{2,4})?$/i;
const INCOME_WORDS = /income|revenue|sales|receipt|proceeds|payment(s)? received|gov(ernment|t)\.? pay|crop insurance|custom work income|patronage|rent(al)? income|dividend/i;
const EXPENSE_WORDS = /expense|cost|input|seed|fertili[sz]er|chemical|fuel|repair|labor|labour|rent|lease|interest|insurance|deprec|utilit|supplies|feed|vet|custom hire|principal|tax|living|withdraw/i;
const SUBTOTAL_ROW = /^(total|sub-?total|net|gross margin|balance|cash (flow|position)|beginning|ending|surplus|deficit|difference)/i;
const HEADER_WORDS = /total|budget|annual|amount|debit|credit|withdrawal|deposit|date|category|item|description|memo|type|account|plan|actual|^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i;
// Spreadsheet exports often put a title and blank lines above the real header row. Use the
// first row that reads like headers (keywords, several cells, no money values); fall back to row 0.
const DATE_LIKE = /^\d{1,2}[/.-]\d{1,2}([/.-]\d{2,4})?$|^\d{4}-\d{2}-\d{2}/;
// A cell holds a money value when it parses as a number, carries a digit, and is neither a
// date nor a word (so "Jan 1 2025" and "FY2026" are labels, not amounts).
const isMoneyCell = (c) => { const s = String(c ?? "").trim(); return !!s && parseMoney(s) !== null && /\d/.test(s) && !/[a-z]/i.test(s) && !DATE_LIKE.test(s); };
const findHeaderRow = (table) => {
  const limit = Math.min(table.length, 12);
  for (let i = 0; i < limit; i++) {
    const cells = (table[i] || []).map(c => String(c ?? "").trim());
    const filled = cells.filter(Boolean);
    if (filled.length < 2) continue;
    const numeric = filled.filter(c => isMoneyCell(c) && !/^\d{4}$/.test(c)).length;
    if (numeric > 0) continue;
    if (filled.some(c => HEADER_WORDS.test(c))) return i;
    const next = (table[i + 1] || []).map(c => String(c ?? "").trim());
    if (next.some(isMoneyCell)) return i;
  }
  return 0;
};
const readFinancialCsv = (text, name) => {
  const table = csvToRows(String(text || ""));
  const headerRow = findHeaderRow(table);
  const headers = table[headerRow] || [];
  const rows = table.slice(headerRow + 1).filter(r => r.some(c => String(c ?? "").trim()));
  return { name, headers, rows, headerRow, importedAt:new Date().toISOString(), error:rows.length ? null : "No rows found under the header line. The file needs a header row with one line item or transaction per line below it." };
};
const BUDGET_IMPORT_MAP = { committed:"outflow", receipts:"inflow", annualExpenses:"outflow", annualIncome:"inflow" };
// Writes import totals into the budget fields named in keys and marks them "import" so a
// later hand edit can take them back. Budget layouts also carry their line items.
const applyImportToBudget = (s, summary, keys, fileName) => {
  const cur = s.budget || {}; const next = { ...cur }; const nextSources = { ...(cur.sources || {}) };
  keys.forEach(k => { next[k] = String(Math.round(summary[BUDGET_IMPORT_MAP[k]])); nextSources[k] = "import"; });
  if (summary.layout === "budget" && (keys.includes("annualIncome") || keys.includes("annualExpenses"))) { next.annualLines = summary.lines; next.annualSource = fileName || cur.annualSource || null; }
  return { ...s, budget:{ ...next, sources:nextSources } };
};
// Fill whichever budget fields are still empty (or were themselves filled by an earlier
// import). Returns the new state plus which keys were filled, for the caller's message.
const absorbCsvIntoFA = (s, tx) => {
  const balance = tx.error ? null : parseBalanceSheet(tx);
  if (balance) {
    const applied = { state:{ ...s, bsPending:pendingSheetOf(balance, tx.name), bsDismissed:(s.bsDismissed || []).filter(n => n !== tx.name) }, filled:[] };
    return { state:applied.state, summary:{ layout:"balance", amountCol:balance.columns[0], headers:tx.headers, inflow:0, outflow:0, lines:[] }, filled:applied.filled, balance };
  }
  let next = { ...s, transactions:tx };
  const summary = summarizeTransactions(tx);
  let filled = [];
  let ratioFilled = [];
  if (summary.amountCol) {
    const cur = s.budget || {};
    const candidates = summary.layout === "budget" ? ["annualIncome", "annualExpenses", "committed", "receipts"] : ["committed", "receipts"];
    filled = candidates.filter(k => !String(cur[k] || "").trim() || (cur.sources || {})[k] === "import");
    if (filled.length) next = applyImportToBudget(next, summary, filled, tx.name);
    if (summary.layout === "budget") { const applied = applyToS3(next, budgetToS3(summary.lines), `budget:${tx.name}`); next = applied.state; ratioFilled = applied.filled; }
  }
  return { state:next, summary, filled, ratioFilled };
};
const summarizeTransactions = (tx) => {
  const out = { inflow:0, outflow:0, net:0, amountCol:null, span:null, layout:null, headers:[], lines:[] };
  if (!tx || !Array.isArray(tx.rows) || !tx.rows.length) return out;
  const headers = (tx.headers || []).map(h => String(h || "").trim());
  out.headers = headers.filter(Boolean);
  const findCol = (re) => headers.findIndex(h => re.test(h));
  const amountIdx = findCol(/^(amount|amt|net|transaction amount|value)$/i) >= 0 ? findCol(/^(amount|amt|net|transaction amount|value)$/i) : findCol(/amount/i);
  const debitIdx = findCol(/debit|withdrawal|paid out|money out|outflow/i);
  const creditIdx = findCol(/credit|deposit|paid in|money in|inflow/i);
  const dateIdx = findCol(/date|posted/i);
  if (amountIdx >= 0) {
    out.layout = "signed"; out.amountCol = headers[amountIdx];
    tx.rows.forEach(r => { const v = parseMoney(r[amountIdx]); if (v === null) return; if (v >= 0) out.inflow += v; else out.outflow += -v; });
  } else if (debitIdx >= 0 || creditIdx >= 0) {
    out.layout = "split"; out.amountCol = [headers[debitIdx], headers[creditIdx]].filter(Boolean).join(" / ");
    tx.rows.forEach(r => { const d = debitIdx >= 0 ? parseMoney(r[debitIdx]) : null; const c = creditIdx >= 0 ? parseMoney(r[creditIdx]) : null; if (d !== null) out.outflow += Math.abs(d); if (c !== null) out.inflow += Math.abs(c); });
  } else {
    let totalIdx = findCol(/^(total|annual|year(ly)?|budget(ed)?|plan(ned)?|projected|fy ?\d{2,4}|\d{4})\b/i) >= 0 ? findCol(/^(total|annual|year(ly)?|budget(ed)?|plan(ned)?|projected|fy ?\d{2,4}|\d{4})\b/i) : findCol(/total|budget/i);
    const monthIdx = headers.map((h, i) => MONTH_HEADER.test(h) ? i : -1).filter(i => i >= 0);
    const typeIdx = findCol(/^(type|kind|class|category type|in ?\/ ?out|direction|flow)$/i);
    const isMoneyCol = (i) => { const cells = tx.rows.map(r => String(r[i] ?? "").trim()).filter(Boolean); return cells.length >= 2 && cells.filter(isMoneyCell).length / cells.length >= 0.7; };
    if (totalIdx >= 0 && !isMoneyCol(totalIdx)) totalIdx = -1;
    if (totalIdx < 0 && !monthIdx.length) {
      // Unnamed or oddly named money column: take the right-most column that holds money.
      const width = Math.max(headers.length, ...tx.rows.map(r => r.length));
      for (let i = width - 1; i >= 0; i--) { if (isMoneyCol(i)) { totalIdx = i; out.amountCol = headers[i] || `column ${i + 1}`; break; } }
    }
    const labelIdx = headers.findIndex((h, i) => i !== typeIdx && i !== totalIdx && !monthIdx.includes(i));
    if (totalIdx >= 0 || monthIdx.length) {
      out.layout = "budget";
      out.amountCol = totalIdx >= 0 ? (headers[totalIdx] || out.amountCol || `column ${totalIdx + 1}`) : `${monthIdx.length} month columns`;
      let section = null;
      tx.rows.forEach(r => {
        const label = String(r[labelIdx] ?? "").trim();
        const value = totalIdx >= 0 ? parseMoney(r[totalIdx]) : monthIdx.reduce((s, i) => { const v = parseMoney(r[i]); return v === null ? s : (s ?? 0) + v; }, null);
        if (value === null) { if (INCOME_WORDS.test(label) && !EXPENSE_WORDS.test(label)) section = "in"; else if (EXPENSE_WORDS.test(label)) section = "out"; return; }
        if (!label || SUBTOTAL_ROW.test(label)) return;
        const typeText = typeIdx >= 0 ? String(r[typeIdx] ?? "") : "";
        let dir = typeIdx >= 0 && typeText ? (INCOME_WORDS.test(typeText) || /^(in|inflow|\+)$/i.test(typeText.trim()) ? "in" : "out")
          : section || (INCOME_WORDS.test(label) && !EXPENSE_WORDS.test(label) ? "in" : "out");
        if (value < 0) dir = dir === "in" ? "out" : "in";
        if (dir === "in") out.inflow += Math.abs(value); else out.outflow += Math.abs(value);
        out.lines.push({ label, amount:Math.abs(value), dir });
      });
      if (!out.lines.length) { out.layout = null; out.amountCol = null; }
    }
  }
  out.net = out.inflow - out.outflow;
  if (dateIdx >= 0) {
    const ts = tx.rows.map(r => Date.parse(r[dateIdx])).filter(Number.isFinite);
    if (ts.length) { const f = d => new Date(d).toLocaleDateString(undefined, { month:"short", year:"numeric" }); const a = f(Math.min(...ts)), b = f(Math.max(...ts)); out.span = a === b ? a : `${a} – ${b}`; }
  }
  return out;
};

// ── Balance sheet → ratio deep dive ─────────────────────────────────────────────
// Reads a lender-style net worth statement: section headings (current assets, long-term
// liabilities…), line items, and totals, with one value column (a single snapshot) or two
// (beginning and end of year). Output keys match the s3vals ids computeFARatios reads.
const moneyColumnsOf = (rows, headers) => {
  const width = Math.max(headers.length, ...rows.map(r => r.length), 0);
  const cols = [];
  for (let i = 0; i < width; i++) {
    const cells = rows.map(r => String(r[i] ?? "").trim()).filter(Boolean);
    const money = cells.filter(isMoneyCell);
    if (cells.length >= 2 && money.length / cells.length >= 0.6) cols.push(i);
  }
  return cols;
};
const BS_SECTION = [
  { re:/^(total\s+)?current\s+(farm\s+)?assets?\b/i, id:"curA" }, { re:/^(total\s+)?(intermediate|non-?current|long-?term|fixed|capital)\s+(farm\s+)?assets?\b/i, id:"ltA" },
  { re:/^(total\s+)?current\s+(farm\s+)?liabilit/i, id:"curL" }, { re:/^(total\s+)?(intermediate|non-?current|long-?term)\s+(farm\s+)?(liabilit|debt)/i, id:"ltL" },
  { re:/^(total\s+)?(farm\s+)?assets?\b/i, id:"assets" }, { re:/^(total\s+)?(farm\s+)?liabilit/i, id:"liab" },
];
const BS_ITEM = [
  { re:/receivable/i, key:"ar", side:"a" }, { re:/prepaid/i, key:"prepaid", side:"a" }, { re:/growing crop|crop in (the )?ground|investment in (growing )?crops?/i, key:"growingCrop", side:"a" },
  { re:/feeder|purchased (market )?livestock|feed (held )?for resale/i, key:"feederInv", side:"a" }, { re:/market livestock|livestock (inventory|held for sale)|raised livestock/i, key:"livestockInv", side:"a" },
  { re:/(crop|grain|hay|forage|corn|soybean|wheat)s?\b.*(inventor|on hand|in (the )?bin|in storage|held)|(inventor).*(crop|grain|hay)/i, key:"cropInv", side:"a" },
  { re:/accrued interest|interest (payable|accrued|owed)/i, key:"accrInt", side:"l" }, { re:/deferred|unearned/i, key:"deferredRev", side:"l" },
  { re:/accrued|accrual|(wages|taxes|rent) (payable|owed|due)/i, key:"otherAccr", side:"l" }, { re:/accounts payable|\bpayables?\b(?!.*notes)|open account|bills? (unpaid|owed)/i, key:"ap", side:"l" },
];
const parseBalanceSheet = (tx) => {
  const headers = (tx.headers || []).map(h => String(h ?? "").trim());
  const rows = tx.rows || [];
  const labelOf = r => r.map(c => String(c ?? "").trim()).find(c => c && parseMoney(c) === null) || "";
  const text = rows.map(labelOf).join(" | ");
  if (!/asset/i.test(text) || !/liabilit|debt|loan|payable/i.test(text)) return null;
  const cols = moneyColumnsOf(rows, headers);
  if (!cols.length) return null;
  const headerSays = (i, re) => re.test(headers[i] || "");
  let beginCol = null, endCol = null, singleCol = null;
  if (cols.length >= 2) {
    const b = cols.find(i => headerSays(i, /begin|open|start|jan|prior|previous|last/i)), e = cols.find(i => headerSays(i, /end|clos|dec|current|this|final/i));
    if (b !== undefined && e !== undefined && b !== e) { beginCol = b; endCol = e; }
    else { beginCol = cols[0]; endCol = cols[1]; }
  } else singleCol = cols[0];
  const blank = () => ({ totals:{}, sections:{ curA:0, ltA:0, curL:0, ltL:0, otherA:0, otherL:0 }, items:{}, lines:0 });
  const snaps = { begin:blank(), end:blank(), single:blank() };
  let section = null;
  rows.forEach(r => {
    const label = labelOf(r); if (!label) return;
    const vals = { begin:beginCol !== null ? parseMoney(r[beginCol]) : null, end:endCol !== null ? parseMoney(r[endCol]) : null, single:singleCol !== null ? parseMoney(r[singleCol]) : null };
    const hasValue = Object.values(vals).some(v => v !== null && !Number.isNaN(v));
    const isTotal = /^total\b/i.test(label);
    const lower = label.toLowerCase();
    if (/net worth|equity|owner'?s? capital|liabilities (and|&|\+) (net worth|equity)/i.test(lower)) return;
    const sec = BS_SECTION.find(s => s.re.test(label));
    if (sec && !isTotal && !hasValue) { section = sec.id; return; }
    if (sec && !isTotal && hasValue && /^(current|intermediate|non-?current|long-?term|fixed|capital)/i.test(label) && !BS_ITEM.some(it => it.re.test(label))) { section = sec.id; }
    if (isTotal && sec) { Object.entries(vals).forEach(([k, v]) => { if (v !== null && !Number.isNaN(v)) snaps[k].totals[sec.id] = Math.abs(v); }); return; }
    if (isTotal || !hasValue) return;
    const item = BS_ITEM.find(it => it.re.test(label));
    Object.entries(vals).forEach(([k, v]) => {
      if (v === null || Number.isNaN(v)) return;
      const snap = snaps[k]; snap.lines++;
      const amt = Math.abs(v);
      if (item) snap.items[item.key] = (snap.items[item.key] || 0) + amt;
      const bucket = section || (item ? (item.side === "a" ? "curA" : "curL") : null);
      if (bucket) snap.sections[bucket] += amt;
    });
  });
  const resolve = (snap) => {
    const t = snap.totals, s = snap.sections;
    const curA = t.curA ?? (s.curA || null), ltA = t.ltA ?? (s.ltA || null), curL = t.curL ?? (s.curL || null), ltL = t.ltL ?? (s.ltL || null);
    const assets = t.assets ?? ((curA || ltA) ? (curA || 0) + (ltA || 0) : null);
    const liab = t.liab ?? ((curL || ltL) ? (curL || 0) + (ltL || 0) : null);
    return { currentAssets:curA, currentLiab:curL, totalAssets:assets, totalLiab:liab, items:snap.items, lines:snap.lines };
  };
  const out = { name:tx.name, columns:cols.map(i => headers[i] || `column ${i + 1}`), twoColumn:singleCol === null, begin:null, end:null, single:null };
  if (singleCol !== null) out.single = resolve(snaps.single); else { out.begin = resolve(snaps.begin); out.end = resolve(snaps.end); }
  const any = [out.single, out.begin, out.end].some(sn => sn && (sn.totalAssets || sn.totalLiab || sn.currentAssets || sn.currentLiab));
  return any ? out : null;
};
const ACCRUAL_KEYS = ["ar", "cropInv", "livestockInv", "feederInv", "deferredRev", "ap", "accrInt", "otherAccr", "prepaid", "growingCrop"];
// Turns a parsed balance sheet into s3vals fields. A single-column sheet is applied as the
// snapshot the caller chooses ("end" by default, which is what liquidity ratios use).
const balanceSheetToS3 = (bs, snapshot = "end") => {
  const patch = {};
  const put = (key, v) => { if (v !== null && v !== undefined && !Number.isNaN(v)) patch[key] = String(Math.round(v)); };
  const applySnap = (sn, which) => {
    if (!sn) return;
    put(`${which}Assets`, sn.totalAssets); put(`${which}Liab`, sn.totalLiab);
    if (which === "end") { put("currentAssets", sn.currentAssets); put("currentLiab", sn.currentLiab); }
    ACCRUAL_KEYS.forEach(k => { if (sn.items[k] !== undefined) put(`${k}${which === "begin" ? "Begin" : "End"}`, sn.items[k]); });
  };
  if (bs.twoColumn) { applySnap(bs.begin, "begin"); applySnap(bs.end, "end"); }
  else applySnap(bs.single, snapshot === "begin" ? "begin" : "end");
  return patch;
};

// ── Operating budget → financial inputs ──────────────────────────────────────
// Sorts budget line items into the Schedule F style inputs the ratio engine needs. Debt
// principal, family living and income taxes are budgeted cash outflows but not operating
// expenses, so they are lifted out of opex and placed in their own fields.
const BUDGET_LINE_RULES = [
  { re:/depreciation/i, key:"depr" }, { re:/\binterest\b/i, key:"interest" }, { re:/principal|loan payment|debt (service|payment)|term (loan|debt)/i, key:"principal" },
  { re:/family living|living (expense|draw|withdrawal)|owner'?s? draw|personal|household/i, key:"livingWithdrawals" }, { re:/income tax|self[- ]employment tax|fed(eral)? tax|state tax/i, key:"incomeTaxes" },
  { re:/capital (purchase|expenditure)|equipment purchase|machinery purchase|land purchase|down payment/i, key:"capital" },
];
const INPUT_COST_RE = /\bseed\b|fertil|lime\b|chem|herbicide|pesticide|insecticide|fungicide|fuel|diesel|gas(oline)?|\boil\b|lubric|crop insurance|drying|\bfeed\b|veterinar|\bvet\b|medicine|breeding fee|semen/i;
const RENT_RE = /cash rent|land rent|\brent\b|lease(?!.*equipment)|pasture rent/i;
const budgetToS3 = (lines) => {
  const sums = { gross:0, opex:0, inputs:0, rent:0, depr:0, interest:0, principal:0, livingWithdrawals:0, incomeTaxes:0 };
  (lines || []).forEach(line => {
    const amt = Math.abs(Number(line.amount) || 0); if (!amt) return;
    if (line.dir === "in") { sums.gross += amt; return; }
    const rule = BUDGET_LINE_RULES.find(r => r.re.test(line.label || ""));
    if (rule) { if (rule.key !== "capital") sums[rule.key] += amt; return; }
    sums.opex += amt;
    if (INPUT_COST_RE.test(line.label || "")) sums.inputs += amt;
    if (RENT_RE.test(line.label || "")) sums.rent += amt;
  });
  const patch = {};
  Object.entries(sums).forEach(([k, v]) => { if (v > 0) patch[k] = String(Math.round(v)); });
  return patch;
};
// Writes imported values into s3vals, skipping fields a person typed by hand, and records
// where each value came from so the form can show it and a later edit can take it back.
const applyToS3 = (s, patch, source) => {
  const cur = s.s3vals || {}; const src = { ...(s.s3src || {}) }; const next = { ...cur }; const filled = [];
  Object.entries(patch).forEach(([k, v]) => {
    const value = String(cur[k] ?? "").trim();
    const hand = value && !src[k] && value !== GENERIC_FARM_FINANCIALS[k];
    if (hand) return;
    next[k] = v; src[k] = source; filled.push(k);
  });
  return { state:{ ...s, s3vals:next, s3src:src }, filled };
};

// ── Stored balance sheets ─────────────────────────────────────────────────────
// Every confirmed balance sheet is kept against the operation as one snapshot per statement
// date, so the snapshot tab, the financial inputs and the accrual adjustments can all offer
// it as a source instead of asking for the same numbers again.
const STMT_DATE_RE = /\b(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}\/\d{1,2}\/\d{2,4}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2},?\s+\d{4}|\d{1,2}[-\s](?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[-\s]\d{2,4})\b/i;
const findStatementDate = text => {
  const m = String(text || "").match(STMT_DATE_RE); if (!m) return "";
  const d = new Date(m[1]); return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
};
const pendingSheetOf = (bs, name) => ({
  kind:"balance", name, bs, role:"end",
  dates: bs.twoColumn
    ? { begin: findStatementDate(bs.columns?.[0]) || findStatementDate(name), end: findStatementDate(bs.columns?.[1]) || findStatementDate(name) }
    : { single: findStatementDate(bs.columns?.[0]) || findStatementDate(name) },
});
const pendingReady = p => p && (p.kind === "budget" || (p.bs.twoColumn ? p.dates.begin && p.dates.end : p.dates.single));
const sheetLabel = e => `${e.doc} · ${e.date || "date not set"}`;
const sortedSheets = store => [...(store || [])].map((x, i) => ({ x, i })).sort((a, b) => (a.x.date || "").localeCompare(b.x.date || "") || a.i - b.i).map(o => o.x);
const defaultSheetPick = store => { const sorted = sortedSheets(store); return sorted.length >= 2 ? { begin:sorted[0].id, end:sorted[sorted.length - 1].id, auto:true } : null; };
const applySheetPick = s => {
  const store = s.bsStore || [], pick = s.bsPick || {};
  const b = store.find(x => x.id === pick.begin), e = store.find(x => x.id === pick.end);
  const patch = { ...(b ? balanceSheetToS3({ twoColumn:false, single:b.sn }, "begin") : {}), ...(e ? balanceSheetToS3({ twoColumn:false, single:e.sn }, "end") : {}) };
  if (!Object.keys(patch).length) return s;
  return applyToS3(s, patch, `balance:${[b, e].filter(Boolean).map(x => x.doc).join(" + ")}`).state;
};
// Commits a reviewed extraction. With two or more stored statements the earliest becomes the
// beginning and the latest the ending; with fewer, the new statement fills the side the
// farmer chose.
const commitPending = s => {
  const p = s.bsPending; if (!p || !pendingReady(p)) return s;
  if (p.kind === "budget") return { ...applyToS3(s, p.patch, `budget:${p.name}`).state, s3budgetApplied:p.name, bsPending:null };
  const snaps = p.bs.twoColumn
    ? [{ id:`${p.name}|${p.dates.begin}`, doc:p.name, date:p.dates.begin, sn:p.bs.begin, role:"begin" }, { id:`${p.name}|${p.dates.end}`, doc:p.name, date:p.dates.end, sn:p.bs.end, role:"end" }]
    : [{ id:`${p.name}|${p.dates.single}`, doc:p.name, date:p.dates.single, sn:p.bs.single, role:p.role }];
  const store = [...(s.bsStore || []).filter(x => x.doc !== p.name), ...snaps.filter(x => x.sn).map(({ role, ...rest }) => rest)];
  let next = { ...s, bsStore:store, bsPending:null };
  const auto = defaultSheetPick(store);
  if (auto) { next.bsPick = auto; return applySheetPick(next); }
  snaps.forEach(x => { if (x.sn) next = applyToS3(next, balanceSheetToS3({ twoColumn:false, single:x.sn }, x.role), `balance:${p.name}`).state; });
  next.bsPick = { ...(s.bsPick || {}), ...Object.fromEntries(snaps.filter(x => x.sn).map(x => [x.role, `${p.name}|${x.date}`])), auto:false };
  return next;
};
// Reads a balance sheet CSV and stages it for review; nothing is applied until the farmer
// confirms. The file is also kept under stored documents.
const intakeSheetFile = async (file, setFA) => {
  const text = await file.text().catch(() => null);
  if (text === null) return { type:"warn", text:`${file.name} could not be read. Try exporting it again as CSV.` };
  const tx = readFinancialCsv(text, file.name);
  if (tx.error) return { type:"warn", text:`${file.name}: ${tx.error}` };
  const bs = parseBalanceSheet(tx);
  if (!bs) return { type:"warn", text:`${file.name}: could not be read as a balance sheet. It needs line items with asset and liability labels and a value column.` };
  setFA(s => ({ ...s, bsPending:pendingSheetOf(bs, file.name), bsDismissed:(s.bsDismissed || []).filter(n => n !== file.name) }));
  const stored = await uploadFaDocument(file);
  if (stored.doc) setFA(s => ({ ...s, docsScanned:[...(s.docsScanned || []), stored.doc.pathname], documents:[...(s.documents || []).filter(d => d.name !== file.name || !d.pathname), { ...stored.doc, status:"Read into the ratio deep dive" }] }));
  return { type:"ok", text:`${file.name} was read. Check the details below, then confirm to save it.` };
};
const parseFinancialCsv = (text) => {
  const rows = csvToRows(text);
  if (rows.length < 2) return [];
  const headers = rows[0].map((h, i) => h || `Column ${i + 1}`);
  const stamp = Date.now();
  return rows.slice(1).map((vals, i) => {
    const row = {};
    headers.forEach((h, j) => { row[h] = vals[j] ?? ""; });
    return { id:`csv-${stamp}-${i}`, ...categorizeFinancialRow(row) };
  });
};

// Shared "Before you start" layout used by every module cover page. The score
// card reads straight from the uploaded MFP assessment profile, never a default.
const INTRO_TAGS = {
  Foundation: { bg:T.blueL, fg:T.blue }, Records:{ bg:T.blueL, fg:T.blue }, Baseline:{ bg:T.blueL, fg:T.blue },
  Decisions:{ bg:T.amberL, fg:T.amber }, Analysis:{ bg:T.amberL, fg:T.amber }, Plan:{ bg:T.amberL, fg:T.amber },
  Share:{ bg:T.greenL, fg:T.green }, Act:{ bg:T.greenL, fg:T.green },
};
const introBlockScore = (profile, blockN) => {
  const raw = profile && isMFPProfile(profile.mfpProfile) ? profile.mfpProfile : null;
  if (!raw) return null;
  const b = computeBlockScores(raw).blocks[String(blockN)];
  return b && b.score100 != null ? b : null;
};
function IntroScoreCard({ profile, blockN, label }) {
  const b = introBlockScore(profile, blockN);
  const band = !b ? null : b.score100 >= 75 ? "Strong" : b.score100 >= 50 ? "Developing" : "Early";
  const bandTone = !b ? null : b.score100 >= 75 ? { bg:T.greenL, fg:T.green } : b.score100 >= 50 ? { bg:T.blueL, fg:T.blue } : { bg:T.amberL, fg:T.amber };
  return (
    <div style={{ background:T.bgAlt, border:`1px solid ${T.border}`, borderRadius:14, padding:"16px 20px", display:"flex", flexDirection:"column", gap:10 }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:10 }}>
        <span style={{ fontSize:15, fontWeight:700, color:T.navy }}>{label}</span>
        {band && <span style={{ fontSize:11.5, fontWeight:700, padding:"3px 10px", borderRadius:999, background:bandTone.bg, color:bandTone.fg }}>{band}</span>}
      </div>
      {b ? (<>
        <div style={{ display:"flex", alignItems:"center", gap:14 }}>
          <div role="progressbar" aria-valuenow={b.score100} aria-valuemin={0} aria-valuemax={100} aria-label={`${label} score`} style={{ flex:1, height:8, borderRadius:999, background:T.border, overflow:"hidden" }}>
            <div style={{ width:`${b.score100}%`, height:"100%", background:T.navy, borderRadius:999 }} />
          </div>
          <span style={{ fontSize:20, fontWeight:700, color:T.navy, whiteSpace:"nowrap" }}>{b.score100} <span style={{ fontSize:14, fontWeight:600, color:T.fgS }}>/ 100</span></span>
        </div>
        <span style={{ fontSize:12.5, color:T.fgM }}>Your starting point from the assessment</span>
      </>) : (
        <span style={{ fontSize:13, color:T.fgM, lineHeight:1.5 }}>No MFP assessment profile is loaded yet. Import your MFP profile and your score for this area appears here.</span>
      )}
    </div>
  );
}
function ModuleIntro({ showHeader = true, step = 1, steps, minutes = 5, subtitle, heading, lead, body = [], valueLabel, valueQuote, scoreLabel, scoreBlock, profile, howToStart = [], process = [], processLabel = "The process, and why each step is there", ctaTitle = "Ready when you are", ctaNote, ctaLabel, onStart }) {
  const eyebrow = { fontSize:11.5, fontWeight:700, letterSpacing:"0.16em", textTransform:"uppercase", color:T.navy };
  const badge = { width:36, height:36, borderRadius:10, display:"grid", placeItems:"center", fontSize:14, fontWeight:700, flexShrink:0 };
  const card = { background:"#fff", border:`1px solid ${T.border}`, borderRadius:14 };
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:28 }}>
      {showHeader && (
        <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
          <div style={{ display:"flex", alignItems:"center", gap:12, flexWrap:"wrap" }}>
            <span style={eyebrow}>Step {step} of {steps}</span>
            <span style={{ fontSize:12, fontWeight:600, padding:"3px 10px", borderRadius:999, background:T.blueL, color:T.blue }}>About {minutes} minutes</span>
          </div>
          <h1 style={{ margin:0, fontSize:36, fontWeight:800, color:T.navy, lineHeight:1.1, letterSpacing:"-0.02em", textWrap:"balance" }}>Before you start</h1>
          <p style={{ margin:0, fontSize:17, color:T.fgM, lineHeight:1.5 }}>{subtitle}</p>
        </div>
      )}

      <section style={{ ...card, padding:"32px 36px", display:"flex", flexWrap:"wrap", gap:"28px 40px", alignItems:"flex-start" }}>
        <div style={{ flex:"1 1 340px", display:"flex", flexDirection:"column", gap:18 }}>
          <h2 style={{ margin:0, fontSize:28, fontWeight:800, color:T.navy, letterSpacing:"-0.015em", lineHeight:1.2, textWrap:"balance" }}>{heading}</h2>
          <p style={{ margin:0, fontSize:19, lineHeight:1.55, color:T.navy, textWrap:"pretty" }}>{lead}</p>
          {body.map((p, i) => <p key={i} style={{ margin:0, fontSize:15, lineHeight:1.7, color:T.fgM, textWrap:"pretty" }}>{p}</p>)}
        </div>
        <div style={{ flex:"1 1 320px", display:"flex", flexDirection:"column", gap:16 }}>
          <div style={{ background:T.navy, color:"#fff", borderRadius:14, padding:"26px 28px", display:"flex", flexDirection:"column", gap:12 }}>
            <span style={{ fontSize:11.5, fontWeight:700, letterSpacing:"0.16em", textTransform:"uppercase", color:"#fff", opacity:0.8 }}>{valueLabel}</span>
            <p style={{ margin:0, fontSize:valueQuote.length > 60 ? 22 : 30, fontWeight:800, lineHeight:1.2, letterSpacing:"-0.01em", textWrap:"balance" }}>&ldquo;{valueQuote}&rdquo;</p>
          </div>
          <IntroScoreCard profile={profile} blockN={scoreBlock} label={scoreLabel} />
        </div>
      </section>

      <section aria-labelledby="intro-how" style={{ display:"flex", flexDirection:"column", gap:14 }}>
        <h3 id="intro-how" style={{ ...eyebrow, margin:0 }}>How to start</h3>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(240px, 1fr))", gap:14 }}>
          {howToStart.map(([h, d], i) => (
            <div key={h} style={{ ...card, padding:"22px 24px", display:"flex", flexDirection:"column", gap:10 }}>
              <span style={{ ...badge, borderRadius:"50%", background:T.bgAlt, color:T.navy }}>{i + 1}</span>
              <h4 style={{ margin:0, fontSize:17, fontWeight:700, color:T.navy }}>{h}</h4>
              <p style={{ margin:0, fontSize:14.5, lineHeight:1.6, color:T.fgM }}>{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="intro-process" style={{ display:"flex", flexDirection:"column", gap:14 }}>
        <h3 id="intro-process" style={{ ...eyebrow, margin:0 }}>{processLabel}</h3>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(320px, 1fr))", gap:14 }}>
          {process.map(([h, tag, d], i) => {
            const tone = INTRO_TAGS[tag] || INTRO_TAGS.Foundation;
            return (
              <div key={h} style={{ ...card, padding:"20px 22px", display:"flex", gap:16, alignItems:"flex-start" }}>
                <span style={{ ...badge, background:T.navy, color:"#fff" }}>{i + 1}</span>
                <div style={{ display:"flex", flexDirection:"column", gap:6, minWidth:0 }}>
                  <div style={{ display:"flex", alignItems:"center", gap:10, flexWrap:"wrap" }}>
                    <h4 style={{ margin:0, fontSize:18, fontWeight:700, color:T.navy }}>{h}</h4>
                    <span style={{ fontSize:11.5, fontWeight:700, padding:"2px 10px", borderRadius:999, background:tone.bg, color:tone.fg }}>{tag}</span>
                  </div>
                  <p style={{ margin:0, fontSize:14.5, lineHeight:1.6, color:T.fgM, textWrap:"pretty" }}>{d}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section style={{ ...card, padding:"22px 28px", display:"flex", flexWrap:"wrap", alignItems:"center", justifyContent:"space-between", gap:16 }}>
        <div style={{ display:"flex", flexDirection:"column", gap:4 }}>
          <h3 style={{ margin:0, fontSize:19, fontWeight:700, color:T.navy }}>{ctaTitle}</h3>
          <p style={{ margin:0, fontSize:14.5, color:T.fgM }}>{ctaNote}</p>
        </div>
        <button type="button" onClick={onStart} style={{ ...btnStyle("primary"), fontSize:15, padding:"12px 24px" }}>{ctaLabel} &rarr;</button>
      </section>
    </div>
  );
}

function FAIntro({ profile, onStart, total }) {
  return <ModuleIntro showHeader={false} steps={total} minutes={5} subtitle="Why financial analysis matters, and how this module works"
    heading="Why financial analysis matters"
    lead="Financial analysis transforms ad hoc, intuition-driven choices into systematic, repeatable decisions grounded in the farm's own data."
    body={["A ratio is only as honest as the records under it, so the module works in two parts. Record keeping checks what you have and brings it in. Financial analysis then reads that record set as ratios and peer comparisons. Every result is labeled Preliminary or Full, so you always know how much weight it can carry."]}
    valueLabel="What financial analysis tells you" valueQuote="Know exactly which acres, enterprises, or products are making you money, and which are burning equity."
    scoreLabel="Financial Metrics & Analysis" scoreBlock={11} profile={profile}
    howToStart={[
      ["Check your records", "A short records check asks five yes or no questions. It takes about a minute and you will not see it again unless you retake it."],
      ["Estimates are fine", "If something is missing you can work on it first or continue with estimates. Sample figures never count as records."],
      ["Your answers save as you go", "Stop and come back at any time. Only numbers you enter, import or have an advisor confirm count as records."],
    ]}
    process={[
      ["Accounting profile", "Records", "Whether you keep books on a cash or accrual basis, and who prepares them, decides which ratios compare fairly."],
      ["Enterprise registry", "Records", "Naming each enterprise and how shared costs are split lets profit be read per enterprise, not just for the whole farm."],
      ["Documents needed", "Records", "Shows which documents your ratios still need, so you can add them there and are not retyping figures."],
      ["Budget & working capital", "Records", "Separates profit from timing: what arrives, what is committed and what remains available through the year."],
      ["Ratio deep dive", "Analysis", "Turns the record set into liquidity, solvency, profitability, repayment and efficiency ratios."],
      ["Peer benchmarking", "Analysis", "Sets your ratios beside similar farms, so you see where the operation stands and where the room to improve is."],
    ]}
    ctaNote="Nothing is blocked. You can move ahead with estimates at any point." ctaLabel="Start with your accounting profile" onStart={onStart} />;
}

function FA0({ fa, setFA }) {
  const p = fa.accounting || {};
  const needsTaxPages = !!p.basis && p.basis !== "accrual";
  const lastQ = needsTaxPages ? 3 : 2;
  const q = Math.min(Number(fa.accountingQuestion || 0), lastQ);
  const set = (key, value) => setFA(s => ({ ...s, accounting:{ ...(s.accounting||{}), [key]:value } }));
  const setQ = value => setFA(s => ({ ...s, accountingQuestion: Math.max(0, Math.min(5, value)) }));
  const Option = ({ group, value, children }) => <button type="button" onClick={() => set(group, value)} style={{ display:"block", width:"100%", padding:"13px 15px", marginBottom:8, textAlign:"left", borderRadius:8, border:p[group]===value?`2px solid ${T.blue}`:`1px solid ${T.border}`, background:p[group]===value?T.blueL:"#fff", color:p[group]===value?T.blue:T.navy, cursor:"pointer", fontSize:14, fontWeight:600 }}>{children}</button>;
  const Why = ({ children }) => <p style={{ margin:"0 0 12px", color:T.fgM, fontSize:13, lineHeight:1.55 }}><strong style={{ color:T.navy }}>Why it matters. </strong>{children}</p>;
  const recordsUi = { T, cardStyle, cardLblStyle, btnStyle, inputStyle, Flag, Head, uploadDocument: uploadFaDocument, readCsv: async file => (/\.csv$/i.test(file.name) || /csv/i.test(file.type || "")) ? readFinancialCsv(await file.text().catch(() => ""), file.name) : null, absorbCsv: (s, tx) => absorbCsvIntoFA(s, tx).state };
  if (recordsGateActive(fa)) return <RecordsCheck fa={fa} setFA={setFA} ui={recordsUi} />;
  return <div>
    {recordsPromptActive(fa) && <RecordsPrompt fa={fa} setFA={setFA} ui={recordsUi} />}
    <Head eyebrow="Financial Analysis · Stage 2" title="Start with how you keep the books" sub="First, define what your records can tell us." />
    <div style={{ ...cardStyle({ background:T.blueL, borderColor:"#c8d9e8" }), display:"block" }}><div style={{ display:"flex", gap:10, alignItems:"flex-start" }}><IconChart color={T.blue} size={20} /><div><div style={{ fontWeight:700, color:T.navy }}>Why your financial categories and records comes first</div><div style={{ color:T.fgM, fontSize:13, lineHeight:1.5, marginTop:3 }}>Tax records can be perfectly correct and still be the wrong starting point for enterprise profitability. Your answers determine which ratios can be compared confidently and where we should ask for a balance-sheet adjustment.</div></div></div></div>
    <div style={{ ...cardStyle(), display:q===0?"block":"none" }}><div style={cardLblStyle()}>What accounting basis do you use?</div>
      <Why>Cash basis counts money on the day it arrives or leaves. Accrual counts it in the year it was earned or owed. If you sell last year&apos;s corn in January, cash basis makes last year look poor and this year look great. Knowing which you use tells us how much to adjust so years and farms compare fairly.</Why>
      <Option group="basis" value="cash">Cash basis — I mostly track money when it moves</Option>
      <Option group="basis" value="accrual">Accrual basis — revenue and expenses are matched to the year earned</Option>
      <Option group="basis" value="mixed">A mixture — some parts are accrual, others are cash</Option>
      <div style={{ marginTop:12, color:T.fgS, fontSize:12.5, lineHeight:1.5 }}>Not sure? Choose cash basis. The next stages will show which adjustments matter and let you use estimates.</div>
    </div>
    {p.basis && p.basis !== "accrual" && <div style={{ ...cardStyle(), display:q>=3?"block":"none" }}><div style={cardLblStyle()}>What may distort the tax picture?</div><Why>Farmers often prepay expenses or delay sales to lower the tax bill. That is smart for taxes, but it makes a year&apos;s profit look different from how the farm really did. Tell us which you do so we can account for it rather than misread it.</Why><p style={{ margin:"0 0 12px", color:T.fgM, fontSize:13, lineHeight:1.5 }}>These are common tax-management decisions—not mistakes. We ask because tax records and business performance answer different questions.</p>{TAX_DISTORTIONS.map(([id,label,note])=><label key={id} style={{ display:"flex", gap:10, alignItems:"flex-start", padding:"10px 0", borderBottom:`1px solid ${T.div}`, cursor:"pointer" }}><input type="checkbox" checked={p.distortions?.[id] === "yes"} onChange={e=>set("distortions",{ ...(p.distortions||{}), [id]:e.target.checked?"yes":"no" })} style={{ marginTop:3 }} /><span><strong style={{ display:"block", color:T.navy, fontSize:13 }}>{label}</strong><span style={{ color:T.fgS, fontSize:12 }}>{note}</span></span></label>)}</div>}
    {p.basis && p.basis !== "accrual" && <div style={{ ...cardStyle(), display:q>=3?"block":"none" }}><div style={cardLblStyle()}>Can we convert cash results when needed?</div><Why>To correct cash figures, we compare what the farm owned and owed at the start and end of the year. If you can provide those, we can estimate the true profit for the year. If not, results are marked Preliminary instead.</Why><p style={{ margin:"0 0 12px", color:T.fgM, fontSize:13, lineHeight:1.5 }}>A balance-sheet conversion improves comparability. Only confirm what you can actually provide.</p>{CONVERSION_CHECKS.map((label,i)=><label key={label} style={{ display:"flex", gap:10, alignItems:"center", padding:"9px 0", fontSize:13 }}><input type="checkbox" checked={p.conv?.[i] === "yes"} onChange={e=>set("conv",{ ...(p.conv||{}), [i]:e.target.checked?"yes":"no" })} /><span>{label}</span></label>)}</div>}
    <div style={{ ...cardStyle(), display:q===1?"block":"none" }}><div style={cardLblStyle()}>Who prepares your financial records?</div><Why>Records kept by a professional are usually more complete and consistent than ones kept on the side. Knowing who prepares them tells us how much to trust the numbers and who to ask when something is missing.</Why>{BOOK_PREPARER.map(([id,label])=><Option key={id} group="preparer" value={id}>{label}</Option>)}</div>
    <div style={{ ...cardStyle(), display:q===2?"block":"none" }}><div style={cardLblStyle()}>Where do you keep the records?</div><Why>Records in software or a spreadsheet can be read in directly, so you do not retype figures. Paper or memory means more manual entry and a higher chance of gaps. This tells us the easiest way to bring your numbers in.</Why>{BOOK_SYSTEM.map(([id,label])=><Option key={id} group="system" value={id}>{label}</Option>)}</div>
    <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:16, margin:"24px 0 18px", paddingTop:18, borderTop:`1px solid ${T.div}` }}><button type="button" onClick={()=>setQ(q-1)} disabled={q===0} style={{ ...btnStyle("ghost"), opacity:q===0?0.45:1 }}>← Previous</button><div style={{ display:"flex", alignItems:"center", gap:7 }}>{["Accounting basis","Preparer","Records","Tax timing","Conversion"].slice(0, lastQ+1).map((label,i)=><button key={label} type="button" aria-label={label} onClick={()=>setQ(i)} style={{ width:7, height:7, minWidth:7, maxWidth:7, minHeight:7, maxHeight:7, flex:"0 0 7px", display:"block", lineHeight:0, border:0, borderRadius:"50%", padding:0, background:i===q?T.blue:T.border, cursor:"pointer" }} />)}</div><button type="button" onClick={()=>{ if (q<lastQ) { setQ(q+1); return; } setFA(s=>({ ...s, stage:3 })); if (typeof window!=="undefined") window.scrollTo({ top:0, behavior:"smooth" }); }} style={btnStyle("primary")}>{q>=lastQ?"Continue to Records Data by Enterprise →":"Next question →"}</button></div>
  </div>;
}
const RD_STAGES = [
  { n:1, label:"Before you start" }, { n:2, label:"Baseline & readiness" }, { n:3, label:"Goal alignment" }, { n:4, label:"Human capital, assets & financial capital" },
  { n:5, label:"Opportunity mapping" }, { n:6, label:"Barrier identification" }, { n:7, label:"Policy & grant enablers" },
  { n:8, label:"Scenario comparison" }, { n:9, label:"Financial reserves & sequencing" }, { n:10, label:"Action plan" },
];
// Risk Ready is the Farm Risk Ready℠ Plan Builder in src/risk-ready: profile-first intake,
// a "why this step" card per step, recommendation cards, a coach panel and a printable plan.
// Its state lives in `risk.plan`; these stage defs only feed the shell's header and totals.
const RISK_STAGES = RISK_STEPS.map((s, i) => ({ n:i+1, label:s.short }));

const ENT = {
  grain: { label:"Grains", sub:"Corn · soybeans · wheat", ratios:[
    { key:"oer", label:"Operating expense ratio", unit:"%", strong:"< 65%", watch:"65–80%", vuln:"> 80%", sv:65, vv:80, lb:true },
    { key:"ipa", label:"Input cost per acre", unit:"$/ac", strong:"< $478", watch:"$478–535", vuln:"> $535", sv:478, vv:535, lb:true },
    { key:"grpa", label:"Gross revenue per acre", unit:"$/ac", strong:"> $951", watch:"$800–951", vuln:"< $800", sv:951, vv:800, lb:false },
    { key:"nrpa", label:"Net return per acre", unit:"$/ac", strong:"> $150", watch:"$50–150", vuln:"< $50", sv:150, vv:50, lb:false },
    { key:"dscr", label:"Debt service coverage", unit:"x", strong:"> 1.25x", watch:"1.0–1.25x", vuln:"< 1.0x", sv:1.25, vv:1.0, lb:false },
  ]},
  dairy: { label:"Dairy", sub:"Milk production", ratios:[
    { key:"iofc", label:"Income over feed cost", unit:"$/cow/day", strong:"> $10", watch:"$7–10", vuln:"< $7", sv:10, vv:7, lb:false },
    { key:"ncop", label:"Net cost of production", unit:"$/cwt", strong:"< $21", watch:"$21–23", vuln:"> $23", sv:21, vv:23, lb:true },
    { key:"oer", label:"Operating expense ratio", unit:"%", strong:"< 70%", watch:"70–80%", vuln:"> 80%", sv:70, vv:80, lb:true },
    { key:"dscr", label:"Debt service coverage", unit:"x", strong:"> 1.25x", watch:"1.0–1.25x", vuln:"< 1.0x", sv:1.25, vv:1.0, lb:false },
  ]},
  beef: { label:"Beef", sub:"Cow-calf", ratios:[
    { key:"nrpc", label:"Net return per cow", unit:"$/cow", strong:"> $400", watch:"$100–400", vuln:"< $100", sv:400, vv:100, lb:false },
    { key:"tc", label:"Total cost per cow", unit:"$/cow", strong:"< $600", watch:"$600–1,046", vuln:"> $1,046", sv:600, vv:1046, lb:true },
    { key:"dscr", label:"Debt service coverage", unit:"x", strong:"> 1.25x", watch:"1.0–1.25x", vuln:"< 1.0x", sv:1.25, vv:1.0, lb:false },
  ]},
  hogs: { label:"Hogs", sub:"Swine production", ratios:[
    { key:"nrph", label:"Net return per hog", unit:"$/hog", strong:"> $25", watch:"$10–25", vuln:"< $10", sv:25, vv:10, lb:false },
    { key:"tcph", label:"Total cost per hog", unit:"$/hog", strong:"< $150", watch:"$150–175", vuln:"> $175", sv:150, vv:175, lb:true },
    { key:"dscr", label:"Debt service coverage", unit:"x", strong:"> 1.25x", watch:"1.0–1.25x", vuln:"< 1.0x", sv:1.25, vv:1.0, lb:false },
  ]},
  perennials: { label:"Perennials", sub:"Orchard · vineyard · agroforestry", ratios:[
    { key:"nrpa", label:"Net return per acre", unit:"$/ac", strong:"> $500", watch:"$200–500", vuln:"< $200", sv:500, vv:200, lb:false },
    { key:"establishment", label:"Establishment cost per acre", unit:"$/ac", strong:"< $5,000", watch:"$5,000–10,000", vuln:"> $10,000", sv:5000, vv:10000, lb:true },
    { key:"dscr", label:"Debt service coverage", unit:"x", strong:"> 1.25x", watch:"1.0–1.25x", vuln:"< 1.0x", sv:1.25, vv:1.0, lb:false },
  ]},
  produce: { label:"Produce", sub:"Vegetables · specialty crops", ratios:[
    { key:"nrpa", label:"Net return per acre", unit:"$/ac", strong:"> $2,000", watch:"$750–2,000", vuln:"< $750", sv:2000, vv:750, lb:false },
    { key:"laborpa", label:"Labor cost per acre", unit:"$/ac", strong:"< $2,500", watch:"$2,500–4,000", vuln:"> $4,000", sv:2500, vv:4000, lb:true },
    { key:"dscr", label:"Debt service coverage", unit:"x", strong:"> 1.25x", watch:"1.0–1.25x", vuln:"< 1.0x", sv:1.25, vv:1.0, lb:false },
  ]},
  other: { label:"Other", sub:"Custom or mixed enterprise", ratios:[
    { key:"oer", label:"Operating expense ratio", unit:"%", strong:"< 70%", watch:"70–80%", vuln:"> 80%", sv:70, vv:80, lb:true },
    { key:"nrpa", label:"Net return per acre", unit:"$/ac", strong:"> $150", watch:"$50–150", vuln:"< $50", sv:150, vv:50, lb:false },
    { key:"dscr", label:"Debt service coverage", unit:"x", strong:"> 1.25x", watch:"1.0–1.25x", vuln:"< 1.0x", sv:1.25, vv:1.0, lb:false },
  ]},
};

// Each opportunity now carries: cluster (5-cluster taxonomy), growthTier (1=fastest
// structural growth, 2=strong incremental growth, 3=steady/selective), sizeFit (which
// farm revenue tiers this typically suits best), reg (regulatory complexity 1–5),
// seasonal (conflict with the core farm calendar, 1=complements it, 5=directly competes).
const OPPS = [
  { id:"energy", label:"Renewable energy lease", category:"Financial capital", cluster:"Environmental & Energy", growthTier:1, sizeFit:["mid","large"], desc:"Solar or wind developer leases your land. Passive income, no capital required.", time:"12–24 months", capital:"$0–$2K", fit:{asset:40,trust:30,risk:80}, reg:4, seasonal:1 , effort:1, liquidity:2, policyPrograms:[{name:"USDA REAP (Rural Energy for America Program)",agency:"USDA Rural Development",note:"Covers up to 25% of project cost for producer-owned renewable energy systems. Status as of mid-2026: new grant awards are paused pending updated regulations — loan guarantees remain available. Confirm current status before counting on grant funding."}] },
  { id:"specialty", label:"Specialty grain contracts", category:"Human capital", cluster:"Value-Added Processing & Brands", growthTier:2, sizeFit:["small","mid"], desc:"Grow identity-preserved grains — malting barley, non-GMO corn, food-grade soybeans — under contract.", time:"8–14 months", capital:"$5K–$20K", fit:{asset:60,trust:80,risk:50}, reg:2, seasonal:4 , effort:4, liquidity:3 },
  { id:"custom", label:"Custom farming services", category:"Assets", cluster:"Custom Field Services", growthTier:2, sizeFit:["mid","large"], desc:"Hire out equipment and labor to neighboring farms for tillage, planting, or spraying.", time:"3–6 months", capital:"$0 if equipment audit passes", fit:{asset:90,trust:60,risk:40}, reg:2, seasonal:5 , effort:5, liquidity:3 },
  { id:"carbon", label:"Carbon & conservation programs", category:"Financial capital", cluster:"Environmental & Energy", growthTier:1, sizeFit:["small","mid","large"], desc:"Enroll in USDA conservation programs or voluntary carbon markets.", time:"6–18 months", capital:"$0–$5K", fit:{asset:30,trust:40,risk:90}, reg:3, seasonal:1 , effort:2, liquidity:2 },
  { id:"education", label:"On-farm education & agritourism", category:"Human capital", cluster:"Space, Storage & Experience", growthTier:3, sizeFit:["small","mid"], desc:"Host farm tours, workshops, or agritourism experiences.", time:"3–9 months", capital:"$2K–$15K", fit:{asset:40,trust:90,risk:30}, reg:3, seasonal:3 , effort:4, liquidity:3 },
  { id:"processing", label:"Value-added processing", category:"Assets", cluster:"Value-Added Processing & Brands", growthTier:2, sizeFit:["mid","large"], desc:"Process or package a portion of production for direct sale — flour, cheese, meat cuts, spirits.", time:"12–24 months", capital:"$20K–$150K", fit:{asset:70,trust:70,risk:50}, reg:5, seasonal:2 , effort:4, liquidity:2, policyPrograms:[{name:"USDA Value-Added Producer Grant (VAPG)",agency:"USDA Rural Development",note:"Up to $200K working capital or $50K planning, 1:1 match required. Funds processing and marketing activity only — not land, buildings, or production equipment. Opens on an annual cycle (FY2026 applications closed April 2026); check grants.gov for the next window."}] },
  { id:"consulting", label:"Agricultural consulting", category:"Human capital", cluster:"Data & Knowledge Services", growthTier:1, sizeFit:["small","mid","large"], desc:"Sell management expertise to other farmers.", time:"1–3 months", capital:"$500–$2K", fit:{asset:10,trust:95,risk:60}, reg:2, seasonal:2 , effort:3, liquidity:4 },
  { id:"storage", label:"Grain storage as a service", category:"Assets", cluster:"Space, Storage & Experience", growthTier:2, sizeFit:["mid","large"], desc:"Rent existing grain storage to neighboring farms during off-peak periods.", time:"1–3 months", capital:"$0", fit:{asset:85,trust:50,risk:70}, reg:2, seasonal:2 , effort:2, liquidity:3 },
  { id:"trucking", label:"Grain & bulk trucking", category:"Assets", cluster:"Trucking & Heavy Equipment", growthTier:2, sizeFit:["mid","large"], desc:"Haul grain, feed, fertilizer, or bulk freight for local elevators and plants using your own trucks and authority.", time:"6–12 months", capital:"$10K–$40K", fit:{asset:80,trust:40,risk:50}, reg:4, seasonal:2 , effort:4, liquidity:2, watch:"Rates are tightening because carriers are exiting, not because demand is growing, so this isn't a structural gap to count on." },
  { id:"demolition", label:"Demolition & excavation", category:"Assets", cluster:"Trucking & Heavy Equipment", growthTier:2, sizeFit:["mid","large"], desc:"Structure teardown, concrete removal, and site clearing using existing excavators, loaders, and trucks.", time:"6–12 months", capital:"$15K–$60K", fit:{asset:75,trust:35,risk:45}, reg:5, seasonal:1 , effort:5, liquidity:2 },
  { id:"beefOnDairy", label:"Beef-on-dairy breeding program", category:"Financial capital", cluster:"Livestock-Specific Ventures", growthTier:2, sizeFit:["mid","large"], desc:"Breed a share of the dairy herd to beef genetics — crossbred calves sell at a significant premium over straight dairy calves.", time:"9–15 months", capital:"$5K–$15K (semen + sorting)", fit:{asset:50,trust:30,risk:75}, reg:1, seasonal:2, entSpecific:"dairy" , effort:3, liquidity:3 },
  { id:"breeding", label:"Breeding stock sales", category:"Human capital", cluster:"Livestock-Specific Ventures", growthTier:3, sizeFit:["small","mid"], desc:"Market high-quality breeding animals to other farmers, building on recognized genetics or bloodlines.", time:"12–24 months", capital:"$5K–$20K", fit:{asset:55,trust:70,risk:40}, reg:2, seasonal:2 , effort:3, liquidity:2 },
  { id:"crpGrazing", label:"CRP land grazing access", category:"Assets", cluster:"Livestock-Specific Ventures", growthTier:3, sizeFit:["small","mid"], desc:"Expand grazing capacity onto enrolled Conservation Reserve Program acres. This depends on pending legislation — the bipartisan Thune-Klobuchar CRP Improvement Act would ease grazing access rules, but it has not passed as of mid-2026. Track its status before building a plan around it.", time:"Uncertain — depends on legislative timeline", capital:"$0–$5K (fencing, water access)", fit:{asset:60,trust:25,risk:50}, reg:3, seasonal:2, entSpecific:"beef", effort:2, liquidity:2, policyPrograms:[{name:"CRP Improvement Act (Thune-Klobuchar, bipartisan)",agency:"U.S. Senate Committee on Agriculture, Nutrition and Forestry",note:"Reintroduced legislation that would improve grazing access on CRP acres and expand enrollment flexibility. Status as of mid-2026: introduced, not enacted — part of a broader Farm Bill negotiation that has stalled repeatedly since the 2018 Farm Bill. Confirm current status with your FSA office before counting on expanded access."}] },
  { id:"addBeefHerd", label:"Add a beef cow-calf herd", category:"Assets", cluster:"On-Farm Production Diversification", growthTier:3, sizeFit:["small","mid"], desc:"Convert marginal ground, crop residue, and underutilized land into a new cow-calf enterprise — a natural complement for row-crop or dairy operations that don't currently run cattle, rather than a side business layered on top of what you already do.", time:"12–24 months to positive cash flow", capital:"$15K���$60K (herd, fencing, water access)", fit:{asset:65,trust:40,risk:45}, reg:2, seasonal:2, entExclude:["beef"], effort:4, liquidity:2 },
  { id:"growFeedCrops", label:"Grow your own livestock feed", category:"Financial capital", cluster:"On-Farm Production Diversification", growthTier:3, sizeFit:["small","mid","large"], desc:"Convert purchased-feed dependency into home-grown corn, hay, or forage acres — reduces feed cost volatility and captures margin currently going to your grain supplier. The natural complement for a beef or dairy operation that doesn't currently grow its own grain.", time:"One growing season to first harvest", capital:"$10K–$40K (equipment access, seed, inputs)", fit:{asset:55,trust:20,risk:70}, reg:1, seasonal:4, entRelevant:["beef","dairy"], entExclude:["grain"], effort:4, liquidity:3 },
  { id:"vegetableCrops", label:"Vegetable & produce production", category:"Human capital", cluster:"On-Farm Production Diversification", growthTier:3, sizeFit:["small","mid"], desc:"Diversify into vegetables or produce on a pilot scale — a market garden, hoop house, or small acreage. Whether this makes sense at all depends heavily on your specific region, soil type, and access to water and direct markets; confirm suitability with your local extension office before committing capital.", time:"6–12 months to first harvest", capital:"$5K–$30K (seed, irrigation, hoop house)", fit:{asset:30,trust:70,risk:35}, reg:3, seasonal:3, effort:5, liquidity:3 },
  { id:"perennialCrops", label:"Perennial crops (orchard, vineyard, agroforestry)", category:"Assets", cluster:"On-Farm Production Diversification", growthTier:3, sizeFit:["small","mid"], desc:"Establish an orchard, vineyard, or agroforestry planting on suitable acres. This is the longest-horizon production option in this library — most perennials take 3–7 years to reach meaningful harvest — and suitability is entirely dependent on your region's soil, climate, and water access. A soil test and extension consultation should come before any planting decision.", time:"3–7 years to meaningful harvest", capital:"$15K–$75K (establishment costs)", fit:{asset:45,trust:40,risk:55}, reg:2, seasonal:2, effort:4, liquidity:1 },
  { id:"manure", label:"Manure-to-value (compost/biogas)", category:"Assets", cluster:"Livestock-Specific Ventures", growthTier:3, sizeFit:["mid","large"], desc:"Convert livestock waste into compost, organic fertilizer, or biogas for sale rather than a disposal cost.", time:"6–18 months", capital:"$10K–$75K", fit:{asset:70,trust:30,risk:60}, reg:3, seasonal:2 , effort:4, liquidity:2, policyPrograms:[{name:"EQIP (Environmental Quality Incentives Program)",agency:"USDA NRCS",note:"Cost-share for waste management facilities, composting infrastructure, and nutrient management practices. Apply through your local NRCS field office — sign-up windows vary by state."}] },
  { id:"dtcBrand", label:"Direct-to-consumer food brand", category:"Human capital", cluster:"Value-Added Processing & Brands", growthTier:2, sizeFit:["small","mid"], desc:"Sell meat, eggs, or specialty grains directly via farm stores, CSAs, online, or farmers markets at retail pricing.", time:"6–12 months", capital:"$5K–$25K", fit:{asset:35,trust:85,risk:45}, reg:3, seasonal:3 , effort:4, liquidity:3, policyPrograms:[{name:"Local Agriculture Market Program (LAMP) / VAPG marketing funds",agency:"USDA Rural Development / AMS",note:"VAPG working capital can fund marketing and DTC channel development specifically, not just processing. Same 1:1 match and annual cycle as the processing-focused use of the program."}] },
  { id:"dataAdvisory", label:"Precision ag & data advisory", category:"Human capital", cluster:"Data & Knowledge Services", growthTier:1, sizeFit:["mid","large"], desc:"Offer precision ag consulting, AI-assisted agronomy, or risk decision-support to other operations.", time:"3–9 months", capital:"$1K–$10K", fit:{asset:15,trust:80,risk:55}, reg:1, seasonal:2 , effort:3, liquidity:4 },
  { id:"envServices", label:"Environmental & ecosystem services", category:"Financial capital", cluster:"Environmental & Energy", growthTier:1, sizeFit:["mid","large"], desc:"Water-quality credits, habitat leasing, or biodiversity programs layered on top of existing conservation practices.", time:"9–18 months", capital:"$0–$8K", fit:{asset:35,trust:35,risk:90}, reg:4, seasonal:1 , effort:2, liquidity:2, policyPrograms:[{name:"EQIP / CSP (Environmental Quality Incentives Program / Conservation Stewardship Program)",agency:"USDA NRCS",note:"Cost-share and stewardship payments for conservation practices that can also qualify land for private water-quality or habitat credit markets. Check with your local NRCS office for current sign-up windows."}] },
  { id:"inputRetail", label:"Input sales & agronomy retail", category:"Human capital", cluster:"Custom Field Services", growthTier:3, sizeFit:["small","mid"], desc:"Sell seed, fertilizer, or crop inputs to neighboring farms, leveraging existing supplier relationships and expertise.", time:"3–9 months", capital:"$5K–$15K", fit:{asset:25,trust:75,risk:50}, reg:2, seasonal:3 , effort:3, liquidity:3 },
  { id:"eventRental", label:"Facility rental & hosted events", category:"Human capital", cluster:"Space, Storage & Experience", growthTier:3, sizeFit:["small","mid"], desc:"Rent barns, fields, or converted buildings for weddings, retreats, or community markets during the off-season.", time:"6–12 months", capital:"$5K–$30K", fit:{asset:60,trust:75,risk:35}, reg:3, seasonal:3 , effort:4, liquidity:2 },
  // Skilled Trades & Industrial Services. Each path sells the crew's existing mechanical
  // skills to industries short on small contractors, is something a trained employee can
  // lead (the farmer's own time is the binding constraint), and ideally peaks when field
  // work is idle. demandMonths (0-indexed) lists the months the path actually needs; paths
  // without one fall back to the cluster default in CLUSTER_DEMAND_MONTHS.
  { id:"equipRepair", label:"Independent equipment repair & diagnostics", category:"Human capital", cluster:"Skilled Trades & Industrial Services", growthTier:1, sizeFit:["small","mid","large"], desc:"Diagnose and repair machinery for neighbors out of your own shop. Dealer consolidation has stretched service wait times in most areas, and right-to-repair rules have widened access to diagnostic software.", demand:"Dealers short on technicians; repair access now opening", time:"3–8 months", capital:"$15K–$60K", fit:{asset:75,trust:85,risk:45}, reg:2, seasonal:2, effort:4, liquidity:3, entRelevant:["grain","dairy","beef"], employeeLed:true, offSeason:true, demandMonths:[0,1,11] },
  { id:"millwright", label:"Contract industrial maintenance & millwright work", category:"Human capital", cluster:"Skilled Trades & Industrial Services", growthTier:1, sizeFit:["small","mid"], desc:"Mechanical maintenance for elevators, feed mills, ethanol plants and food processors. Pays well, runs year-round, and rewards exactly the skills a mechanically capable operator already has.", demand:"Megaprojects pull trades away from plant upkeep", time:"4–10 months", capital:"$10K–$40K", fit:{asset:45,trust:80,risk:50}, reg:3, seasonal:1, effort:4, liquidity:4, employeeLed:true, offSeason:true, demandMonths:[0,1,2,3,4,5,6,7,8,9,10,11] },
  { id:"fabShop", label:"Fabrication & welding job shop", category:"Human capital", cluster:"Skilled Trades & Industrial Services", growthTier:2, sizeFit:["small","mid"], desc:"Put skilled farm welders to work on customer drawings: structural, repair, and production fabrication out of existing shop space.", demand:"Machine shop count falling about 1% a year", time:"3–9 months", capital:"$10K–$50K", fit:{asset:55,trust:85,risk:45}, reg:3, seasonal:2, effort:4, liquidity:3, employeeLed:true, offSeason:true },
  { id:"meatproc", label:"Local meat processing", category:"Assets", cluster:"Skilled Trades & Industrial Services", growthTier:1, sizeFit:["mid","large"], desc:"Small-scale slaughter or further processing. Demand has outrun capacity in most regions since 2020, with producers routinely booking a year out. Inspection is the gate, not the market.", demand:"Producers routinely book processing a year out", time:"18–36 months", capital:"$300K–$3M", fit:{asset:55,trust:70,risk:25}, reg:5, seasonal:2, effort:5, liquidity:1, entRelevant:["beef","dairy"], employeeLed:true, offSeason:false, demandMonths:[9,10,11,0], policyPrograms:[{name:"Meat and Poultry Processing Expansion Program (MPPEP)",agency:"USDA Rural Development",note:"Grants for independent processing capacity. Competitive and heavily oversubscribed; confirm the current funding round and deadlines before building a plan around it."},{name:"Local Meat Capacity Grants (Local MCap)",agency:"USDA AMS",note:"Smaller awards aimed at rendering, smokehouse and packaging capacity. Check current status."}] },
  { id:"fiberCrew", label:"Rural infrastructure crews", category:"Assets", cluster:"Skilled Trades & Industrial Services", growthTier:2, sizeFit:["mid","large"], desc:"Trenching, boring and site work for broadband, water and rural utility build-outs. Uses equipment and operators you already have, on a calendar that mostly avoids planting and harvest.", demand:"Scattered rural builds favor local crews; the U.S. is short about 58,000 skilled broadband workers", time:"6–14 months", capital:"$25K–$150K", fit:{asset:85,trust:55,risk:40}, reg:3, seasonal:2, effort:5, liquidity:3, employeeLed:true, offSeason:false, demandMonths:[4,5,6,7,8,9] },
  { id:"vegMgmt", label:"Solar & right-of-way vegetation management", category:"Assets", cluster:"Skilled Trades & Industrial Services", growthTier:1, sizeFit:["small","mid","large"], desc:"Mowing and vegetation control under solar arrays and along utility and pipeline corridors. Recurring contracts, low capital, and it uses equipment that is otherwise sitting still. Most solar grazers also sell mowing, weeding, and fencing.", demand:"Grazing ran about 60% of mowing cost in one Virginia case", time:"3–9 months", capital:"$5K–$45K", fit:{asset:90,trust:60,risk:65}, reg:2, seasonal:3, effort:3, liquidity:4, employeeLed:true, offSeason:false, demandMonths:[4,5,6,7,8] },
  { id:"shopAcquisition", label:"Acquiring a retiring machine or fabrication shop", category:"Financial capital", cluster:"Skilled Trades & Industrial Services", growthTier:1, sizeFit:["mid","large"], desc:"Buy an existing rural trade business whose owner is retiring with no successor. You acquire the customer base, the reputation and often the staff rather than building from nothing.", demand:"Machine shop count falling about 1% a year", time:"12–24 months", capital:"$150K–$1.5M", fit:{asset:50,trust:85,risk:30}, reg:3, seasonal:1, effort:4, liquidity:1, employeeLed:true, offSeason:true },
  // ── Financial capital deployment — opportunity-cost alternatives to physical/sweat-equity
  // ventures. These convert capital directly into future income or risk protection with
  // minimal ongoing physical effort. Not financial advice — for comparison only; a licensed
  // financial advisor or Farm Credit advisor should be consulted before committing capital.
  { id:"annuity", label:"Fixed or fixed-indexed annuity", category:"Financial capital", cluster:"Financial Capital Deployment", growthTier:3, sizeFit:["mid","large"], desc:"Convert a lump sum or systematic contributions into a guaranteed income stream. Fixed-indexed versions (FIAs) link partial growth to a market index like the S&P 500 while protecting principal from downturns — a way to pursue inflation-beating growth without direct exposure to commodity or stock market losses.", time:"Immediate or deferred by years", capital:"$25K–$250K+", fit:{asset:5,trust:10,risk:95}, reg:2, seasonal:1, effort:1, liquidity:1 },
  { id:"wholeLife", label:"Whole life insurance (cash value)", category:"Financial capital", cluster:"Financial Capital Deployment", growthTier:3, sizeFit:["small","mid","large"], desc:"Builds tax-advantaged cash value you can borrow against to self-finance equipment or land, while providing a death benefit for succession planning.", time:"Cash value meaningfully usable after 5–10 years", capital:"$5K–$50K+ annual premium", fit:{asset:5,trust:15,risk:85}, reg:2, seasonal:1, effort:1, liquidity:2 },
  { id:"selfInsurance", label:"Self-insurance reserve fund", category:"Financial capital", cluster:"Financial Capital Deployment", growthTier:3, sizeFit:["large"], desc:"Build and manage your own reserve fund to self-insure against certain risks instead of paying rising commercial premiums — typically a large-operation strategy.", time:"Meaningful protection after 3–5 years of funding", capital:"$25K–$500K+", fit:{asset:10,trust:10,risk:90}, reg:3, seasonal:1, effort:1, liquidity:1 },
  { id:"retirementPlan", label:"Qualified retirement plan (SEP-IRA / defined benefit)", category:"Financial capital", cluster:"Financial Capital Deployment", growthTier:2, sizeFit:["mid","large"], desc:"Shelter high-income years from current taxation by contributing to a SEP-IRA or defined benefit plan — converting today's profit into guaranteed future retirement income.", time:"Tax benefit immediate; income access at retirement age", capital:"Up to $70K+/year (SEP) or more for defined benefit", fit:{asset:0,trust:5,risk:90}, reg:2, seasonal:1, effort:1, liquidity:1 },
  { id:"sellerFinancing", label:"Seller financing / ag lending to peers", category:"Financial capital", cluster:"Financial Capital Deployment", growthTier:3, sizeFit:["large"], desc:"Use farm equity or cash reserves to finance land or equipment sales to other farmers, earning interest income secured by the asset sold.", time:"Income begins as soon as the note is originated", capital:"$50K–$500K+ (secured against the asset)", fit:{asset:20,trust:30,risk:70}, reg:3, seasonal:1, effort:2, liquidity:1 },
  { id:"agReit", label:"Farmland fund or ag REIT investment", category:"Financial capital", cluster:"Financial Capital Deployment", growthTier:2, sizeFit:["mid","large"], desc:"Passive exposure to farmland appreciation through an ag-focused REIT or farmland investment platform (AcreTrader-style) — without buying, financing, or managing more acreage yourself.", time:"Typically a multi-year hold; some platforms offer periodic liquidity windows", capital:"$10K–$100K+", fit:{asset:10,trust:15,risk:85}, reg:2, seasonal:1, effort:1, liquidity:2 },
];

// Cluster metadata for grouping/filtering in Stage 4
const CLUSTERS = [
  { id:"Environmental & Energy", note:"Tier 1 structural growth — ESG demand, energy transition, measurement tech" },
  { id:"Data & Knowledge Services", note:"Tier 1 structural growth — input volatility driving demand for outcome-based expertise" },
  { id:"Value-Added Processing & Brands", note:"Tier 2 growth — supply chain resilience and consumer transparency demand" },
  { id:"Livestock-Specific Ventures", note:"Enterprise-specific — highest fit for dairy and beef operations" },
  { id:"Space, Storage & Experience", note:"Tier 2–3 growth — monetizes existing space, seasonally flexible" },
  { id:"Trucking & Heavy Equipment", note:"Tier 2 growth — monetizes existing iron; works best off the fieldwork calendar" },
  { id:"Custom Field Services", note:"Tier 2–3 growth — monetizes machinery, labor, and supplier relationships" },
  { id:"Financial Capital Deployment", note:"Capital-only alternatives — minimal physical effort, compare against sweat-equity ventures on an opportunity-cost basis" },
  { id:"On-Farm Production Diversification", note:"Adding or changing what you actually grow or raise — a new enterprise, not an off-farm venture. Region and soil dependent; confirm suitability with your local extension office." },
  { id:"Skilled Trades & Industrial Services", note:"Tier 1–2 growth — sells the crew's mechanical and equipment skills to industries short on small contractors. Work an employee can lead, often busiest when fields are quiet." },
];

// Months (0-indexed, Jan = 0) a path typically needs, by cluster. Used by the seasonal
// fit multiplier when an opportunity does not set demandMonths itself. [] = flexible.
const CLUSTER_DEMAND_MONTHS = {
  "Custom Field Services":[3,4,8,9],
  "Trucking & Heavy Equipment":[8,9,10],
  "Skilled Trades & Industrial Services":[0,1,10,11],
  "Space, Storage & Experience":[5,6,7],
  "Value-Added Processing & Brands":[],
  "Data & Knowledge Services":[],
  "Environmental & Energy":[],
  "Financial Capital Deployment":[],
  "Livestock-Specific Ventures":[],
  "On-Farm Production Diversification":[3,4,8,9],
};
const oppDemandMonths = (o) => Array.isArray(o.demandMonths) ? o.demandMonths : (CLUSTER_DEMAND_MONTHS[o.cluster] || []);

// Skill-transfer map: which farm roles train into which industrial roles, the main
// training gap, and the opportunities each skill unlocks in the ranking.
const CREW_SKILLS = [
  { id:"mechanic", role:"Farm mechanic / shop lead", trains:"Independent heavy-equipment diagnostic tech", gap:"OEM diagnostic software, electrical troubleshooting", opps:["equipRepair"] },
  { id:"millwright", role:"Grain-system millwright", trains:"Industrial millwright / maintenance tech", gap:"Laser alignment, rigging, lockout/tagout, OSHA 30", opps:["millwright"] },
  { id:"welder", role:"Farm welder / fabricator", trains:"Structural or production fabricator", gap:"Certified welding procedures, blueprint reading; CNC for machining", opps:["fabShop","shopAcquisition"] },
  { id:"operator", role:"Equipment operator, tile crew", trains:"Directional boring / fiber make-ready crew", gap:"Utility locate rules, boring rig operation, traffic control", opps:["fiberCrew","demolition"] },
  { id:"grazing", role:"Livestock and fencing hand", trains:"Solar grazing / vegetation contractor", gap:"Working safely around electrical equipment, utility site rules", opps:["vegMgmt"] },
  { id:"butcher", role:"Livestock handler", trains:"Meat cutter / processing tech", gap:"Butchery training, food-safety (HACCP) basics", opps:["processing","meatproc"] },
];
const CREW_STATS = [
  { value:"58,000", label:"skilled workers short for rural broadband builds", color:T.moss },
  { value:"10 years", label:"of dealer-level repair access for independent shops", color:"#9CC3E6" },
  { value:"~5%", label:"of U.S. beef processing capacity is in small plants", color:T.moss },
];

// Maps a Stage-1 revenue tier answer to the small/mid/large bucket used for sizeFit matching
const sizeBucketFromTier = (tier) => {
  if (!tier) return null;
  if (tier.includes("< $500K")) return "small";
  if (tier.includes("$5M+")) return "large";
  return "mid";
};

const BARRIERS = {
  equipRepair:["The FTC order still needs final court approval, and how tool access works in practice is unproven","OEM diagnostic software and electrical troubleshooting are a real training gap, even for a strong farm mechanic","Shop liability and garage-keepers insurance are needed once customer equipment is on site"],
  millwright:["Plants expect laser alignment, rigging, lockout/tagout, and OSHA 30 credentials before letting a crew on site","Contractor safety prequalification (insurance limits, safety records) can take months","Plant shutdown work is scheduled by the customer, so a key employee may be pulled away at short notice"],
  fabShop:["Customers often require certified welding procedures and blueprint reading, not just good welds","Job-shop revenue is quote-driven and lumpy until repeat customers are built","CNC machining requires equipment and training most farm shops don't have yet"],
  meatproc:["USDA or state inspection is the gate: plant design, HACCP plans, and a grant of inspection take 12–24 months before the first animal","Capital ($300K–$3M) and a long payback mean this only works with lender appetite and a committed base of producers","Skilled meat cutters are scarce, and wastewater, rendering, and offal disposal add permitting most farms haven't dealt with"],
  fiberCrew:["Construction runs spring through fall, so this needs a dedicated crew the farm can spare even if the heaviest weeks miss planting and harvest","Utility locate rules, traffic control, and subcontractor insurance add real regulatory load","Directional boring rigs are a major capital purchase if tile equipment can't be adapted"],
  vegMgmt:["Summer workload collides with hay season","Crews must be trained to work safely around energized electrical equipment","Local solar siting rules and utility vegetation contracts vary widely"],
  shopAcquisition:["Acquisition capital ($150K–$1.5M) needs lender appetite and a real valuation","Customer relationships and certifications may not transfer cleanly with a retiring owner","Running a second business with its own staff stretches management time, which is already the binding constraint"],
  energy:["Existing loan covenants may restrict land encumbrances","Long-term lock-in on transition-likely acres (succession risk)","Developer terms can be complex — legal review essential"],
  specialty:["Market access is the #1 barrier — buyer relationship required before committing acres","Less safety-net coverage: crop insurance and traditional risk tools often don't extend to non-standard rotations or intercropping","Equipment contamination risk for non-GMO programs","Premium not guaranteed year-to-year"],
  custom:["Equipment failure risk increases when serving clients — insurance required","Labor availability during peak season may limit capacity — custom work often clashes with the timing of your own operation","Client relationship management is a new business skill; a late or missed job can damage reputation","Rates can be squeezed by local competition, especially in a soft farm economy"],
  carbon:["Program payment timelines are slow (6–18 months)","Additionality requirements may exclude existing practices","Verification and monitoring add administrative burden"],
  education:["Liability exposure from public visitors requires specific insurance","Significant time investment — not passive income","Local zoning may restrict agritourism"],
  processing:["Capital requirement is the highest of all paths ($20K–$150K+)","Regulatory compliance (food safety, labeling) is complex","Market development takes 12–24 months before meaningful revenue"],
  consulting:["Requires active time and travel — not scalable as a side activity","Credentialing and liability protection needed","Income is variable and relationship-dependent"],
  storage:["Grain quality and safety liability shifts to you","Insurance requirements increase with third-party storage","Coordination complexity during peak demand periods"],
  trucking:["Grain hauling is often the lowest-rate segment of trucking — heavy local competition from other farmers hauling cheap","DOT authority, permits, and insurance add real regulatory overhead","Truck and driver sit idle without a plan for non-farm backhaul loads in the off-season"],
  demolition:["Highest regulatory and liability exposure of any path — asbestos, environmental rules, OSHA, and disposal permits typically require a separate legal entity","Specialized licensing and strong insurance are usually required before the first job","Revenue is contract-based and can be lumpy compared to recurring farm income"],
  beefOnDairy:["Requires reliable sexed semen and sorting logistics to hit the target dairy/beef breeding percentage","Buyer relationships for crossbred calves need to be established before scaling the program","Genetic selection mistakes are costly and take a full breeding cycle to correct"],
  breeding:["Building a reputation for quality genetics takes years, not months","Market is relationship-driven — a small network of buyers means concentrated risk","Health and biosecurity protocols must be airtight to protect breeding stock value"],
  crpGrazing:["This opportunity depends on legislation that has not passed — the CRP Improvement Act could stall or change substantially before enactment","Even if passed, specific grazing rules, timing windows, and eligible contract types will be set by FSA implementation, not the bill itself","Existing CRP contracts have their own terms — check whether your enrolled acres are even eligible for a grazing modification","Fencing and water access infrastructure costs apply regardless of the legislative outcome"],
  addBeefHerd:["Starting a new species from scratch means a real learning curve — health protocols, breeding decisions, and marketing are all new skills","Cattle prices and input costs (feed, vet) are a different risk exposure than what you're used to managing in your current enterprise","Facilities and fencing built for one purpose (row crops or dairy) usually need real investment to work for a cow-calf herd","Building a herd takes time — genetics, breeding cycles, and herd health don't scale as fast as adding acres"],
  growFeedCrops:["Taking cropland or hay ground out of another use has a real opportunity cost, not just a new cost line","Weather and yield risk on your own feed crop replaces price risk on purchased feed — it doesn't disappear, it changes shape","Equipment for planting and harvesting a feed crop may not already exist on a livestock-only operation","One bad growing season can leave you short on feed and buying at the worst possible time anyway"],
  vegetableCrops:["Suitability is highly region- and soil-specific — what works two counties over may not work on your ground at all","Labor requirements per acre are dramatically higher than row crops or pasture — this is not a passive addition","Market access (direct sales, farmers markets, wholesale accounts) has to be built, often before the first harvest is ready","Food safety regulations apply once product leaves the farm gate, even at small scale"],
  perennialCrops:["The multi-year establishment period before any harvest is the single biggest barrier — cash flow is negative for years before it's positive","A misjudged site (soil drainage, frost pocket, water access) isn't correctable after planting the way it is with an annual crop","Specialized equipment and knowledge (pruning, pest management specific to the crop) usually isn't already on hand","Once established, perennials are a long-term land-use commitment — this isn't a diversification path you can easily reverse"],
  manure:["Nutrient management and environmental permitting vary significantly by state and county","Equipment for processing (composting turners, digesters) requires meaningful upfront capital","Odor and neighbor relations require proactive management, especially near agritourism or DTC ventures"],
  dtcBrand:["Building direct retail, CSA, or online channels takes real marketing time most farmers haven't budgeted for","Food safety and labeling rules apply once product leaves the farm gate","Fulfillment and cold-chain logistics are a new operational skill set"],
  dataAdvisory:["Requires demonstrated results before other farmers will pay for advice","Not scalable without hiring or building software — a true side-hustle ceiling exists","Liability for advice given needs to be addressed contractually"],
  envServices:["Verification and measurement technology is still maturing — program terms can change","Corporate ESG-funded programs can be slower-paying or less certain than public programs","Often stacks awkwardly with existing carbon program enrollment — check for double-counting restrictions"],
  inputRetail:["Requires working capital tied up in inventory","Margin is thin unless volume is meaningful — this rarely works as a true side venture below a certain scale","Supplier agreements may restrict territory or minimum purchase commitments"],
  eventRental:["Zoning and liability review required before hosting any public event","Facility conversion (bathrooms, parking, ADA access) often needs real capital investment","Marketing and booking management is an ongoing time commitment, not a one-time setup"],
  annuity:["Surrender charges typically apply if you need the capital back within 5–10 years","Fixed-indexed products cap upside in strong market years in exchange for principal protection","Not FDIC insured — backed by the issuing insurance company's claims-paying ability, not a bank guarantee","Using annuity proceeds as part of a farm sale or succession plan requires coordination with a tax advisor and estate attorney — the sequencing matters"],
  wholeLife:["Early years carry high internal costs — cash value builds slowly in years 1–5","Requires consistent premium funding to work as designed; lapsing early can mean losing most of what's paid in","Policy loans reduce the death benefit if not repaid before death"],
  selfInsurance:["Requires meaningful capital committed for years before the reserve is large enough to matter","A major loss early in the funding period could exceed the reserve built so far","Captive insurance structures carry real regulatory and tax filing complexity — this requires specialist advice, not a DIY approach"],
  retirementPlan:["Contribution limits cap how much income can be sheltered in a single year","Funds are generally locked up until retirement age without penalty","If you have employees, employer contribution rules may apply and add cost"],
  sellerFinancing:["You take on the buyer's credit risk directly — there's no bank underwriting standing between you and a default","Requires proper legal documentation to secure the note against the underlying asset","Illiquid — converting the note back to cash before maturity is difficult and usually requires a discount"],
  agReit:["Illiquid relative to public markets — most platforms lock capital for several years with limited exit windows","You don't control the underlying farm operation or specific parcel decisions","Platform and management fees reduce net returns — compare fee structures carefully before committing capital","Newer platforms have shorter track records than traditional REITs — vet the sponsor's history"],
};

const RD_ACTIONS = {
  equipRepair:[{t:"r",title:"Confirm the employee who will lead the shop",d:"Name the mechanic and budget OEM diagnostic and electrical troubleshooting training before taking outside work."},{t:"a",title:"Track the FTC–Deere order and price diagnostic tool access",d:"Confirm final court approval and what dealer-equivalent software and tools actually cost an independent shop."},{t:"g",title:"Book the winter rebuild season first",d:"Start with neighbors' off-season rebuilds so the shop is busiest when field work is idle."}],
  millwright:[{t:"r",title:"Close the credential gap",d:"Budget laser alignment, rigging, lockout/tagout, and OSHA 30 training for the employee who will lead plant work."},{t:"a",title:"Approach 2–3 ag-adjacent plants within driving distance",d:"Grain elevators, feed mills, ethanol plants, and food processors run conveyors, gearboxes, and dryers your crew already maintains."},{t:"g",title:"Start with scheduled off-season shutdown work",d:"Planned maintenance windows let a seasonal hire become a year-round job without pulling the crew at harvest."}],
  fabShop:[{t:"r",title:"Certify the welders",d:"Get certified welding procedures and blueprint-reading training in place before quoting customer drawings."},{t:"a",title:"Line up repeat customers",d:"Local manufacturers, contractors, and equipment dealers are the most likely sources of steady job-shop work."},{t:"g",title:"Watch for a retiring shop owner",d:"A job shop can grow into acquiring an existing machine or fab shop with an established customer base."}],
  meatproc:[{t:"r",title:"Start the inspection conversation first",d:"Meet your state meat inspection program or USDA FSIS district office before any design work. Inspection, not demand, sets the timeline."},{t:"a",title:"Line up committed producers and a lender",d:"Letters of intent from local beef and dairy producers, plus a Farm Credit or SBA read on $300K–$3M of capital, are what MPPEP and Local MCap reviewers want to see."},{t:"g",title:"Train the cutters before the plant opens",d:"Send the employee who will lead the floor to a meat-cutting and HACCP program while the build is under way."}],
  fiberCrew:[{t:"r",title:"Decide which crew can be spared in season",d:"Construction runs spring through fall. Confirm who stays on the farm before committing to a broadband or utility contractor."},{t:"a",title:"Contact regional BEAD subgrantees and rural broadband providers",d:"Ask about subcontracting trenching, boring, and make-ready work near your farm."},{t:"g",title:"Train for locate rules and traffic control",d:"These are the main gaps between a tile crew and a fiber make-ready crew."}],
  vegMgmt:[{t:"r",title:"Check the hay-season conflict",d:"Map summer grazing or mowing contracts against your own hay calendar before bidding."},{t:"a",title:"Contact solar developers and utility vegetation managers",d:"Ask whether they contract grazing, mowing, weeding, or fencing on nearby sites."},{t:"g",title:"Train crew on electrical site safety",d:"Working safely around energized equipment is the main skill gap for livestock and fencing hands."}],
  shopAcquisition:[{t:"r",title:"Get a lender's read on acquisition financing",d:"Talk to your Farm Credit or SBA lender about appetite and down-payment needs before approaching a seller."},{t:"a",title:"Identify nearby shop owners without a successor",d:"Industry associations, equipment dealers, and business brokers often know which owners are ready to retire."},{t:"g",title:"Plan who runs the shop day to day",d:"The farmer's time is the binding constraint, so name the employee or partner who will lead the shop before closing."}],
  energy:[{t:"r",title:"Loan covenant review before any developer contact",d:"Confirm no existing loan covenants restrict long-term land encumbrances. Request a covenant review from your Farm Credit advisor."},{t:"a",title:"Contact 2–3 solar/wind developers for a no-obligation site assessment",d:"Regional cooperatives are a good starting point. Site assessments are free and non-binding."},{t:"g",title:"Resolve succession plan before signing any 15–25 year lease",d:"Consult an ag attorney before developer terms are accepted."}],
  specialty:[{t:"r",title:"Records consolidation — prerequisite for all IP grain programs",d:"Identity-preserved programs require documentation of field management, input sourcing, and handling protocols."},{t:"a",title:"Identify a premium buyer or cooperative",d:"Your Farm Credit advisor may have buyer-network introductions. Land-grant extension offices maintain regional specialty grain buyer databases."},{t:"g",title:"Pilot 50–100 acres in Year 1",d:"Do not commit your full rotation until you have one season of buyer relationship and logistics experience."}],
  custom:[{t:"r",title:"Equipment utilization audit",d:"Log actual hours per machine over the past 3 years. Machines below 60% utilization are candidates for custom work."},{t:"a",title:"Liability insurance review",d:"Custom farming adds client exposure. Verify your current farm liability policy covers third-party operations."},{t:"g",title:"Start with 2–3 trusted neighbors before advertising",d:"Custom farming reputation is earned through performance."}],
  carbon:[{t:"r",title:"FSA records and farm number current",d:"All USDA conservation program applications require current FSA farm records."},{t:"a",title:"Schedule an EQIP or CSP meeting with your local USDA NRCS office",d:"Conservation programs have application windows and payment schedules."},{t:"g",title:"Evaluate voluntary carbon markets as a complement",d:"Programs like Truterra or Bayer Carbon pay on top of USDA programs for eligible practices."}],
  education:[{t:"r",title:"Zoning and liability review",d:"Check local zoning for agritourism activities. Add visitor liability coverage to your farm policy."},{t:"a",title:"Start with one low-risk event to test interest",d:"A farm tour for a local school or 4-H group is zero-cost and builds word of mouth."},{t:"g",title:"Partner with your county extension office",d:"Extension offices actively look for farm hosts for educational programming."}],
  processing:[{t:"r",title:"Identify a co-packing partner before investing in equipment",d:"Validate demand with no capital outlay before committing to your own facility."},{t:"a",title:"Research your state's cottage food and small processor exemptions",d:"Many states have simplified licensing for small-scale on-farm processing."},{t:"g",title:"Develop 2–3 products in Year 1, not a full product line",d:"Master one product with a reliable buyer before expanding."}],
  consulting:[{t:"r",title:"Professional liability insurance before billing for advice",d:"Errors-and-omissions insurance is essential. Annual cost: $1,000–$3,000."},{t:"a",title:"Define your consulting niche clearly",d:"Generalist farm advice is hard to sell. Lead with specific expertise."},{t:"g",title:"Start with informal mentoring relationships",d:"Two or three successful relationships in Year 1 are more valuable than advertising."}],
  storage:[{t:"r",title:"Confirm surplus storage capacity and condition",d:"Get bins inspected and capacity certified before offering to third parties."},{t:"a",title:"Contact 3–5 neighboring farms with known storage shortages",d:"Custom storage is a local relationship business."},{t:"g",title:"Set clear grain quality and liability terms in writing",d:"A simple one-page storage agreement protects both parties."}],
  trucking:[{t:"r",title:"Confirm DOT operating authority, insurance, and permits before hauling a single load",d:"This is not optional — operating without proper authority exposes both the farm and the driver to significant liability."},{t:"a",title:"Lock in one or two steady lanes or plant contracts first",d:"Grain hauling rates are thin; a steady contract lane is worth more than chasing spot loads."},{t:"g",title:"Build a non-farm backhaul plan for the off-season",d:"Diversify beyond grain into regional bulk freight so the truck and driver earn year-round."}],
  demolition:[{t:"r",title:"Confirm licensing, insurance, and entity structure before the first job",d:"Asbestos, OSHA, and disposal-permit exposure typically requires a separate LLC and specialized coverage — consult an attorney first."},{t:"a",title:"Start with agricultural teardown work (barns, bin sites) you already understand",d:"This is the most natural entry point before bidding on general construction demolition."},{t:"g",title:"Build a referral network with local contractors and site developers",d:"Demolition work is contract-based — a referral pipeline smooths out lumpy revenue."}],
  beefOnDairy:[{t:"r",title:"Confirm sexed semen and sorting logistics with your reproduction vet",d:"The breeding percentage (e.g., 40% dairy cows bred to beef) needs a clear protocol before you start."},{t:"a",title:"Establish a buyer relationship for crossbred calves before scaling",d:"Crossbred calf premiums depend on a reliable buyer — confirm demand before committing more of the herd."},{t:"g",title:"Track calf revenue as a % of total dairy income annually",d:"This is now a meaningful income stream on many dairies — treat it as its own line in your financial monitoring."}],
  breeding:[{t:"r",title:"Get an independent genetic and health assessment of your breeding stock",d:"Buyers pay for documented quality — this assessment is the foundation of your marketing."},{t:"a",title:"List with a breed association or regional sale to reach buyers",d:"Breeding stock sales are relationship- and reputation-driven; a breed association listing builds credibility fast."},{t:"g",title:"Build a multi-year genetic improvement plan",d:"Reputation compounds — a documented improvement trajectory justifies premium pricing over time."}],
  crpGrazing:[{t:"r",title:"Check the status of the CRP Improvement Act before planning around it",d:"This is pending legislation, not current law — confirm with your FSA office or Farm Credit advisor whether it has moved before committing capital to fencing or water infrastructure."},{t:"a",title:"Review your existing CRP contract terms for grazing eligibility",d:"Some contracts already allow limited emergency or managed grazing — you may have options before any new legislation passes."},{t:"g",title:"Budget fencing and water access as a standalone investment",d:"These improvements have value for rotational grazing generally, independent of whether this specific bill becomes law."}],
  addBeefHerd:[{t:"r",title:"Talk to a neighboring cattle producer or your extension office before buying the first animal",d:"Herd health protocols, breeding decisions, and marketing channels are all new skills — borrow experience before you need it."},{t:"a",title:"Assess what fencing, water, and handling facilities actually need to change",d:"Get a real cost estimate for the infrastructure gap before committing to herd size."},{t:"g",title:"Start smaller than your acreage could theoretically support",d:"A smaller herd in year one lets you learn the health, breeding, and marketing rhythm before scaling up."}],
  growFeedCrops:[{t:"r",title:"Run the numbers on opportunity cost, not just input cost",d:"Compare what the ground could earn in its current use against the feed-cost savings before converting acres."},{t:"a",title:"Confirm you have or can access the right planting and harvest equipment",d:"Custom hire or equipment sharing (see the Custom Field Services cluster) can bridge this gap in year one."},{t:"g",title:"Keep a feed-purchase backup plan for a bad growing season",d:"Don't let a first-year weather event force a panic purchase at the worst possible price — budget a cushion."}],
  vegetableCrops:[{t:"r",title:"Get a soil test and talk to your local extension office before committing acres",d:"Regional and soil-specific suitability is the single biggest factor in whether this works at all — confirm it first."},{t:"a",title:"Start with a pilot plot, not your full planned acreage",d:"Prove out labor requirements, yield, and market demand at small scale before expanding."},{t:"g",title:"Line up a market channel before the first harvest, not after",d:"Direct sales, a farmers market stall, or a wholesale account should be arranged in advance — produce doesn't wait."}],
  perennialCrops:[{t:"r",title:"Commission a proper site assessment — soil, drainage, frost risk, water access — before planting anything",d:"This decision is very hard to reverse once trees or vines are in the ground; get this step right."},{t:"a",title:"Talk to a specialist extension agent or established grower in your region for the specific crop",d:"Perennial crop knowledge is highly specific — generic row-crop experience won't transfer."},{t:"g",title:"Budget for zero income during the full establishment period",d:"Plan financing and cash flow assuming several years pass before any harvest revenue arrives."}],
  manure:[{t:"r",title:"Confirm nutrient management and environmental permitting requirements with your state ag department",d:"Rules vary significantly by state and county — confirm before any capital investment."},{t:"a",title:"Get a composting or digester equipment quote and payback estimate",d:"Compare processing capital cost against current disposal cost and potential sale price to nearby farms or landscapers."},{t:"g",title:"Establish neighbor and community communication before scaling",d:"Odor and traffic concerns are the most common source of local pushback — get ahead of it."}],
  dtcBrand:[{t:"r",title:"Confirm food safety and labeling requirements for your specific products",d:"Rules differ for meat, eggs, and processed foods — check with your state department of agriculture before selling direct."},{t:"a",title:"Start with one channel (farmers market or online) before adding more",d:"Fulfillment and cold-chain logistics are a new skill set — prove the model on one channel first."},{t:"g",title:"Build a customer list and repeat-purchase system",d:"DTC economics depend on repeat customers, not one-time sales — track and nurture your buyer list."}],
  dataAdvisory:[{t:"r",title:"Document your track record before pricing your first engagement",d:"Farmers pay for demonstrated results — build a simple case study from your own operation first."},{t:"a",title:"Start with an hourly or per-field consulting rate, not a subscription",d:"Prove the value before building recurring pricing or software."},{t:"g",title:"Decide whether this stays a side service or becomes a standalone business",d:"There's a real ceiling on solo consulting time — plan for that decision point in advance."}],
  envServices:[{t:"r",title:"Check for overlap with existing carbon program enrollment",d:"Many environmental service programs restrict double-counting the same practice for multiple payments — confirm before enrolling in a second program."},{t:"a",title:"Contact your state water quality trading program or a habitat bank broker",d:"These programs are newer and less standardized than carbon markets — a broker can help navigate current options."},{t:"g",title:"Track payment terms and verification cycles closely",d:"Measurement technology and program terms are still maturing — build slack into your cash flow assumptions."}],
  inputRetail:[{t:"r",title:"Confirm supplier territory and minimum purchase agreements",d:"Some input suppliers restrict resale territory — clarify this before committing capital to inventory."},{t:"a",title:"Start with one input category (seed or a specific input) you already buy at volume",d:"Prove the model on a narrow product line before expanding."},{t:"g",title:"Track margin per dollar of inventory carried",d:"This only works at meaningful volume — monitor whether the margin justifies the working capital tied up."}],
  eventRental:[{t:"r",title:"Complete a zoning and liability review before hosting any public event",d:"Confirm your farm is zoned for public events and add specific event liability coverage."},{t:"a",title:"Pilot with one low-risk event type before marketing broadly",d:"A single small gathering tests logistics, insurance, and demand before bigger capital commitments."},{t:"g",title:"Build a booking and marketing system for repeat off-season revenue",d:"This works best as a recurring off-season income stream, not a one-time event."}],
  annuity:[{t:"r",title:"Get quotes from 2–3 licensed insurance carriers before committing capital",d:"Rates, caps, and surrender schedules vary significantly between fixed and fixed-indexed products — this is not a one-carrier decision. Not financial advice; work with a licensed agent."},{t:"a",title:"Consider funneling surplus capital from a strong harvest year into a deferred annuity",d:"This builds a dedicated retirement fund that pays out later, keeping personal retirement savings separate from farm operating cash rather than reinvesting every surplus back into the operation."},{t:"a",title:"If a land, equipment, or whole-farm sale is on the horizon, ask about annuitizing part of the proceeds",d:"Spreading a large lump-sum sale into an immediate or deferred annuity can spread the tax burden over multiple years instead of taking it all in one, while locking in steady income for retirement."},{t:"g",title:"Use guaranteed annuity income as a buffer during down markets",d:"Reliable annuity income can let other investments — stocks, real estate, additional farmland — sit through a downturn without being forced to sell, giving them time to recover."},{t:"g",title:"Revisit annually as part of your whole-farm financial review",d:"Annuity income can be layered with other diversification income to smooth total household cash flow year to year."}],
  wholeLife:[{t:"r",title:"Work with a fee-based or independent agent to compare policy structures",d:"Whole life policy design varies widely across carriers — compare cash-value growth projections carefully. Not financial advice; a licensed professional should model this for your situation."},{t:"a",title:"Model the policy-loan strategy against a specific future equipment or land purchase",d:"Confirm the numbers actually work for your real use case before funding the policy."},{t:"g",title:"Coordinate the policy with your succession plan",d:"Whole life death benefit is commonly used to equalize inheritances among heirs or fund a buy-sell agreement."}],
  selfInsurance:[{t:"r",title:"Consult an insurance and tax specialist about captive or self-insurance structures",d:"This is one of the more complex tools on this list — specialized advice is essential before proceeding."},{t:"a",title:"Quantify your current premium spend and loss history first",d:"Compare what you're paying now in premiums against the cost of building an equivalent reserve to see if this is worth pursuing."},{t:"g",title:"Fund the reserve systematically over multiple years",d:"Self-insurance only works if the reserve is large enough to absorb a real loss — underfunding defeats the purpose."}],
  retirementPlan:[{t:"r",title:"Confirm current-year contribution limits with your tax advisor",d:"SEP-IRA and defined benefit limits change annually and depend on your business structure and income — this needs a current-year check, not a rule of thumb."},{t:"a",title:"Model the tax savings against this specific year's income",d:"The benefit is largest in high-income years — a tax advisor can confirm the real dollar impact for your situation."},{t:"g",title:"Set up systematic annual contributions rather than one-time decisions",d:"Consistent funding across multiple years builds meaningfully more retirement income than sporadic contributions."}],
  sellerFinancing:[{t:"r",title:"Have an attorney draft and properly secure the note",d:"Proper collateral documentation protects you if the buyer defaults — do not handshake this."},{t:"a",title:"Underwrite the buyer's ability to pay as carefully as a bank would",d:"You're taking on real credit risk — don't skip due diligence just because it's a neighbor or relative."},{t:"g",title:"Price the interest rate to reflect the real risk you're taking",d:"Compare against current ag lending rates — below-market seller financing is effectively a gift, not an investment."}],
  agReit:[{t:"r",title:"Compare 2–3 platforms on fee structure, minimum investment, and historical distributions",d:"Not financial advice — fee drag varies significantly between platforms and materially affects net return."},{t:"a",title:"Confirm the liquidity terms before committing capital",d:"Understand exactly when and how you could exit — some platforms only offer liquidity windows annually or at fund maturity."},{t:"g",title:"Treat this as a longer-horizon layer, not a near-term reserve",d:"This fits the third step of the sequencing framework — fund your equipment reserve and diversify income first."}],
};

const REV_RAMP = { energy:[0,0,0,0,0,0,0,0,0,0,0,0], specialty:[0,0,0,0,0,0,0,2,5,7,8,8], custom:[0,0,3,5,5,5,5,5,5,5,3,0], carbon:[0,0,0,0,0,0,2,3,3,3,3,3], education:[0,0,2,4,5,6,6,5,4,4,2,0], processing:[0,0,0,0,0,0,0,0,1,2,4,6], consulting:[0,2,3,4,4,4,4,4,4,4,3,2], storage:[0,0,0,0,0,0,0,8,8,8,4,4],
  trucking:[0,0,2,4,5,5,5,4,4,5,5,4], demolition:[0,0,0,1,3,5,6,6,5,3,2,1], beefOnDairy:[0,0,0,0,2,3,4,5,5,5,5,5], breeding:[0,0,0,0,0,1,2,3,3,4,4,4], manure:[0,0,0,1,2,3,3,4,4,4,4,4], dtcBrand:[0,1,2,3,4,4,5,5,5,5,5,5], dataAdvisory:[1,2,3,3,4,4,4,4,4,4,4,4], envServices:[0,0,0,0,0,1,2,3,3,3,3,3], inputRetail:[0,0,1,2,3,3,4,4,4,4,3,2], eventRental:[0,0,1,3,4,5,5,4,3,2,3,4], crpGrazing:[0,0,0,0,0,0,0,0,0,0,0,0],
  addBeefHerd:[0,0,0,0,0,0,0,0,0,1,2,3], growFeedCrops:[0,0,0,0,0,0,0,0,3,5,3,0], vegetableCrops:[0,0,0,0,0,2,4,5,4,2,0,0], perennialCrops:[0,0,0,0,0,0,0,0,0,0,0,0],
  annuity:[3,3,3,3,3,3,3,3,3,3,3,3], wholeLife:[0,0,0,0,0,0,1,1,1,1,1,1], selfInsurance:[0,0,0,0,1,1,1,2,2,2,2,2], retirementPlan:[2,2,2,2,2,2,2,2,2,2,2,2], sellerFinancing:[4,4,4,4,4,4,4,4,4,4,4,4], agReit:[0,0,0,2,2,2,2,2,2,2,2,2] };

// ─────────────────────────────────────────────────────────────────────────────
// FA STAGE 1 — Enterprise dashboard
// ─────────────────────────────────────────────────────────────────────────────
function FA1({ fa, setFA }) {
  const active = fa.enterprises;
  const toggle = (k) => setFA(s => ({ ...s, enterprises: s.enterprises.includes(k) ? s.enterprises.filter(x=>x!==k) : [...s.enterprises, k] }));
  return (
    <div>
      <Head eyebrow="Financial Analysis · Stage 3" title="Enterprise dashboard" sub="Select the enterprises you operate. Each one gets its own ratio scorecard, and this profile flows into the Revenue Diversification module." />
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Select your enterprises</div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:12 }}>
          {Object.entries(ENT).map(([k,v]) => {
            const on = active.includes(k);
            return (
              <button key={k} onClick={()=>toggle(k)} style={{ padding:"16px 15px", borderRadius:9, border:on?`2px solid ${T.blue}`:`1px solid ${T.border}`, cursor:"pointer", background:on?T.blueL:"#fff", textAlign:"left", display:"flex", flexDirection:"column", gap:8, transition:"all .12s" }}>
                <EntIcon type={k} color={on?T.blue:T.fgS} size={26} />
                <div><div style={{ fontSize:16, fontWeight:700, color:on?T.blue:T.navy }}>{v.label}</div><div style={{ fontSize:11.5, color:T.fgS, marginTop:1 }}>{v.sub}</div></div>
              </button>
            );
          })}
        </div>
      </div>
      {active.map(ek => {
        const ec = ENT[ek]; const vals = fa.ratioVals[ek] || {};
        const setVal = (key,val) => setFA(s => ({ ...s, ratioVals:{ ...s.ratioVals, [ek]:{ ...(s.ratioVals[ek]||{}), [key]:val } } }));
        const scored = ec.ratios.filter(r => vals[r.key]!==undefined && vals[r.key]!=="");
        const vc = scored.filter(r=>classify(r,vals[r.key])==="vuln").length;
        const sc2 = scored.filter(r=>classify(r,vals[r.key])==="strong").length;
        let tL="Enter values", tC=T.fgS;
        if (scored.length>0){ if(vc>=2){tL=`Vulnerable — ${vc} flags`;tC=T.red;} else if(vc===1){tL="Watch needed";tC=T.amberT;} else if(sc2>=Math.ceil(scored.length/2)){tL=`Healthy — ${sc2}/${scored.length}`;tC=T.dgreen;} else {tL="Developing";tC=T.amberT;} }
        const cols = "minmax(0,1fr) 70px 70px 70px 120px";
        return (
          <div key={ek} style={cardStyle()}>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:14, paddingBottom:12, borderBottom:`1px solid ${T.div}` }}>
              <div style={{ display:"flex", alignItems:"center", gap:10 }}><EntIcon type={ek} color={T.blue} size={24} /><div><div style={{ fontSize:17, fontWeight:700 }}>{ec.label}</div><div style={{ fontSize:11.5, color:T.fgS }}>{ec.sub}</div></div></div>
              <div style={{ fontSize:12.5, fontWeight:700, color:tC, letterSpacing:"0.02em" }}>{tL}</div>
            </div>
            <div style={{ display:"grid", gridTemplateColumns:cols, gap:6, background:T.bgAlt, borderRadius:6, padding:"8px 12px", marginBottom:2 }}>
              {["Ratio","Strong","Watch","Vuln.","Your value"].map((hh,i)=>(<div key={i} style={{ fontSize:11, fontWeight:700, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.05em", textAlign:i===0?"left":"center" }}>{hh}</div>))}
            </div>
            {ec.ratios.map(r => {
              const st = classify(r, vals[r.key]); const dc = { strong:T.dgreen, watch:T.amber, vuln:T.red, blank:T.border }[st];
              return (
                <div key={r.key} style={{ display:"grid", gridTemplateColumns:cols, gap:6, alignItems:"center", padding:"9px 12px", borderBottom:`1px solid ${T.div}` }}>
                  <div><div style={{ fontSize:13 }}>{r.label}</div><div style={{ fontSize:10.5, color:T.fgS }}>{r.unit}</div></div>
                  <div style={{ fontSize:11, textAlign:"center", color:T.dgreen }}>{r.strong}</div>
                  <div style={{ fontSize:11, textAlign:"center", color:T.amberT }}>{r.watch}</div>
                  <div style={{ fontSize:11, textAlign:"center", color:T.red }}>{r.vuln}</div>
                  <div style={{ display:"flex", alignItems:"center", gap:7, justifyContent:"flex-end" }}>
                    <input type="number" style={inputStyle({ width:82, fontSize:13, padding:"7px 9px" })} placeholder="Enter" value={vals[r.key]||""} onChange={e=>setVal(r.key,e.target.value)} />
                    <div style={{ width:9, height:9, borderRadius:"50%", background:dc, flexShrink:0 }} />
                  </div>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

const FINANCIAL_ENT_KINDS = [
  ["grain", "Crop / grain", "acres"], ["forage", "Hay / forage", "acres"], ["specialty", "Vegetable / specialty", "acres"], ["perennial", "Orchard / vineyard / berries", "acres"],
  ["beef", "Beef cattle", "head"], ["dairy", "Dairy", "head"], ["swine", "Swine", "head"], ["poultry", "Poultry", "birds"],
  ["service", "Custom work / service", "hours"], ["storage", "Storage / facility", "units"], ["land", "Land lease out", "acres"], ["other", "Something else", "units"],
];
const FINANCIAL_TRACKING = [["none","Not separated at all"],["revOnly","Revenue only"],["partial","Revenue and direct costs"],["full","Full profit and loss"]];
const FINANCIAL_ALLOCATIONS = [["acres","Per acre"],["hours","Machine hours"],["labor","Labor hours"],["head","Per head or unit"],["revenue","Share of revenue"],["custom","A split I set myself"],["none","Leave unallocated"]];
const FINANCIAL_SHARED_COSTS = [["machinery","Machinery, fuel and repairs","Costs that follow equipment use","hours"],["labor","Hired and family labor","Wages, benefits and owner draw for labor","labor"],["land","Land rent, taxes and interest","Costs tied to the ground you farm","acres"],["livestock","Feed, vet and animal supplies","Costs tied to animals or units produced","head"],["overhead","General overhead","Insurance, accounting, utilities and office costs","revenue"]];
function FA1Registry({ fa, setFA }) {
  const ent = fa.ent || { list:[], allocations:{} };
  const list = ent.list || [];
  const update = (patch) => setFA(s => ({ ...s, ent:{ ...(s.ent||{}), ...patch } }));
  const add = (kind="other") => { const [,label,unit]=FINANCIAL_ENT_KINDS.find(x=>x[0]===kind)||FINANCIAL_ENT_KINDS[FINANCIAL_ENT_KINDS.length-1]; update({ list:[...list,{ id:`ent-${Date.now()}`, name:label, kind, unit, tracking:"none" }] }); };
  const setRow = (id, patch) => update({ list:list.map(e=>e.id===id?{...e,...patch}:e) });
  const Why = ({ children }) => <p style={{ margin:"0 0 12px", color:T.fgM, fontSize:13, lineHeight:1.55 }}><strong style={{ color:T.navy }}>Why it matters. </strong>{children}</p>;
  return <div>
    <Head eyebrow="Financial Analysis · Stage 3" title="Build your enterprise registry" sub="Your operation does not have to fit a fixed list. Name each enterprise, describe how well it is tracked, and choose an allocation basis that reflects what actually causes shared costs." />
    <div style={cardStyle()}><div style={cardLblStyle()}>Add your enterprises</div><div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>{FINANCIAL_ENT_KINDS.map(([id,label])=><button key={id} type="button" onClick={()=>add(id)} style={btnStyle("outline")}>+ {label}</button>)}</div>{!list.length&&<Flag type="info">Start with the enterprises that have their own revenue stream or use meaningful amounts of shared equipment, labor, land, or overhead.</Flag>}</div>
    {list.map((e,i)=><div key={e.id} style={cardStyle()}><div style={{ display:"flex", justifyContent:"space-between", gap:12, alignItems:"center", marginBottom:12 }}><input aria-label="Enterprise name" value={e.name} onChange={ev=>setRow(e.id,{name:ev.target.value})} style={inputStyle({ fontSize:17, fontWeight:700, maxWidth:420 })} /><button type="button" onClick={()=>update({list:list.filter(x=>x.id!==e.id)})} style={btnStyle("ghost")}>Remove</button></div><div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))", gap:14 }}><label style={labelStyle}>What kind of enterprise?<select value={e.kind} onChange={ev=>{const k=FINANCIAL_ENT_KINDS.find(x=>x[0]===ev.target.value);setRow(e.id,{kind:k[0],unit:k[2]})}} style={inputStyle()}>{FINANCIAL_ENT_KINDS.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><label style={labelStyle}>How well are costs tracked?<select value={e.tracking||"none"} onChange={ev=>setRow(e.id,{tracking:ev.target.value})} style={inputStyle()}>{FINANCIAL_TRACKING.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><label style={labelStyle}>Annual gross revenue<div style={{ display:"flex", alignItems:"center", gap:6 }}><span style={{ fontSize:13, color:T.fgS }}>$</span><input type="number" value={e.revenue||""} onChange={ev=>setRow(e.id,{revenue:ev.target.value})} placeholder="Most farms know what each thing sold for" style={inputStyle()} /></div></label></div></div>)}
    {(() => {
      const h = enterpriseRevenueHHI(fa);
      if (!h || list.length < 2) return null;
      const pct = (n) => `${Math.round(n*100)}%`;
      const st = h.effective >= 3.5 ? "strong" : h.effective >= 1.8 ? "watch" : "vuln";
      return <div style={cardStyle({ borderTop:`4px solid ${T.blue}` })}><div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:12, flexWrap:"wrap", marginBottom:10 }}><div style={cardLblStyle({ marginBottom:0 })}>Effective revenue streams</div><span style={pillStyle(st)}>{h.effective.toFixed(2)} effective from {list.length} named</span></div>
        <div style={{ display:"flex", gap:26, flexWrap:"wrap", marginBottom:10 }}>
          {[["Named enterprises", String(list.length)],["With revenue entered", String(h.count)],["Largest share", pct(h.dominant)],["Concentration (HHI)", h.hhi.toFixed(2)],["Effective streams", h.effective.toFixed(2)]].map(([l,val],k)=><div key={k}><div style={{ fontSize:11, color:T.fgS, marginBottom:3 }}>{l}</div><div style={{ fontSize:17, fontWeight:600, color:T.navy }}>{val}</div></div>)}
        </div>
        <p style={{ fontSize:12.5, color:T.fgM, margin:0, lineHeight:1.6 }}>A count of revenue sources cannot see concentration: five streams split 80 / 5 / 5 / 5 / 5 are 1.54 effective streams, barely more diversified than a single enterprise. The effective count is scale-free, so it compares across any size of operation, and it is the figure that measures your Income diversification dimension on the Farm Profile.{h.count < list.length && ` ${list.length - h.count} enterprise${list.length - h.count === 1 ? " has" : "s have"} no revenue entered yet and ${list.length - h.count === 1 ? "is" : "are"} not in the figure.`}</p></div>;
    })()}
    <div style={cardStyle()}><div style={cardLblStyle()}>Shared expense allocation policy</div><p style={{ margin:"0 0 14px", color:T.fgM, fontSize:13, lineHeight:1.6 }}>Some costs, like a tractor or a hired hand, serve more than one enterprise. Pick how each kind of shared cost should be split. Different costs are driven by different things, so you can choose a different basis for each one.</p>{FINANCIAL_SHARED_COSTS.map(([key,label,hint,suggested])=>{ const value=(ent.allocations||{})[key]||suggested; return <label key={key} style={{ display:"grid", gridTemplateColumns:"minmax(150px,1fr) minmax(180px,1fr)", gap:12, alignItems:"center", padding:"10px 0", borderBottom:`1px solid ${T.div}`, fontSize:13 }}><span><span style={{ fontWeight:600, display:"block" }}>{label}</span><span style={{ color:T.fgS, fontSize:12 }}>{hint}</span></span><select value={value} onChange={ev=>update({ allocations:{ ...(ent.allocations||{}), [key]:ev.target.value } })} style={inputStyle()}>{FINANCIAL_ALLOCATIONS.map(([id,optLabel])=><option key={id} value={id}>{optLabel}{id===suggested?" (suggested)":""}</option>)}</select></label>; })}</div>
    <div style={{ ...cardStyle() }}><div style={cardLblStyle()}>Import transactions for a first-pass categorization</div><Why>A transaction is one purchase or payment, such as seed or a feed bill. Sorting them into categories shows where the money actually goes, so profit can be seen by enterprise instead of as one lump. Optional, and you can skip it.</Why><div style={{ color:T.fgM, fontSize:13, lineHeight:1.5, marginBottom:12 }}>Upload a CSV exported from your bank, bookkeeping system, or spreadsheet. We suggest categories from the description and flag shared expenses for your review. Your file stays in this working session.</div><input type="file" accept=".csv,text/csv,text/plain" onChange={e=>{ const input=e.target; const file=input.files?.[0]; if(!file) return; const reader=new FileReader(); reader.onload=ev=>{ const rows=parseFinancialCsv(String(ev.target.result||"")); setFA(s=>({ ...s, csvTransactions:rows, csvImport:{ name:file.name, rows:rows.length, error:rows.length?null:"No transaction rows found. The first line should be column headers (for example Date, Description, Amount) with one transaction per line below it." } })); input.value=""; }; reader.onerror=()=>{ setFA(s=>({ ...s, csvImport:{ name:file.name, rows:0, error:"That file could not be read. Try exporting it again as CSV." } })); input.value=""; }; reader.readAsText(file); }} style={{ width:"100%", padding:"10px", border:`1px dashed ${T.blue}`, borderRadius:8, background:T.blueL }} />
      {fa.csvImport?.error && <div style={{ marginTop:12 }}><Flag type="warn"><strong>{fa.csvImport.name}</strong>: {fa.csvImport.error}</Flag></div>}
      {(fa.csvTransactions||[]).length>0 && <div style={{ marginTop:16 }}><div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8 }}><strong>{fa.csvTransactions.length} transactions ready for review</strong><span style={{ fontSize:12, color:T.fgS }}>Suggestions are not final</span></div><div style={{ overflowX:"auto", border:`1px solid ${T.border}`, borderRadius:8 }}><table style={{ width:"100%", borderCollapse:"collapse", fontSize:12 }}><thead><tr>{["Description","Amount","Suggested category","Allocation","Why / action"].map(h=><th key={h} style={{ textAlign:"left", padding:"9px 10px", background:T.bgAlt, color:T.fgM, whiteSpace:"nowrap" }}>{h}</th>)}</tr></thead><tbody>{fa.csvTransactions.slice(0,50).map((row,i)=>{ const desc=row.Description||row.description||row.Memo||row.memo||Object.values(row)[0]||"Transaction"; const amount=row.Amount||row.amount||row.Debit||row.debit||"—"; return <tr key={row.id||i}><td style={{ padding:"8px 10px", borderTop:`1px solid ${T.div}` }}>{desc}</td><td style={{ padding:"8px 10px", borderTop:`1px solid ${T.div}`, whiteSpace:"nowrap" }}>{amount}</td><td style={{ padding:"8px 10px", borderTop:`1px solid ${T.div}` }}><select value={row.category} onChange={e=>setFA(s=>({...s,csvTransactions:s.csvTransactions.map((r,j)=>j===i?{...r,category:e.target.value,confidence:"Reviewed"}:r)}))} style={{ ...inputStyle(), minHeight:34, padding:"4px 8px", fontSize:12 }}>{FINANCIAL_CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></td><td style={{ padding:"8px 10px", borderTop:`1px solid ${T.div}`, minWidth:130 }}><input type="range" min="0" max="100" step="25" value={row.allocation??100} onChange={e=>setFA(s=>({...s,csvTransactions:s.csvTransactions.map((r,j)=>j===i?{...r,allocation:Number(e.target.value),category:Number(e.target.value)<100?"Shared / allocate":r.category,confidence:"Reviewed"}:r)}))} /><div style={{ fontSize:11, color:T.fgM }}>{row.allocation??100}% to selected enterprise</div></td><td style={{ padding:"8px 10px", borderTop:`1px solid ${T.div}`, color:row.confidence==="Needs review"||row.confidence==="Review"?T.amberT:T.dgreen }}>{row.confidence==="Review"?"Shared expense — allocate across enterprises":row.confidence}</td></tr>})}</tbody></table></div>{fa.csvTransactions.length>50&&<div style={{ fontSize:12, color:T.fgS, marginTop:6 }}>Showing the first 50 rows. All imported rows remain available for the analysis.</div>}</div>}
    </div>
    {list.length>0&&<div style={cardStyle({ background:T.blueL, borderColor:"#c8d9e8" })}><strong>{list.length} enterprise{list.length===1?"":"s"} defined.</strong><div style={{ color:T.fgM, fontSize:13, marginTop:4 }}>The next stages will keep direct costs separate, make shared allocations visible, and show confidence levels when an enterprise does not have enough tracking detail.</div></div>}
  </div>;
}

// ────────────────────────────────────────────────────────────────────────────
// FA STAGE 2 — Goal alignment
// ──────────────������───────────��──────────────────────────────────────────────────
function FA2({ fa, setFA }) {
  const g = fa.goals;
  const set = (f,v) => setFA(s => ({ ...s, goals:{ ...s.goals, [f]:v } }));
  const Qs = [
    { key:"trigger", title:"What triggered this review?", opts:[["lender","Lender / Farm Credit meeting coming up","Loan review, line renewal, or annual meeting"],["year","Difficult year — margins compressed","Input cost spike, price collapse, or tough crop year"],["growth","Planning growth or major investment","Evaluating land purchase or expansion"],["succession","Succession or transition planning","Getting the financial picture clear before a generational transfer"],["habit","Building a monitoring habit","Want to track financials consistently"]] },
    { key:"concern", title:"Which area concerns you most?", opts:[["cashflow","Cash flow — can I cover obligations?","Operating line pulling tighter"],["profitability","Profitability — am I making money per enterprise?","Unsure which enterprises cover full costs"],["debt","Debt load — is my balance sheet sustainable?","D/A ratio or equity position"],["efficiency","Efficiency — where are costs too high?","OER or cost per unit vs. peers"],["benchmarks","Benchmarking — how do I compare?","Want to see where I stand vs. similar operations"]] },
    { key:"outcome", title:"What does success look like?", opts:[["understand","Understand what my numbers mean","Translate ratios into plain language"],["improve","Action plan for my weakest ratios","2–3 highest-leverage actions"],["lenderready","Be lender-ready","Ratios and narrative ready for my Farm Credit advisor"],["monitor","Annual monitoring system","Repeatable process I can run every year"]] },
  ];
  const tracking = g.tracking || [];
  const toggleTrack = (k) => { if(k==="none"){set("tracking",["none"]);return;} const next=tracking.filter(x=>x!=="none"); set("tracking", next.includes(k)?next.filter(x=>x!==k):[...next,k]); };
  const Radio = ({ on }) => <div style={{ width:18, height:18, borderRadius:"50%", border:`2px solid ${on?T.blue:T.border}`, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>{on && <div style={{ width:8, height:8, borderRadius:"50%", background:T.blue }} />}</div>;
  const optSty = (on) => ({ padding:"13px 15px", borderRadius:8, border:on?`2px solid ${T.blue}`:`1px solid ${T.border}`, cursor:"pointer", background:on?T.blueL:"#fff", marginBottom:8, transition:"all .12s" });
  return (
    <div>
      <Head eyebrow="Financial Analysis · Stage 4" title="Goal alignment" sub="These answers shape your ratio deep dive, action plan, and what carries into the Revenue Diversification module." />
      {Qs.map(q => (
        <div key={q.key} style={cardStyle()}>
          <div style={cardLblStyle()}>{q.title}</div>
          {q.opts.map(([val,title,desc]) => (
            <div key={val} style={optSty(g[q.key]===val)} onClick={()=>set(q.key,val)}>
              <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                <Radio on={g[q.key]===val} />
                <div><div style={{ fontSize:13.5, fontWeight:600, color:g[q.key]===val?T.blue:T.navy, marginBottom:1 }}>{title}</div><div style={{ fontSize:11.5, color:T.fgS, lineHeight:1.4 }}>{desc}</div></div>
              </div>
            </div>
          ))}
        </div>
      ))}
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Financial tracking (select all that apply)</div>
        {[["schedF","Schedule F — file taxes annually"],["accrual","Accrual accounting or farm management software"],["ent","Track costs separately by enterprise"],["balance","Up-to-date balance sheet"],["fms","Farm management software (Granular, Ag-Analytics)"],["none","None — tracking is informal"]].map(([val,label]) => {
          const on = tracking.includes(val);
          return (
            <div key={val} style={optSty(on)} onClick={()=>toggleTrack(val)}>
              <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                <div style={{ width:18, height:18, borderRadius:4, border:`2px solid ${on?T.blue:T.border}`, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0, background:on?T.blue:"transparent" }}>{on && <IconCheckSm />}</div>
                <div style={{ fontSize:13.5, fontWeight:600, color:on?T.blue:T.navy }}>{label}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// FA STAGE 3 — Ratio deep dive
// ─────────────────────────────────────────────────────────────────────────────
// Shared ratio engine for Financial Analysis Stage 3. Extracted to a single function so
// the Farm Profile's "whole-farm financial health" summary can never drift out of sync
// with what Stage 3 itself computes and displays.
const faStR = (val,sv2,vv,lb) => val===null?"blank":(lb?(val<=sv2?"strong":val>=vv?"vuln":"watch"):(val>=sv2?"strong":val<=vv?"vuln":"watch"));
const faFP = n => n===null?"—":Math.round(n)+"%";
const faFD = n => n===null?"—":n.toFixed(2)+"x";
// Capitalization rate for the imputed charge on owned land in the economic total
// expense ratio. Defensible for the Midwest; other regions need their own figure.
const FA_LAND_CAP_RATE = 0.03;
const FA_TIER = {
  1: { label:"Tier 1", short:"T1", desc:"Compares directly across almost any farm. A fixed threshold is defensible." },
  2: { label:"Tier 2", short:"T2", desc:"Needs a peer class before it means anything: enterprise type, scale band, tenure mix, region." },
  3: { label:"Tier 3", short:"T3", desc:"Needs normalizing, not just a peer group. The denominator is structural rather than operational." },
};
// FFSC (Farm Financial Standards Council) accrual adjustments — the specific
// balance-sheet-driven corrections that convert Schedule F cash-basis income into the
// accrual-adjusted figure lenders and FINBIN/ARMS benchmarks actually use. Cash-basis
// income is distorted by *timing* (when cash moved); accrual income reflects when
// income was earned and expenses incurred, regardless of cash timing. Every adjustment
// here is a balance-sheet *change* (ending minus beginning), which is why this needs two
// balance sheet snapshots, not one. This is fully optional and additive: if a farmer
// hasn't filled in any of these line items, every adjustment defaults to zero and the
// engine produces exactly the same cash-basis numbers as before.
// `ctx` carries what the income statement cannot: the peer kind (from the enterprise
// registry) and the capacity counts (idle weeks, storage, idle ground). Callers that
// only have s3vals still get every ratio; Tier 2/3 labels then fall back to fixed
// thresholds and the capacity family reads as not entered.
const computeFARatios = (s3, ctx = {}) => {
  const gv = id => parseFloat(s3?.[id])||0;
  const gross=gv("gross"), opex=gv("opex"), inputs=gv("inputs"), depr=gv("depr"), interest=gv("interest"), acres=gv("acres"), principal=gv("principal");
  const beginAssets=gv("beginAssets"), beginLiab=gv("beginLiab"), endAssets=gv("endAssets"), livingWithdrawals=gv("livingWithdrawals"), incomeTaxes=gv("incomeTaxes");
  const hasData = gross>0 && opex>0 && acres>0;

  // Revenue-side accrual adjustments: Δ(receivables + inventories) − Δ(deferred revenue)
  const dAR = gv("arEnd")-gv("arBegin");
  const dCropInv = gv("cropInvEnd")-gv("cropInvBegin");
  const dLivestockInv = gv("livestockInvEnd")-gv("livestockInvBegin");
  const dFeederInv = gv("feederInvEnd")-gv("feederInvBegin");
  const dDeferredRev = gv("deferredRevEnd")-gv("deferredRevBegin");
  const revAdj = dAR + dCropInv + dLivestockInv + dFeederInv - dDeferredRev;

  // Expense-side accrual adjustments: Δ(payables + accruals) ─ Δ(prepaid + growing crops)
  const dAP = gv("apEnd")-gv("apBegin");
  const dAccrInt = gv("accrIntEnd")-gv("accrIntBegin");
  const dOtherAccr = gv("otherAccrEnd")-gv("otherAccrBegin");
  const dPrepaid = gv("prepaidEnd")-gv("prepaidBegin");
  const dGrowingCrop = gv("growingCropEnd")-gv("growingCropBegin");
  const expAdj = dAP + dAccrInt + dOtherAccr - dPrepaid - dGrowingCrop;

  const hasAccrualData = [dAR,dCropInv,dLivestockInv,dFeederInv,dDeferredRev,dAP,dAccrInt,dOtherAccr,dPrepaid,dGrowingCrop].some(v=>v!==0);
  const accrualGross = hasData ? gross + revAdj : null;
  const accrualOpex = hasData ? opex + expAdj : null;

  // Net Farm Income from Operations (NFIFO) — the FFSC operating-trend figure, before
  // one-time capital gains/losses. Uses accrual-adjusted figures when available.
  const nfifo = hasData ? (hasAccrualData ? accrualGross-accrualOpex-depr-interest : gross-opex-depr-interest) : null;
  // Net Farm Income — FFSC's headline figure, adding back one-time gains/losses on culled
  // breeding livestock and capital asset sales. FFSC keeps this separate from NFIFO
  // specifically because mixing one-time capital events into the operating trend distorts
  // year-over-year benchmarking, which is exactly what a tool like this shouldn't do.
  const gainLossBreeding = gv("gainLossBreeding"), gainLossCapitalAssets = gv("gainLossCapitalAssets");
  const nfi = hasData ? nfifo + gainLossBreeding + gainLossCapitalAssets : null;

  const oer = hasData ? (hasAccrualData ? accrualOpex/accrualGross*100 : opex/gross*100) : null;
  const ipa = hasData&&inputs>0 ? inputs/acres : null, grpa = hasData ? (hasAccrualData?accrualGross:gross)/acres : null, nrpa = hasData ? ((hasAccrualData?accrualGross-accrualOpex:gross-opex))/acres : null;
  const totalDebt = interest+principal, dscr = hasData&&totalDebt>0 ? nfifo/totalDebt : null;
  const beginNetWorth = beginAssets - beginLiab;
  const avgAssets = (beginAssets>0 || endAssets>0) ? (beginAssets+endAssets)/2 : 0;
  const assetTurnover = hasData && avgAssets>0 ? (hasAccrualData?accrualGross:gross)/avgAssets*100 : null;
  const sgr = hasData && beginNetWorth>0 ? (nfifo-livingWithdrawals-incomeTaxes)/beginNetWorth*100 : null;
  // Liquidity, from current assets and current liabilities
  const currentAssets = gv("currentAssets"), currentLiab = gv("currentLiab");
  const hasLiq = currentAssets > 0 || currentLiab > 0;
  const currentRatio = hasLiq && currentLiab > 0 ? currentAssets/currentLiab : null;
  const workingCapital = hasLiq ? currentAssets - currentLiab : null;
  const wcToRevenue = hasLiq && gross > 0 ? (workingCapital/gross)*100 : null;

  // Solvency, from the end-of-year balance sheet
  const debtToAsset = endAssets > 0 ? (gv("endLiab")/endAssets)*100 : null;
  const equityRatio = debtToAsset === null ? null : 100 - debtToAsset;

  // ── Comparability layer ──────────────────���────────────────────────────────
  // A fixed threshold assumes every farm is the same kind of business. Land tenure
  // is the biggest distortion: two identically run operations can show an operating
  // expense ratio of 67% or 98% purely on whether they own or rent the ground.
  const landValue = gv("landValue"), machineryValue = gv("machineryValue");
  const laborCost = gv("laborCost"), ownerLabor = gv("ownerLaborValue"), fte = gv("fte");
  const hasNormInputs = landValue > 0 || machineryValue > 0 || laborCost > 0 || ownerLabor > 0 || fte > 0;
  const effGross = hasAccrualData ? accrualGross : gross;
  const effOpex = hasAccrualData ? accrualOpex : opex;

  // Operating asset turnover strips land out of the denominator, so a farm that owns
  // its ground and one that rents return the same figure.
  const opAssets = avgAssets - landValue;
  const opAssetTurnover = hasData && avgAssets > 0 && opAssets > 0 ? (effGross / opAssets) * 100 : null;

  // Economic total expense ratio charges owned land at a capitalization rate and
  // unpaid operator/family labor at market. Below 1.00 is a true economic profit.
  // 3% is defensible for the Midwest and should be revisited for other regions.
  const impliedLandCharge = landValue * FA_LAND_CAP_RATE;
  const econTotalExpense = hasData && (landValue > 0 || ownerLabor > 0)
    ? (effOpex + impliedLandCharge + ownerLabor + depr + interest) / effGross : null;

  // Labor: the only financial measures of human capital in the standard set.
  const totalLabor = laborCost + ownerLabor;
  const laborEfficiency = hasData && totalLabor > 0 ? (totalLabor / effGross) * 100 : null;
  const laborProductivity = hasData && fte > 0 ? effGross / fte : null;
  const laborCostPerAcre = hasData && totalLabor > 0 ? totalLabor / acres : null;

  // ── Asset utilization: three families that must not be averaged together ──
  // Intensity asks how much capital sits under each acre; turnover asks how hard
  // that capital works; capacity asks how many weeks it sits still. A farm can be
  // heavy on all three or light on all three, and the pair intensity × capacity is
  // what tells Revenue Diversification whether to push asset monetization at all.
  const rent = gv("rent");
  const machCostPerAcre = hasData && (depr > 0 || gv("repairs") > 0 || gv("fuelOil") > 0) ? (depr + gv("repairs") + gv("fuelOil")) / acres : null;
  const machInvestPerAcre = hasData && machineryValue > 0 ? machineryValue / acres : null;
  // Cash rent plus owned ground charged at the cap rate, so owners and renters carry
  // the same economic land cost and the figure converges across tenure.
  const landCostPctRevenue = hasData && (rent > 0 || landValue > 0) ? (rent + impliedLandCharge) / effGross * 100 : null;
  const revPerMachDollar = hasData && machineryValue > 0 ? effGross / machineryValue : null;

  // Tenure mix sets the peer class this farm belongs in.
  const ownedShare = avgAssets > 0 && hasNormInputs ? Math.min(100, (landValue / avgAssets) * 100) : null;
  const tenureClass = ownedShare === null ? null
    : ownedShare >= 55 ? "owner-heavy" : ownedShare >= 20 ? "mixed tenure" : "renter-heavy";
  const peerClass = peerClassOf({ kind: ctx.kind || null, acres, tenureClass });

  // Capacity counts come from Financial Analysis (with Revenue Diversification's
  // older location as a fallback, merged by the caller).
  const capacity = ctx.capacity ? capacityAssets({ assets: ctx.capacity }, acres) : { score:null, rows:[], hasInputs:false, raw:{} };

  // Tier 2/3 ratios take their label from the peer class when the class carries that
  // metric; the fixed threshold remains the fallback and the displayed benchmark.
  const fmtPct = x => Math.round(x) + "%", fmtUsd = x => fmt$(x), fmtX = x => x.toFixed(2) + "x";
  const peerRow = (metricKey, v, fixedStatus, fixedBench, fmt) => {
    const band = peerBand(v, metricKey, peerClass);
    return { status: band && band.status ? band.status : fixedStatus, bench: band ? peerBenchText(metricKey, peerClass, fmt) : fixedBench, peer: band || null, fixedBench };
  };
  const pOer = peerRow("oer", oer, faStR(oer,65,80,true), "Strong < 65%", fmtPct);
  const pAT = peerRow("assetTurnover", assetTurnover, faStR(assetTurnover,40,20,false), "Strong > 40%", fmtPct);
  const pGrpa = peerRow("grossPerAcre", grpa, faStR(grpa,951,800,false), "Strong > $951", fmtUsd);
  const pDA = peerRow("debtToAsset", debtToAsset, faStR(debtToAsset,30,60,true), "Strong < 30%", fmtPct);
  const pMachInv = peerRow("machInvPerAcre", machInvestPerAcre, faStR(machInvestPerAcre,500,800,true), "Typical ≈ $650/ac", fmtUsd);
  const pMachCost = peerRow("machCostPerAcre", machCostPerAcre, faStR(machCostPerAcre,120,190,true), "Typical ≈ $150/ac", fmtUsd);
  const pLandCost = peerRow("landCostPctRevenue", landCostPctRevenue, faStR(landCostPctRevenue,23,35,true), "Strong < 23%", fmtPct);
  const pOpAT = peerRow("opAssetTurnover", opAssetTurnover, faStR(opAssetTurnover,110,75,false), "Strong > 110%", fmtPct);
  const pRevMach = peerRow("revPerMachDollar", revPerMachDollar, faStR(revPerMachDollar,2.0,1.2,false), "Strong > 2.0x", fmtX);
  // Idle capacity is not a solvency risk, so it never reads "vulnerable": a well-used
  // line is strong and anything else is a conversation worth having.
  const capacityStatus = capacity.score === null ? "blank" : capacity.score < 35 ? "strong" : "watch";

  // Tier 1 compares directly across almost any farm, so a fixed threshold is
  // defensible. Tier 2 needs a peer class (enterprise type, scale, tenure, region).
  // Tier 3 has a structural denominator and needs normalizing, not just a peer group.
  const ratios = [
    {key:"oer",cat:"efficiency",tier:2,label:"Operating expense ratio",val:faFP(oer),...pOer},
    {key:"ipa",cat:"efficiency",tier:2,label:"Input cost per acre",val:fmt$(ipa)+"/ac",status:faStR(ipa,478,535,true),bench:"Strong < $478"},
    {key:"assetTurnover",cat:"efficiency",tier:3,label:"Asset turnover ratio",val:faFP(assetTurnover),...pAT},
    {key:"grpa",cat:"efficiency",tier:2,label:"Gross revenue per acre",val:fmt$(grpa)+"/ac",...pGrpa},
    {key:"machInvPerAcre",cat:"efficiency",group:"intensity",tier:2,label:"Machinery investment per acre",val:machInvestPerAcre===null?"—":fmt$(machInvestPerAcre)+"/ac",...pMachInv},
    {key:"machCostPerAcre",cat:"efficiency",group:"intensity",tier:2,label:"Machinery cost per acre",val:machCostPerAcre===null?"—":fmt$(machCostPerAcre)+"/ac",...pMachCost},
    {key:"landCostPctRevenue",cat:"efficiency",group:"intensity",tier:2,label:"Land cost as share of revenue",val:faFP(landCostPctRevenue),...pLandCost},
    {key:"opAssetTurnover",cat:"efficiency",group:"turnover",tier:3,label:"Operating asset turnover (land excluded)",val:faFP(opAssetTurnover),...pOpAT},
    {key:"revPerMachDollar",cat:"efficiency",group:"turnover",tier:3,label:"Revenue per machinery dollar",val:revPerMachDollar===null?"—":fmtX(revPerMachDollar),...pRevMach},
    {key:"idleCapacity",cat:"efficiency",group:"capacity",tier:1,label:"Idle capacity",val:capacity.score===null?"—":`${capacity.score}/100`,status:capacityStatus,bench:capacity.raw.equipmentIdleWeeks!=null?`${Math.round(capacity.raw.equipmentIdleWeeks)} idle weeks · ${peerBenchText("idleWeeks", peerClass, x=>Math.round(x)+" wk")||"peer median unavailable"}`:"Enter capacity counts below"},
    {key:"currentRatio",cat:"liquidity",tier:1,label:"Current ratio",val:currentRatio===null?"—":currentRatio.toFixed(2)+"x",status:faStR(currentRatio,2.0,1.0,false),bench:"Strong > 2.0x"},
    {key:"workingCapital",cat:"liquidity",tier:1,label:"Working capital",val:fmt$(workingCapital),status:workingCapital===null?"blank":workingCapital>0?"strong":"vuln",bench:"Positive covers a short year"},
    {key:"wcToRevenue",cat:"liquidity",tier:1,label:"Working capital to revenue",val:faFP(wcToRevenue),status:faStR(wcToRevenue,25,10,false),bench:"Strong > 25%"},
    {key:"debtToAsset",cat:"solvency",tier:2,label:"Debt-to-asset ratio",val:faFP(debtToAsset),...pDA},
    {key:"equityRatio",cat:"solvency",tier:2,label:"Equity ratio",val:faFP(equityRatio),status:faStR(equityRatio,70,40,false),bench:"Strong > 70%"},
    {key:"dscr",cat:"solvency",tier:1,label:"Debt service coverage",val:faFD(dscr),status:faStR(dscr,1.25,1.0,false),bench:"Strong > 1.25x"},
    ...(hasAccrualData ? [{key:"nfifo",cat:"growth",tier:2,label:"Net farm income from operations",val:fmt$(nfifo),status:nfifo===null?"blank":nfifo>=0?"strong":"vuln",bench:"Accrual-adjusted operating trend"}] : []),
    {key:"nfi",cat:"growth",tier:2,label:hasAccrualData?"Net farm income (incl. capital gains/losses)":"Net farm income",val:fmt$(nfi),status:nfi===null?"blank":nfi>=0?"strong":"vuln",bench:"Positive covers full cost"},
    {key:"econTotalExpense",cat:"growth",tier:1,label:"Economic total expense ratio",val:econTotalExpense===null?"—":econTotalExpense.toFixed(2),status:faStR(econTotalExpense,1.0,1.15,true),bench:"Below 1.00 is an economic profit"},
    {key:"sgr",cat:"growth",tier:3,label:"Sustainable growth rate",val:faFP(sgr),status:faStR(sgr,10,0,false),bench:"Strong > 10%"},
    {key:"nrpa",cat:"growth",tier:2,label:"Net return per acre",val:fmt$(nrpa)+"/ac",status:faStR(nrpa,150,50,false),bench:"Strong > $150"},
  ];
  // Where the survey asked about a ratio, carry the share of real farms clearing
  // its fixed threshold so the benchmark reads against a population, not a rule.
  ratios.forEach(r => { r.survey = surveyShareText(r.key); });

  // Roll the ratios up into the four financial health categories. A category takes
  // the weakest status among its scored ratios, so one vulnerable ratio is never
  // hidden by two strong ones sitting beside it.
  const rank = { vuln:0, watch:1, strong:2 };
  const CATS = [
    { id:"liquidity", label:"Liquidity", desc:"Can the operation cover the next twelve months without forced sales" },
    { id:"solvency", label:"Solvency", desc:"How much of the balance sheet the operation actually owns" },
    { id:"growth", label:"Sustainable growth", desc:"Whether the operation earns enough to grow without new debt" },
    { id:"efficiency", label:"Efficiency", desc:"How much output the operation gets from what it puts in" },
  ];
  // Idle capacity is informational in the roll-up: it is an opportunity signal for
  // Revenue Diversification, not a weakness in how the farm is run.
  const categories = CATS.map(c => {
    const rs = ratios.filter(r => r.cat === c.id);
    const scored = rs.filter(r => r.status !== "blank" && r.group !== "capacity");
    let status = "blank";
    if (scored.length) status = scored.reduce((w,r) => rank[r.status] < rank[w] ? r.status : w, "strong");
    return { ...c, ratios: rs, status, scored: scored.length, total: rs.length };
  });

  // The reading crosses intensity with capacity. Intensity uses the peer band on
  // machinery investment per acre (fixed $500/$800 cut-offs when the class is unknown);
  // capacity uses the Assets lever score. Turnover is deliberately not in the cross:
  // a land-heavy owner has low turnover with nothing idle, and pushing custom work at
  // that farm would be wrong.
  const intensityLevel = machInvestPerAcre === null ? null
    : pMachInv.peer ? (pMachInv.peer.status === "vuln" ? "heavy" : pMachInv.peer.status === "strong" ? "lean" : "typical")
    : machInvestPerAcre >= 800 ? "heavy" : machInvestPerAcre <= 500 ? "lean" : "typical";
  const capacityLevel = capacity.score === null ? null : capacity.score >= 55 ? "idle" : capacity.score < 35 ? "used" : "some";
  const READINGS = {
    "heavy|idle": { id:"overEquippedIdle", label:"Over-equipped and idle", assetMult:1.25, pushAssets:true,
      text:"More machinery per acre than peers, and it sits still for a meaningful part of the year. Asset monetization is the right move: custom field work, trucking, storage and facility leasing put capital you already own to work without buying anything." },
    "heavy|used": { id:"capitalHeavyWorking", label:"Capital-heavy but working", assetMult:0.9, pushAssets:false,
      text:"Heavy on machinery per acre, but the line is busy. The turnover gap, if there is one, comes from land or price rather than idle iron, so asset paths would compete with the core operation for the same weeks." },
    "lean|idle": { id:"leanIdle", label:"Lean but idle", assetMult:1.15, pushAssets:true,
      text:"A light machinery line with open weeks. Putting it to work is a low-cost opportunity, though a bigger service business may need equipment the farm does not yet own." },
    "lean|used": { id:"leanUsed", label:"Lean and fully used", assetMult:0.85, pushAssets:false,
      text:"Little machinery per acre and little of it idle. Any new path needs capital, so the Financial capital lever decides what is realistic here." },
  };
  const readingKey = intensityLevel && capacityLevel && intensityLevel !== "typical" && capacityLevel !== "some" ? `${intensityLevel}|${capacityLevel}` : null;
  const reading = readingKey ? { ...READINGS[readingKey], intensityLevel, capacityLevel }
    : intensityLevel && capacityLevel ? { id:"typical", label:"Typical for the class", assetMult:1.0, pushAssets:capacityLevel === "idle", intensityLevel, capacityLevel,
        text:"Machinery per acre and idle time both sit in the middle of the peer class. Asset paths rank on their own merits here; nothing about the asset base argues for or against them." }
    : null;
  const assetUtilization = {
    intensity: ratios.filter(r => r.group === "intensity"),
    turnover: ratios.filter(r => r.group === "turnover"),
    capacity,
    capacityRow: ratios.find(r => r.key === "idleCapacity"),
    reading,
    missing: [machInvestPerAcre === null && "machinery value", capacity.score === null && "capacity counts"].filter(Boolean),
  };

  return { hasData, hasAccrualData, oer, ipa, grpa, nrpa, nfi, nfifo, dscr, assetTurnover, sgr,
           hasNormInputs, opAssetTurnover, econTotalExpense, impliedLandCharge, laborEfficiency, laborProductivity, laborCostPerAcre,
           machCostPerAcre, machInvestPerAcre, landCostPctRevenue, revPerMachDollar, ownedShare, tenureClass, landValue, machineryValue, totalLabor, fte,
           currentRatio, workingCapital, wcToRevenue, debtToAsset, equityRatio,
           accrualGross, accrualOpex, effGross, opAssets, ratios, categories, peerClass, assetUtilization };
};

// Capacity counts live in Financial Analysis; Revenue Diversification's older
// location is read as a fallback so nothing already entered is lost.
const capacityAssetsOf = (fa, rdData) => ({ ...EMPTY_CAPACITY.assets, ...(((rdData||{}).capacity||{}).assets||{}), ...((fa||{}).capacity||{}) });
// The full ratio set for a farm, with the peer kind from the enterprise registry and
// the merged capacity counts. Prefer this over computeFARatios(fa.s3vals) whenever
// the whole fa object is at hand.
const faRatiosOf = (fa, rdData) => computeFARatios(((fa||{}).s3vals)||{}, { kind: peerKindOf(fa), capacity: capacityAssetsOf(fa, rdData) });

// The efficiency slice Adoption and Efficiency reads, from the same ratio engine.
// Statuses and benches come from the ratio rows, so peer bands and tenure
// normalization match Financial Analysis exactly.
const aeEfficiencyOf = (fa, rdData) => {
  const R = faRatiosOf(fa, rdData);
  if (!R.hasData) return null;
  const row = (k) => (R.ratios || []).find(r => r.key === k);
  const pick = (k, v) => { const r = row(k); return v === null || v === undefined ? null : { value: v, status: r?.status || "blank", bench: r?.bench || null }; };
  const landExcluded = R.opAssetTurnover !== null && R.landValue > 0;
  const band = R.laborEfficiency === null ? null : peerBand(R.laborEfficiency, "laborEfficiency", R.peerClass);
  const v = (k) => parseFloat((fa?.s3vals || {})[k]) || 0;
  const avgDebt = (v("beginLiab") + v("endLiab")) / ((v("beginLiab") > 0) + (v("endLiab") > 0) || 1);
  const out = {
    oer: pick("oer", R.oer),
    assetTurnover: landExcluded ? { ...pick("opAssetTurnover", R.opAssetTurnover), landExcluded: true } : R.assetTurnover === null ? null : { ...pick("assetTurnover", R.assetTurnover), landExcluded: false },
    machCostPerAcre: R.machCostPerAcre,
    labor: R.laborEfficiency === null ? null : { value: R.laborEfficiency, status: band?.status || "blank", bench: laborTargetFor(fa).basis },
    dscrNumerator: R.nfifo, debtService: v("interest") + v("principal"), workingCapital: R.workingCapital,
    borrowingRate: v("interest") > 0 && avgDebt > 0 ? Math.round((v("interest") / avgDebt) * 1000) / 10 : null,
    peerClassLabel: R.peerClass?.label || "general bands", tenureClass: R.tenureClass || null,
  };
  const scored = [out.oer, out.assetTurnover, out.labor].filter(r => r && r.status !== "blank");
  const rank = { vuln:0, watch:1, strong:2 };
  out.category = scored.length ? scored.reduce((w, r) => rank[r.status] < rank[w.status] ? r : w).status : null;
  return out;
};

// Revenue concentration. HHI is scale-free, so unlike a count of revenue sources it
// compares across any size of operation without a peer class. Its inverse, the
// effective number of revenue streams, is the form a farmer can read: five sources
// split 80/5/5/5/5 is 1.54 effective streams, barely more than a single enterprise.
const revenueHHI = (shares) => {
  const vals = (shares||[]).map(s=>parseFloat(s)||0).filter(v=>v>0);
  const tot = vals.reduce((a,b)=>a+b,0);
  if (tot <= 0 || vals.length === 0) return null;
  const hhi = vals.reduce((a,v)=>a+Math.pow(v/tot,2),0);
  return { hhi, effective: 1/hhi, count: vals.length, dominant: Math.max(...vals)/tot };
};
const enterpriseRevenueHHI = (fa) => revenueHHI(((((fa||{}).ent||{}).list)||[]).map(e=>e.revenue));

// Labor targets differ enormously by enterprise. The 10–11% figure in common use is
// a row-crop number; applied to an orchard it flags a well-run operation as failing.
const LABOR_TARGETS = {
  grain:0.11, forage:0.11, specialty:0.28, perennial:0.30,
  dairy:0.20, beef:0.15, swine:0.15, poultry:0.15,
  service:0.35, storage:0.15, land:0.05, other:0.15,
};
const laborTargetFor = (fa) => {
  const list = (((fa||{}).ent||{}).list)||[];
  if (!list.length) return { target:0.15, basis:"15% general target; add enterprises in Stage 3 to set one from your enterprise mix" };
  const t = Math.max(...list.map(e => LABOR_TARGETS[e.kind] ?? 0.15));
  const kind = list.find(e => (LABOR_TARGETS[e.kind] ?? 0.15) === t);
  const label = (FINANCIAL_ENT_KINDS.find(k => k[0] === (kind ? kind.kind : "other")) || FINANCIAL_ENT_KINDS[FINANCIAL_ENT_KINDS.length-1])[1];
  return { target:t, basis:`${Math.round(t*100)}% target, set by your ${label.toLowerCase()} enterprise` };
};

// Accounting profile helpers shared by the ratio deep dive and the overrides.
// Conversion is possible only with a balance sheet at both ends of the year.
const convReady = (ap) => { const p = ap||{}; if (p.basis === "accrual") return true; const c = p.conv||{}; return c[0] === "yes" && c[1] === "yes"; };
const basisConfidence = (ap) => {
  const p = ap||{};
  if (!p.basis) return { level:"Unknown", note:"Accounting basis not recorded in Stage 2." };
  if (p.basis === "accrual") return { level:"High", note:"Accrual figures already reflect when income was earned and costs incurred." };
  const dist = Object.values(p.distortions||{}).filter(v => v === "yes").length;
  if (convReady(p)) return { level:"Medium", note:"Cash basis, but two balance sheets make an accrual conversion possible." };
  if (dist >= 2) return { level:"Low", note:`Cash basis with ${dist} tax-timing distortions recorded and no balance sheets to correct them.` };
  return { level:"Medium", note:"Cash basis without a conversion path; treat profitability ratios as indicative." };
};

// ───────��─────────────────────────────────────────────────────────────────────
// FA STAGE 3 — Document upload & AI-assisted extraction (placeholder / demo)
// ─────────────────────────────────────────────────────────────────────────────
// This UI is fully built and clickable end-to-end, but the actual scan step below
// returns realistic MOCK data rather than calling a real extraction service. Real
// document scanning requires a server-side component: an uploaded file can never be
// sent directly to an AI model from client-side code without exposing an API key in
// the browser, which is a real security hole, not a style choice. Wiring this up for
// real means adding a Vercel serverless function that holds the API key server-side,
// calls the Anthropic API with the uploaded document, and returns structured fields —
// at which point the only change needed here is swapping runMockScan() for a real
// fetch() call. Everything else — the upload slots, the review-before-applying step,
// the field mapping — is already the real, final UI.
const MOCK_EXTRACTED_DATA = {
  gross:{val:"920000",src:"Schedule F, Line 11"}, opex:{val:"690000",src:"Schedule F, Line 33"},
  inputs:{val:"310000",src:"Schedule F, Lines 7–10"}, rent:{val:"145000",src:"Schedule F, Line 24"},
  depr:{val:"78000",src:"Schedule F, Line 16"}, interest:{val:"52000",src:"Schedule F, Line 21"},
  acres:{val:"1450",src:"Farm records"}, principal:{val:"61000",src:"Loan statement"},
  beginAssets:{val:"2850000",src:"Balance sheet — Jan 1"}, beginLiab:{val:"1240000",src:"Balance sheet — Jan 1"},
  endAssets:{val:"2960000",src:"Balance sheet — Dec 31"}, endLiab:{val:"1195000",src:"Balance sheet — Dec 31"},
  livingWithdrawals:{val:"68000",src:"Estimated from records"}, incomeTaxes:{val:"34000",src:"Tax return"},
  arBegin:{val:"18000",src:"Balance sheet — Jan 1"}, arEnd:{val:"27000",src:"Balance sheet — Dec 31"},
  cropInvBegin:{val:"145000",src:"Balance sheet — Jan 1"}, cropInvEnd:{val:"189000",src:"Balance sheet — Dec 31"},
  livestockInvBegin:{val:"0",src:"Balance sheet — Jan 1"}, livestockInvEnd:{val:"0",src:"Balance sheet — Dec 31"},
  feederInvBegin:{val:"0",src:"Balance sheet — Jan 1"}, feederInvEnd:{val:"0",src:"Balance sheet — Dec 31"},
  deferredRevBegin:{val:"12000",src:"Balance sheet — Jan 1"}, deferredRevEnd:{val:"8000",src:"Balance sheet — Dec 31"},
  apBegin:{val:"34000",src:"Balance sheet — Jan 1"}, apEnd:{val:"41000",src:"Balance sheet — Dec 31"},
  accrIntBegin:{val:"6200",src:"Balance sheet — Jan 1"}, accrIntEnd:{val:"7100",src:"Balance sheet — Dec 31"},
  otherAccrBegin:{val:"9000",src:"Balance sheet — Jan 1"}, otherAccrEnd:{val:"11500",src:"Balance sheet — Dec 31"},
  prepaidBegin:{val:"22000",src:"Balance sheet — Jan 1"}, prepaidEnd:{val:"28000",src:"Balance sheet — Dec 31"},
  growingCropBegin:{val:"0",src:"Balance sheet — Jan 1"}, growingCropEnd:{val:"0",src:"Balance sheet — Dec 31"},
  gainLossBreeding:{val:"0",src:"Schedule F / Form 4797"}, gainLossCapitalAssets:{val:"15000",src:"Form 4797"},
};
const EXTRACT_FIELD_GROUPS = [
  { label:"Financial data", keys:["gross","opex","inputs","rent","depr","interest","acres","principal"] },
  { label:"Balance sheet snapshot", keys:["beginAssets","beginLiab","endAssets","endLiab","livingWithdrawals","incomeTaxes"] },
  { label:"Accrual adjustments", keys:["arBegin","arEnd","cropInvBegin","cropInvEnd","livestockInvBegin","livestockInvEnd","feederInvBegin","feederInvEnd","deferredRevBegin","deferredRevEnd","apBegin","apEnd","accrIntBegin","accrIntEnd","otherAccrBegin","otherAccrEnd","prepaidBegin","prepaidEnd","growingCropBegin","growingCropEnd"] },
  { label:"One-time capital events", keys:["gainLossBreeding","gainLossCapitalAssets"] },
];

function DocumentScanUpload({ fa, setFA }) {
  const [files, setFiles] = useState({ schedF:null, beginBS:null, endBS:null });
  const [scanning, setScanning] = useState(false);
  const [extracted, setExtracted] = useState(null); // null | { fieldKey: { val, src } }
  const [edited, setEdited] = useState({});

  const setFile = (slot, f) => setFiles(s => ({ ...s, [slot]: f ? f.name : null }));
  const canScan = !!files.schedF;

  const runMockScan = () => {
    setScanning(true);
    setTimeout(() => { setExtracted(MOCK_EXTRACTED_DATA); setEdited({}); setScanning(false); }, 1400);
  };
  const editedVal = (key) => edited[key] !== undefined ? edited[key] : extracted?.[key]?.val ?? "";
  const applyExtracted = () => {
    if (!extracted) return;
    const patch = {};
    Object.keys(extracted).forEach(key => { patch[key] = edited[key] !== undefined ? edited[key] : extracted[key].val; });
    setFA(s => ({ ...s, s3vals: { ...s.s3vals, ...patch } }));
    setExtracted(null); setFiles({ schedF:null, beginBS:null, endBS:null });
  };

  const uploadSlot = (slot, label, sub) => (
    <label style={{ display:"block", border:`1.5px dashed ${files[slot]?T.dgreen:T.border}`, borderRadius:8, padding:"14px 16px", cursor:"pointer", background:files[slot]?T.greenL:T.bgAlt, textAlign:"center" }}>
      <input type="file" accept=".pdf,.jpg,.jpeg,.png" style={{ display:"none" }} onChange={e=>setFile(slot, e.target.files[0])} />
      <div style={{ fontSize:12.5, fontWeight:700, color:files[slot]?"#2F6E28":T.navy, marginBottom:2 }}>{label}</div>
      <div style={{ fontSize:11, color:files[slot]?"#2F6E28":T.fgS }}>{files[slot] || sub}</div>
    </label>
  );

  return (
    <div style={cardStyle({ borderTop:`4px solid ${T.blue}` })}>
      <div style={cardLblStyle()}><Apex color={T.blue} />Upload your documents (AI-assisted, demo)</div>
      <Flag type="warn">Demo mode — this scan step returns realistic placeholder values, not a real reading of your files. Live document scanning requires a backend extraction service (a server-side function holding an API key) that hasn't been connected yet. Everything else here — the upload flow, the review-before-applying step, the field mapping — is the real, final design.</Flag>
      {!extracted ? (
        <>
          <div style={{ fontSize:12.5, color:T.fgM, marginBottom:14, lineHeight:1.5 }}>Upload your Schedule F and, if you have them, your beginning- and end-of-year balance sheets. This can fill in every field below in one step instead of typing each one by hand.</div>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:12, marginBottom:16 }}>
            {uploadSlot("schedF","Schedule F","PDF or photo, required")}
            {uploadSlot("beginBS","Balance sheet — Jan 1","PDF or photo, optional")}
            {uploadSlot("endBS","Balance sheet — Dec 31","PDF or photo, optional")}
          </div>
          <button onClick={runMockScan} disabled={!canScan||scanning} style={{ ...btnStyle("primary"), opacity:(!canScan||scanning)?0.5:1, pointerEvents:(!canScan||scanning)?"none":"auto" }}>{scanning?"Scanning…":"Scan documents …"}</button>
        </>
      ) : (
        <>
          <div style={{ fontSize:12.5, color:T.fgM, marginBottom:14, lineHeight:1.5 }}>Review every extracted value before applying — edit anything that looks off. Nothing is written to your Financial Analysis data until you click Apply.</div>
          {EXTRACT_FIELD_GROUPS.map(group => (
            <div key={group.label} style={{ marginBottom:16 }}>
              <div style={{ fontSize:11, fontWeight:700, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:8 }}>{group.label}</div>
              <div style={{ display:"grid", gridTemplateColumns:"repeat(2,1fr)", gap:10 }}>
                {group.keys.map(key => extracted[key] && (
                  <div key={key} style={{ display:"flex", alignItems:"center", gap:8, background:T.bgAlt, borderRadius:6, padding:"8px 10px" }}>
                    <div style={{ flex:1 }}>
                      <div style={{ fontSize:10, color:T.fgS }}>{extracted[key].src}</div>
                      <input type="number" style={inputStyle({ fontSize:13, padding:"5px 7px", marginTop:2 })} value={editedVal(key)} onChange={e=>setEdited(s=>({...s,[key]:e.target.value}))} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <div style={{ display:"flex", gap:10 }}>
            <button onClick={()=>{setExtracted(null);setFiles({schedF:null,beginBS:null,endBS:null});}} style={btnStyle("outline")}>Start over</button>
            <button onClick={applyExtracted} style={btnStyle("primary")}>Apply these numbers →</button>
          </div>
        </>
      )}
    </div>
  );
}

const S3_LABELS = { gross:"Gross farm income", opex:"Operating expenses", inputs:"Input costs", rent:"Land rent", depr:"Depreciation", interest:"Interest", principal:"Principal payments", livingWithdrawals:"Family living", incomeTaxes:"Income taxes", currentAssets:"Current assets", currentLiab:"Current liabilities", beginAssets:"Beginning assets", beginLiab:"Beginning liabilities", endAssets:"Ending assets", endLiab:"Ending liabilities" };
const MAX_DOC_MB = 4;
// Raw bytes with metadata in headers: a base64 JSON body inflates the file by a third
// and runs into the 4.5 MB function body limit well before the advertised cap.
// The body is always sent as application/octet-stream because Vercel's Node runtime
// pre-reads the body and only hands it to the function as bytes for that type; a
// text/csv or application/pdf body arrives as undefined. The real type rides in a header.
const uploadFaDocument = async (file) => {
  if (file.size > MAX_DOC_MB * 1024 * 1024) return { error:`${file.name} is ${(file.size/1024/1024).toFixed(1)} MB. Files must be ${MAX_DOC_MB} MB or smaller.` };
  try {
    const response = await fetch(apiUrl("/api/upload-documents"), { method:"POST", credentials:"include", headers:{ "Content-Type": "application/octet-stream", "X-MFP-Content-Type": file.type || "application/octet-stream", "X-MFP-Filename": encodeURIComponent(file.name), "X-MFP-Record": recordId() }, body:file });
    const text = await response.text();
    let payload = null; try { payload = JSON.parse(text); } catch (e) { payload = null; }
    if (!response.ok || !payload?.pathname) {
      const reason = payload?.error || (response.status === 404 || /<!doctype html/i.test(text) ? "The upload service is not running on this server." : `Upload failed (HTTP ${response.status}).`);
      return { error:`${file.name}: ${reason}` };
    }
    return { doc:{ id:`doc-${Date.now()}-${file.name}`, ...payload, status:"Stored and ready for review" } };
  } catch (error) {
    console.error("[mfp] document upload failed", error);
    return { error:`${file.name}: could not reach the upload service. Check your connection and try again.` };
  }
};
const describeS3Source = (src) => { if (!src) return null; const [kind, ...rest] = String(src).split(":"); const name = rest.join(":"); return kind === "balance" ? `From balance sheet · ${name}` : kind === "budget" ? `From operating budget · ${name}` : `From ${name}`; };
// Lets the ratio page take a balance sheet straight from a CSV, reuse a document already
// stored in Stage 3, and lift the Stage 4 operating budget into the financial inputs.
function RatioRecordsImport({ fa, setFA, hidePicker }) {
  // The outcome of the last read lives in the farm record, not component state, so it is
  // still there after switching tabs, stages or reloading.
  const result = fa.s3import || null;
  const setResult = next => setFA(s => ({ ...s, s3import: next ? { ...next, at: new Date().toISOString() } : null }));
  const [busy, setBusy] = useState(null);
  const [storing, setStoring] = useState(false);
  const docs = (fa.documents || []).filter(d => /\.csv$/i.test(d.name || "") && d.pathname);
  const budgetLines = fa.budget?.annualLines || [];
  const budgetPatch = budgetLines.length ? budgetToS3(budgetLines) : {};
  const budgetName = fa.budget?.annualSource || "Stage 7 budget";
  const budgetApplied = fa.s3budgetApplied === budgetName;
  const useBudget = () => setFA(x => ({ ...applyToS3(x, budgetToS3(x.budget?.annualLines || []), `budget:${budgetName}`).state, s3budgetApplied:budgetName }));

  const stageSheet = (bs, label) => {
    setFA(x => ({ ...x, bsPending:pendingSheetOf(bs, label), bsDismissed:(x.bsDismissed || []).filter(n => n !== label) }));
    setResult({ type:"ok", name:label, text:`${label}: read as a balance sheet. Nothing has been applied yet; check the details in the review box and confirm to save it.` });
  };
  const readTx = (tx, label) => {
    if (tx.error) { setResult({ type:"warn", name:label, text:`${label}: ${tx.error}` }); return; }
    const bs = parseBalanceSheet(tx);
    if (bs) { stageSheet(bs, label); return; }
    const summary = summarizeTransactions(tx);
    if (summary.layout === "budget") {
      setFA(x => ({ ...x, bsPending:{ kind:"budget", name:tx.name, patch:budgetToS3(summary.lines), inflow:summary.inflow, outflow:summary.outflow } }));
      setResult({ type:"ok", name:label, text:`${label}: read as an operating budget (income ${fmt$(summary.inflow)}, expenses ${fmt$(summary.outflow)}). Confirm in the review box to sort it into the Financial inputs tab.` });
      return;
    }
    setResult({ type:"warn", name:label, text:`${label}: could not be read as a balance sheet. It needs line items with asset and liability labels and a value column; columns found were ${tx.headers.length ? tx.headers.map(h => `“${h}”`).join(", ") : "empty"}.` });
  };
  const onUpload = async e => {
    const file = e.target.files?.[0]; e.target.value = ""; if (!file) return;
    setStoring(true);
    const text = await file.text().catch(() => null);
    if (text === null) { setResult({ type:"warn", name:file.name, text:`${file.name} could not be read. Try exporting it again as CSV.` }); setStoring(false); return; }
    readTx(readFinancialCsv(text, file.name), file.name);
    // Keep the file with the analysis as well, so it shows up under stored documents and
    // can be re-read later instead of vanishing once the figures are applied.
    const stored = await uploadFaDocument(file);
    if (stored.doc) {
      setFA(s => ({ ...s, documents:[...(s.documents || []).filter(d => d.name !== file.name || !d.pathname), { ...stored.doc, status:"Read into the ratio deep dive" }] }));
    } else {
      setFA(s => s.s3import ? { ...s, s3import:{ ...s.s3import, storage:`Figures applied, but the file itself was not kept: ${stored.error}` } } : s);
    }
    setStoring(false);
  };
  const useStored = async doc => {
    setBusy(doc.id); setResult(null);
    try {
      const response = await fetch(`${apiUrl("/api/document-content")}?pathname=${encodeURIComponent(doc.pathname)}`, { credentials:"include", headers:{ "X-MFP-Record": recordId() } });
      const payload = await response.json().catch(() => null);
      if (!response.ok || typeof payload?.text !== "string") throw new Error(payload?.error || `Could not read ${doc.name} from storage.`);
      readTx(readFinancialCsv(payload.text, doc.name), doc.name);
    } catch (error) {
      setResult({ type:"warn", name:doc.name, text:error.message || `Could not read ${doc.name} from storage.` });
    }
    setBusy(null);
  };
  const budgetSummary = Object.entries(budgetPatch).map(([k, v]) => `${S3_LABELS[k] || k} ${fmt$(Number(v))}`).join(" · ");
  return (
    <div style={cardStyle({ borderTop:`4px solid ${T.blue}` })}>
      <div style={cardLblStyle()}>Bring in your records</div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
        <div>
          <label style={labelStyle}>Upload a balance sheet</label>
          <span style={{ fontSize:11, color:T.fgS, marginBottom:6, display:"block", fontStyle:"italic" }}>CSV from your lender or spreadsheet. One value column is applied as the end-of-year snapshot; two columns fill beginning and end of year.</span>
          <input type="file" accept=".csv,text/csv,text/plain" onChange={onUpload} disabled={storing} aria-describedby="ratio-upload-status" style={{ width:"100%", padding:10, border:`1px dashed ${T.blue}`, borderRadius:8, background:T.blueL }} />
          <div id="ratio-upload-status" style={{ marginTop:6, fontSize:12, color:storing ? T.fgS : result?.name ? T.dgreen : T.fgS, fontWeight:result?.name ? 600 : 400 }}>
            {storing ? "Reading and storing…" : result?.name ? <>{result.type === "ok" ? "Read" : "Could not read"} <span style={{ fontWeight:700 }}>{result.name}</span>{result.at ? ` · ${new Date(result.at).toLocaleDateString()}` : ""}</> : "You review what was read before anything is applied; the file is also kept under stored documents."}
          </div>
        </div>
        <div>
          <label style={labelStyle}>Use a stored document</label>
          <span style={{ fontSize:11, color:T.fgS, marginBottom:6, display:"block", fontStyle:"italic" }}>CSV files uploaded in Stage 4 are kept with this analysis and can be read into the ratio inputs here.</span>
          {docs.length === 0 ? <div style={{ fontSize:12.5, color:T.fgM, background:T.bgAlt, borderRadius:8, padding:"10px 12px" }}>No stored CSV documents yet. A balance sheet uploaded on the left is kept here once it has been read, as are CSVs added in Stage 4.</div>
            : docs.map(doc => <div key={doc.id} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:10, padding:"8px 0", borderBottom:`1px solid ${T.div}` }}><div style={{ minWidth:0 }}><div style={{ fontSize:12.5, fontWeight:600, color:T.navy, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{doc.name}</div><div style={{ fontSize:11, color:T.fgS }}>{Math.max(1, Math.round((doc.size || 0) / 1024))} KB</div></div><button type="button" onClick={() => useStored(doc)} disabled={busy === doc.id} style={{ ...btnStyle("outline"), fontSize:11.5, padding:"6px 12px", whiteSpace:"nowrap" }}>{busy === doc.id ? "Reading…" : "Read into ratios"}</button></div>)}
        </div>
      </div>
      <div style={{ marginTop:14, background:T.bgAlt, borderRadius:8, padding:"10px 12px", fontSize:12.5, color:T.fgM, lineHeight:1.5 }}>
        {budgetLines.length ? <><strong style={{ color:T.navy }}>Operating budget ({budgetName}).</strong> {budgetSummary}. Principal, family living and income taxes are kept out of operating expenses. <button type="button" onClick={useBudget} style={{ ...btnStyle("outline"), fontSize:11.5, padding:"5px 12px", marginLeft:6 }}>{budgetApplied ? "Apply again" : "Use these in Financial inputs"}</button></> : <><strong style={{ color:T.navy }}>Operating budget.</strong> Import a budget in Stage 5 (or Stage 4) and its income and expense lines will fill the Financial inputs tab here.</>}
      </div>
      {!hidePicker && <div style={{ marginTop:14 }}><StoredSheetPicker fa={fa} setFA={setFA} /></div>}
      {result && <div style={{ marginTop:12 }}><Flag type={result.type === "ok" ? "info" : "warn"}>{result.text}{result.storage && <div style={{ marginTop:6 }}>{result.storage}</div>}</Flag></div>}
    </div>
  );
}

const SHEET_FIELDS = [["totalAssets", "Total assets"], ["totalLiab", "Total liabilities"], ["currentAssets", "Current assets"], ["currentLiab", "Current liabilities"]];
// Shows a new extraction with its claimed source before anything is committed.
function SheetReview({ fa, setFA }) {
  const p = fa.bsPending; if (!p) return null;
  const setP = patch => setFA(s => ({ ...s, bsPending:{ ...s.bsPending, ...patch } }));
  const setDate = (k, val) => setP({ dates:{ ...p.dates, [k]:val } });
  const discard = () => setFA(s => ({ ...s, bsPending:null, bsDismissed:[...new Set([...(s.bsDismissed || []), s.bsPending?.name])] }));
  const ready = pendingReady(p);
  const snapRows = (sn, key) => sn ? <div key={key} style={{ fontSize:12, color:T.fgM, lineHeight:1.6 }}>{SHEET_FIELDS.map(([k, label]) => sn[k] ? `${label} ${fmt$(sn[k])}` : null).filter(Boolean).join(" · ") || "No totals found"}{Object.keys(sn.items || {}).length ? ` · ${Object.keys(sn.items).length} accrual line items` : ""}</div> : null;
  const dateField = (k, label) => <label key={k} style={{ display:"block", minWidth:190 }}><span style={{ ...labelStyle, display:"block" }}>{label}</span><input type="date" value={p.dates[k] || ""} onChange={e => setDate(k, e.target.value)} style={inputStyle()} /></label>;
  return (
    <div role="region" aria-label="Review before saving" style={cardStyle({ borderTop:`4px solid ${T.amber || T.blue}`, marginBottom:16 })}>
      <div style={cardLblStyle()}>Review before saving</div>
      <div style={{ fontSize:13, color:T.navy, fontWeight:600, marginBottom:4 }}>Source claimed: {p.name}{p.kind === "balance" && p.bs.columns?.length ? ` · columns ${p.bs.columns.map(c => `“${c}”`).join(", ")}` : ""}</div>
      {p.kind === "budget" ? <div style={{ fontSize:12, color:T.fgM, lineHeight:1.6, marginBottom:12 }}>Read as an operating budget: income {fmt$(p.inflow)}, expenses {fmt$(p.outflow)}. Sorted into: {Object.entries(p.patch).map(([k, v]) => `${S3_LABELS[k] || k} ${fmt$(Number(v))}`).join(" · ")}.</div>
        : <>
          <div style={{ marginBottom:12 }}>
            {p.bs.twoColumn ? <><div style={{ fontSize:12, fontWeight:700, color:T.navy }}>Beginning column</div>{snapRows(p.bs.begin, "b")}<div style={{ fontSize:12, fontWeight:700, color:T.navy, marginTop:6 }}>Ending column</div>{snapRows(p.bs.end, "e")}</> : snapRows(p.bs.single, "s")}
          </div>
          <div style={{ display:"flex", gap:16, flexWrap:"wrap", marginBottom:12 }}>
            {p.bs.twoColumn ? <>{dateField("begin", "Beginning statement date")}{dateField("end", "Ending statement date")}</> : <>{dateField("single", "Statement date")}<div><span style={{ ...labelStyle, display:"block" }}>Use it as</span><div style={{ display:"flex", gap:8 }}>{[["begin", "Beginning of year"], ["end", "End of year"]].map(([val, label]) => <button key={val} type="button" onClick={() => setP({ role:val })} aria-pressed={p.role === val} style={{ ...btnStyle(p.role === val ? "primary" : "outline"), fontSize:12, padding:"8px 14px" }}>{label}</button>)}</div></div></>}
          </div>
          {!ready && <div style={{ fontSize:12, color:T.fgS, marginBottom:10 }}>Enter the date shown on the statement. It is how we tell which statement is the beginning and which is the end.</div>}
        </>}
      <div style={{ display:"flex", gap:10 }}>
        <button type="button" onClick={discard} style={btnStyle("outline")}>Discard</button>
        <button type="button" disabled={!ready} onClick={() => setFA(commitPending)} style={{ ...btnStyle("primary"), opacity:ready ? 1 : 0.5 }}>Confirm and save</button>
      </div>
    </div>
  );
}
// Choose which stored balance sheet fills the beginning and which fills the ending values.
// Choosing populates the fields; they stay editable afterwards.
function StoredSheetPicker({ fa, setFA, withUpload }) {
  const store = fa.bsStore || [], pick = fa.bsPick || {};
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const choose = (k, id) => setFA(s => applySheetPick({ ...s, bsPick:{ ...(s.bsPick || {}), [k]:id, auto:false } }));
  const onFile = async e => { const file = e.target.files?.[0]; e.target.value = ""; if (!file) return; setBusy(true); setMsg(await intakeSheetFile(file, setFA)); setBusy(false); };
  const select = (k, label) => <label style={{ display:"block", flex:"1 1 220px" }}><span style={{ ...labelStyle, display:"block" }}>{label}</span><select value={pick[k] || ""} onChange={e => e.target.value && choose(k, e.target.value)} style={{ ...inputStyle(), width:"100%" }}><option value="">Choose a stored statement…</option>{sortedSheets(store).map(x => <option key={x.id} value={x.id}>{sheetLabel(x)}</option>)}</select></label>;
  return (
    <div>
      <div style={{ fontSize:12.5, fontWeight:700, color:T.navy, marginBottom:4 }}>Stored balance sheets</div>
      {store.length === 0 ? <div style={{ fontSize:12.5, color:T.fgM, lineHeight:1.5 }}>None stored yet. Balance sheets you upload are kept here so the snapshot, financial inputs and accrual lines can all draw on them.</div>
        : <>
          <div style={{ fontSize:12, color:T.fgM, lineHeight:1.5, marginBottom:10 }}>{store.length >= 2 ? (pick.auto ? "The earliest statement was chosen as the beginning and the latest as the ending. Change either one below." : "Choose which statement fills each side. Fields stay editable.") : "Only one statement is stored. Choose where it belongs, or add the other one."}</div>
          <div style={{ display:"flex", gap:14, flexWrap:"wrap" }}>{select("begin", "Beginning balances from")}{select("end", "Ending balances from")}</div>
        </>}
      {withUpload && store.length < 2 && <div style={{ marginTop:12, padding:12, border:`1px dashed ${T.blue}`, borderRadius:8, background:T.blueL }}>
        <label style={{ ...labelStyle, display:"block" }}>Add the missing balance sheet</label>
        <span style={{ fontSize:11, color:T.fgS, display:"block", marginBottom:6, fontStyle:"italic" }}>Accrual adjustments compare a beginning and an ending balance sheet. Upload the other one here as a CSV; it joins the stored set and you can then select it.</span>
        <input type="file" accept=".csv,text/csv,text/plain" onChange={onFile} disabled={busy} />
        {msg && <div style={{ marginTop:8 }}><Flag type={msg.type === "ok" ? "info" : "warn"}>{msg.text}</Flag></div>}
      </div>}
    </div>
  );
}
// Manual entry is never a dead end: this sends the farmer to the Records stage and the
// "Back" banner there returns to the same tab.
function UploadInstead({ setFA, tab }) {
  return <div style={{ marginBottom:14, display:"flex", alignItems:"center", gap:10, flexWrap:"wrap" }}><button type="button" onClick={() => setFA(s => openRecords(s, null))} style={{ ...btnStyle("outline"), fontSize:12, padding:"7px 14px" }}>Upload in Records instead</button><span style={{ fontSize:12, color:T.fgS }}>Skip typing: upload your statements in the Records section and these fields fill in for you to review.</span></div>;
}

const RATIO_PAGES = [
  { key:"scorecard", label:"Ratio scorecard", title:"Ratio scorecard", sub:"Your ratios, calculated from the figures confirmed in the sections below. Open any section to upload or update its information." },
  { key:"balance", label:"Balance sheet snapshot", title:"Balance sheet snapshot", sub:"Confirm the beginning and end-of-year balance sheet figures read from your records, then save them." },
  { key:"inputs", label:"Financial inputs & accrual", title:"Financial inputs & accrual", sub:"Confirm income, expenses and the accrual adjustments that turn cash figures into true farm income." },
  { key:"asset", label:"Asset utilization", title:"Asset utilization", sub:"Confirm how hard your land, machinery and livestock work, measured separately because they must not be averaged together." },
  { key:"comparable", label:"Comparability inputs", title:"What makes your ratios comparable", sub:"Confirm the land, machinery, labor and expense figures that separate performance from balance sheet structure." },
];
function ratioPageIndex(fa) { return Math.max(0, RATIO_PAGES.findIndex(p => p.key === (fa.ratioPage || "scorecard"))); }
function FA3({ fa, setFA }) {
  const s3 = fa.s3vals;
  const src = fa.s3src || {};
  const v = id => s3[id]||""; const sv = (id,val) => setFA(s=>{ const nextSrc = { ...(s.s3src||{}) }; delete nextSrc[id]; return {...s,s3vals:{...s.s3vals,[id]:val}, s3src:nextSrc}; });
  const fieldNote = id => { const from = describeS3Source(src[id]); if (from) return <span style={{ fontSize:10.5, color:T.dgreen, display:"block", marginTop:4, fontWeight:600 }}>{from}</span>; if (v(id) && v(id) === GENERIC_FARM_FINANCIALS[id]) return <span style={{ fontSize:10.5, color:T.fgS, display:"block", marginTop:4, fontStyle:"italic" }}>Example value — replace with your own or import a record above</span>; return null; };
  const R = faRatiosOf(fa);
  const { hasData, hasAccrualData, nfi, nfifo, oer, dscr, assetTurnover, sgr, ratios: RATIOS, peerClass, assetUtilization: AU } = R;
  const [showAccrual, setShowAccrual] = useState(hasAccrualData || fa.returnTo?.tab === "inputs");
  const [tierTab, setTierTab] = useState(1);
  const ratioTab = fa.ratioPage || "scorecard";
  const setRatioTab = key => setFA(s => ({ ...s, ratioPage:key }));
  useEffect(() => { if (fa.returnTo) setFA(s => ({ ...s, ratioPage:s.returnTo?.tab || s.ratioPage || "scorecard", returnTo:null })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Statements uploaded in the Records stage are read once and staged for review.
  useEffect(() => {
    if (fa.bsPending) return;
    const next = (fa.documents || []).find(d => /\.csv$/i.test(d.name || "") && d.pathname && !(fa.docsScanned || []).includes(d.pathname));
    if (!next) return;
    let live = true;
    (async () => {
      let bs = null;
      try {
        const r = await fetch(`${apiUrl("/api/document-content")}?pathname=${encodeURIComponent(next.pathname)}`, { credentials:"include", headers:{ "X-MFP-Record": recordId() } });
        const payload = await r.json().catch(() => null);
        if (r.ok && typeof payload?.text === "string") { const tx = readFinancialCsv(payload.text, next.name); if (!tx.error) bs = parseBalanceSheet(tx); }
      } catch (e) { bs = null; }
      if (!live) return;
      setFA(s => {
        const skip = !bs || s.bsPending || (s.bsStore || []).some(x => x.doc === next.name) || (s.bsDismissed || []).includes(next.name);
        return { ...s, docsScanned:[...(s.docsScanned || []), next.pathname], bsPending: skip ? s.bsPending : pendingSheetOf(bs, next.name) };
      });
    })();
    return () => { live = false; };
  }, [fa.documents, fa.docsScanned, fa.bsPending, setFA]);
  const entList = ((fa.ent||{}).list)||[];
  const entKinds = [...new Set(entList.map(e => (FINANCIAL_ENT_KINDS.find(k => k[0] === e.kind) || [])[1]).filter(Boolean))];
  const peerClassKnown = peerClass.known;
  const capA = capacityAssetsOf(fa);
  const setCapA = (key, value) => setFA(s => ({ ...s, capacity:{ ...(s.capacity||{}), [key]:value } }));
  const coreRatios = RATIOS.filter(r => !r.group);
  const UTIL_GROUPS = [
    ["intensity", "Intensity", "How much capital sits under each acre. Tier 2: a dairy and a row-crop farm have different sane figures, so these read against your peer class."],
    ["turnover", "Turnover", "How hard that capital works. Tier 3: the denominator is structural, so land is excluded and the figure is read within tenure."],
    ["capacity", "Capacity", "How many weeks it sits still. Tier 1: idle weeks are idle weeks on any farm. This row is informational and does not move the Efficiency roll-up."],
  ];
  const conf = basisConfidence(fa.accounting);
  // Needed to make ratios comparable across farms. These separate performance from
  // balance sheet structure, which is what a fixed benchmark cannot do.
  const NORM_INPUTS = [
    {id:"landValue",label:"Market value of owned farmland",sub:"The land portion of your total assets. Enter 0 if you rent everything.",pre:"$"},
    {id:"machineryValue",label:"Market value of machinery and equipment",sub:"What the line would sell for, not book value",pre:"$"},
    {id:"laborCost",label:"Hired labor cost",sub:"Wages, payroll taxes and benefits for everyone you pay",pre:"$"},
    {id:"ownerLaborValue",label:"Value of unpaid operator and family labor",sub:"What you would have to pay someone to do the work you and your family do unpaid",pre:"$"},
    {id:"fte",label:"Full-time equivalent workers",sub:"Including yourself. Two half-time people count as one."},
    {id:"repairs",label:"Machinery repairs and parts",sub:"Schedule F line 25",pre:"$"},
    {id:"fuelOil",label:"Fuel and oil",sub:"Schedule F line 17",pre:"$"},
  ];
  const INPUTS = [{id:"gross",label:"Gross farm income",sub:"Total farm revenue for the year",pre:"$"},{id:"opex",label:"Total operating expenses",sub:"Cash operating costs, before depreciation and interest",pre:"$"},{id:"inputs",label:"Input costs (seed, fert, chem, fuel)",sub:"Estimate if not tracked separately",pre:"$"},{id:"rent",label:"Land rent paid",sub:"Cash rent paid to landlords",pre:"$"},{id:"depr",label:"Depreciation",sub:"From your tax return or accountant",pre:"$"},{id:"interest",label:"Interest paid",sub:"From loan statements",pre:"$"},{id:"acres",label:"Total acres farmed",sub:"Owned + rented",suf:"ac"},{id:"principal",label:"Annual principal payments",sub:"From loan statements",pre:"$"}];
  const BS_INPUTS = [{id:"currentAssets",label:"Current farm assets",sub:"Cash, receivables, inventory, prepaid, anything convertible within 12 months",pre:"$"},{id:"currentLiab",label:"Current farm liabilities",sub:"Operating line, payables, accrued interest, principal due within 12 months",pre:"$"},{id:"beginAssets",label:"Beginning-of-year total farm assets",sub:"From your lender's balance sheet or net worth statement",pre:"$"},{id:"beginLiab",label:"Beginning-of-year total farm liabilities",sub:"Loan balances as of January 1",pre:"$"},{id:"endAssets",label:"End-of-year total farm assets",sub:"From your lender's balance sheet or net worth statement",pre:"$"},{id:"endLiab",label:"End-of-year total farm liabilities",sub:"Loan balances as of December 31",pre:"$"},{id:"livingWithdrawals",label:"Family living withdrawals",sub:"Cash taken out for household expenses",pre:"$"},{id:"incomeTaxes",label:"Income taxes paid",sub:"From your tax return or accountant",pre:"$"}];
  const ACCRUAL_ITEMS = [
    {key:"ar",label:"Accounts/notes receivable",hint:"Sales made but not yet paid",sign:"+"},
    {key:"cropInv",label:"Raised crop inventory held for sale",hint:"Grain in the bin is earned value, even unsold",sign:"+"},
    {key:"livestockInv",label:"Raised market livestock inventory",hint:"Value of market animals on hand at year-end",sign:"+"},
    {key:"feederInv",label:"Purchased feeder livestock / feed for resale",hint:"Purchased-for-resale items follow the same rule",sign:"+"},
    {key:"deferredRev",label:"Deferred / unearned revenue",hint:"Cash received for next year's product",sign:"−"},
    {key:"ap",label:"Accounts payable",hint:"Bills incurred but unpaid",sign:"+"},
    {key:"accrInt",label:"Accrued interest payable",hint:"Interest owed but not yet paid",sign:"+"},
    {key:"otherAccr",label:"Other accrued expenses",hint:"Wages, property taxes owed but unpaid",sign:"+"},
    {key:"prepaid",label:"Prepaid expenses",hint:"Seed, chemicals, rent paid ahead",sign:"−"},
    {key:"growingCrop",label:"Investment in growing crops",hint:"Input costs on an unharvested crop, capitalized until harvest",sign:"−"},
  ];
  return (
    <div>
      <Head eyebrow={`Financial Analysis · Stage 5 · Page ${RATIO_PAGES.findIndex(p=>p.key===ratioTab)+1} of ${RATIO_PAGES.length}`} title={RATIO_PAGES.find(p=>p.key===ratioTab)?.title || "Ratio deep dive"} sub={RATIO_PAGES.find(p=>p.key===ratioTab)?.sub} showFinancialVisual={false} /><div style={{ borderBottom:`1px solid ${T.border}`, marginBottom:20, paddingBottom:12 }}><button type="button" onClick={()=>setRatioTab("scorecard")} style={{ ...btnStyle(ratioTab==="scorecard"?"primary":"outline"), borderRadius:8 }}>1. Ratio scorecard</button><div style={{ marginTop:12, marginLeft:18, paddingLeft:14, borderLeft:`2px solid ${T.border}` }}><div style={{ fontSize:11, fontWeight:700, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:8 }}>Upload or update the information behind your ratios</div><div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>{RATIO_PAGES.filter(pg=>pg.key!=="scorecard").map((pg,i)=><button key={pg.key} type="button" onClick={()=>setRatioTab(pg.key)} style={{ ...btnStyle(ratioTab===pg.key?"primary":"outline"), borderRadius:8 }}>{"1."+(i+1)} {pg.label}</button>)}</div></div></div>
      {ratioTab!=="scorecard" && <SheetReview fa={fa} setFA={setFA} />}
      {ratioTab!=="scorecard" && <RatioRecordsImport fa={fa} setFA={setFA} hidePicker={ratioTab==="inputs" && showAccrual} />}
          <div style={{ display:ratioTab==="inputs"?"block":"none" }}>{/* financial inputs and accrual adjustments */}<div style={cardStyle()}>
        <div style={cardLblStyle()}>Financial data</div>
        <UploadInstead setFA={setFA} tab="inputs" />
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
          {INPUTS.map(f => (
            <div key={f.id}>
              <label style={labelStyle}>{f.label}</label>
              <span style={{ fontSize:11, color:T.fgS, marginBottom:6, display:"block", fontStyle:"italic" }}>{f.sub}</span>
              <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                {f.pre && <span style={{ fontSize:13, color:T.fgS }}>{f.pre}</span>}
                <input type="number" style={inputStyle()} placeholder="Enter value" value={v(f.id)} onChange={e=>sv(f.id,e.target.value)} />
                {f.suf && <span style={{ fontSize:13, color:T.fgS }}>{f.suf}</span>}
              </div>
              {fieldNote(f.id)}
            </div>
          ))}
        </div>
      </div>
      </div><div style={{ ...cardStyle(), display:ratioTab==="balance"?"block":"none" }}>
        <div style={cardLblStyle()}>Balance sheet snapshot</div>
        <UploadInstead setFA={setFA} tab="balance" />
        <div style={{ fontSize:12, color:T.fgM, marginBottom:14, lineHeight:1.5 }}>Not on Schedule F — these come from a beginning- and end-of-year net worth statement, typically already on file with your lender. They unlock two additional ratios: sustainable growth rate and asset turnover.</div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
          {BS_INPUTS.map(f => (
            <div key={f.id}>
              <label style={labelStyle}>{f.label}</label>
              <span style={{ fontSize:11, color:T.fgS, marginBottom:6, display:"block", fontStyle:"italic" }}>{f.sub}</span>
              <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                {f.pre && <span style={{ fontSize:13, color:T.fgS }}>{f.pre}</span>}
                <input type="number" style={inputStyle()} placeholder="Enter value" value={v(f.id)} onChange={e=>sv(f.id,e.target.value)} />
              </div>
              {fieldNote(f.id)}
            </div>
          ))}
        </div>
      </div>
      <div style={{ ...cardStyle({ borderTop:`4px solid ${T.blue}` }), display:ratioTab==="comparable"?"block":"none" }}>
        <div style={cardLblStyle()}>What makes your ratios comparable to another farm</div>
        <div style={{ fontSize:12.5, color:T.fgM, marginBottom:4, lineHeight:1.55 }}>
          Two operations with identical crops, yields and management can show an operating expense ratio of 67% or 98% depending on whether they own their ground or rent it. Neither is better run. Any benchmark that compares both against the same threshold is measuring balance sheet structure and calling it performance.
        </div>
        <div style={{ fontSize:12.5, color:T.fgM, marginBottom:16, lineHeight:1.55 }}>
          These figures separate performance from structure. Land value and unpaid labor unlock the two normalized measures; labor cost and FTEs are the only financial measures of human capital in the standard set.
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
          {NORM_INPUTS.map(f => (
            <div key={f.id}>
              <label style={labelStyle}>{f.label}</label>
              <span style={{ fontSize:11, color:T.fgS, marginBottom:6, display:"block", fontStyle:"italic" }}>{f.sub}</span>
              <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                {f.pre && <span style={{ fontSize:13, color:T.fgS }}>{f.pre}</span>}
                <input type="number" style={inputStyle()} placeholder="Enter value" value={v(f.id)} onChange={e=>sv(f.id,e.target.value)} />
              </div>
              {fieldNote(f.id)}
            </div>
          ))}
        </div>
        {hasData && R.hasNormInputs && (
          <div style={{ marginTop:16, background:T.bgAlt, borderRadius:8, padding:"13px 16px" }}>
            <div style={{ fontSize:10.5, letterSpacing:"0.13em", textTransform:"uppercase", color:T.fgS, marginBottom:10 }}>Your comparison class</div>
            <div style={{ fontSize:13, fontWeight:700, color:T.navy, marginBottom:10 }}>{peerClass.label}<span style={{ fontWeight:500, color:T.fgS }}> · {peerClass.n.toLocaleString()} farms in class{peerClass.scaleLabel ? ` · ${peerClass.scaleLabel}` : ""}</span></div>
            <div style={{ display:"flex", gap:26, flexWrap:"wrap" }}>
              {[["Tenure", R.tenureClass || "—"],
                ["Enterprise type", entKinds.length ? entKinds.join(", ") : "not recorded"],
                ["Land as share of assets", R.ownedShare===null?"—":Math.round(R.ownedShare)+"%"],
                ["Asset turnover · raw", R.assetTurnover===null?"—":Math.round(R.assetTurnover)+"%"],
                ["Asset turnover · land excluded", R.opAssetTurnover===null?"—":Math.round(R.opAssetTurnover)+"%"],
                ["Economic total expense", R.econTotalExpense===null?"—":R.econTotalExpense.toFixed(2)],
                ["Labor efficiency", R.laborEfficiency===null?"—":R.laborEfficiency.toFixed(1)+"%"],
                ["Revenue per FTE", R.laborProductivity===null?"—":fmt$(R.laborProductivity)]].map(([l,val],k)=>(
                <div key={k}><div style={{ fontSize:11, color:T.fgS, marginBottom:3 }}>{l}</div>
                <div style={{ fontSize:17, fontWeight:600, color:T.navy, textTransform:k===0?"capitalize":"none" }}>{val}</div></div>
              ))}
            </div>
            <p style={{ fontSize:12, color:T.fgM, margin:"11px 0 0", lineHeight:1.6 }}>
              Operating asset turnover strips land out, so it compares directly against a farm with the opposite tenure. Economic total expense charges owned land at {Math.round(FA_LAND_CAP_RATE*100)}% and your own unpaid labor at market; below 1.00 is a true economic profit, and most farms sit above it.
              {R.laborEfficiency!==null && ` Labor target for your enterprise mix: ${laborTargetFor(fa).basis}.`}
            </p>
            <p style={{ fontSize:11.5, color:T.fgS, margin:"8px 0 0", lineHeight:1.6 }}>
              Peer classes are calibrated to the {SURVEY.source}: liquidity, leverage, expense and turnover shares of the generated classes are held near the survey&apos;s, and the lines under each benchmark quote the survey directly.
            </p>
          </div>
        )}
      </div>
      <div style={{ ...cardStyle({ borderTop:`4px solid ${T.dgreen}` }), display:ratioTab==="asset"?"block":"none" }}>
        <div style={cardLblStyle()}>Asset utilization</div>
        <div style={{ fontSize:12.5, color:T.fgM, marginBottom:14, lineHeight:1.55 }}>
          Three questions that must not be averaged into one. <b>Intensity</b>: how much capital sits under each acre. <b>Turnover</b>: how hard it works. <b>Capacity</b>: how many weeks it sits still. The intensity and turnover rows come from the figures above; capacity needs the counts below, which are shared with the Revenue Diversification Assets lever.
        </div>
        <div style={{ display:"flex", gap:10, flexWrap:"wrap", marginBottom:6 }}>
          {[["hasStorableCrop","We grow a storable crop (grain, beans, hay)"],["ownsTrucks","We own trucks or trailers"]].map(([k,label]) => { const on = capA[k] !== false; return <label key={k} style={{ display:"flex", alignItems:"center", gap:8, fontSize:12.5, color:T.navy, cursor:"pointer", padding:"8px 12px", border:`1px solid ${T.border}`, borderRadius:8, background:on?T.greenL:"#fff" }}><input type="checkbox" checked={on} onChange={e=>setCapA(k,e.target.checked)} />{label}</label>; })}
        </div>
        {capA.hasStorableCrop !== false && (
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(240px,1fr))", gap:"0 16px" }}>
            <CountField label="How many bushels of on-farm storage do you have?" unit="bu" value={capA.storageCapacityBu ?? null} onChange={v=>setCapA("storageCapacityBu",v)} />
            <CountField label="In a typical year, how many bushels do you produce?" unit="bu" value={capA.typicalProductionBu ?? null} onChange={v=>setCapA("typicalProductionBu",v)} />
          </div>
        )}
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(240px,1fr))", gap:"0 16px" }}>
          <CountField label="In a typical year, how many weeks is your main equipment set not in use?" unit="weeks" max={52} value={capA.equipmentIdleWeeks ?? null} onChange={v=>setCapA("equipmentIdleWeeks",v)} />
          <CountField label="How many acres are marginal, idle, or in a low-return use?" unit="acres" hint={parseFloat(s3.acres) > 0 ? `Compared against the ${Math.round(parseFloat(s3.acres)).toLocaleString()} total acres entered above.` : "Needs total acres in the Financial inputs tab; until then this question is excluded, not scored zero."} value={capA.marginalAcres ?? null} onChange={v=>setCapA("marginalAcres",v)} />
          <CountField label="Roughly how many square feet of building space is not in active use?" unit="sq ft" value={capA.unusedBuildingSqFt ?? null} onChange={v=>setCapA("unusedBuildingSqFt",v)} />
          {capA.ownsTrucks !== false && <CountField label="How many weeks a year are your trucks not hauling?" unit="weeks" max={52} value={capA.truckIdleWeeks ?? null} onChange={v=>setCapA("truckIdleWeeks",v)} />}
        </div>
        {hasData && (
          <div style={{ marginTop:16, display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(220px,1fr))", gap:12 }}>
            {UTIL_GROUPS.map(([g, label, desc]) => {
              const rows = RATIOS.filter(r => r.group === g);
              return (
                <div key={g} style={{ border:`1px solid ${T.border}`, borderRadius:8, overflow:"hidden" }}>
                  <div style={{ padding:"8px 12px", background:T.bgAlt }}><div style={{ fontSize:11, fontWeight:700, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.06em" }}>{label}</div><div style={{ fontSize:11, color:T.fgS, lineHeight:1.45, marginTop:2 }}>{desc}</div></div>
                  {rows.map(r => (
                    <div key={r.key} style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline", gap:8, padding:"7px 12px", borderTop:`1px solid ${T.border}` }}>
                      <div style={{ minWidth:0 }}><div style={{ fontSize:12, color:T.fgM }}>{r.label}</div>{r.peer && r.peer.better != null && <div style={{ fontSize:10.5, color:T.fgS }}>better than {r.peer.better}% of class</div>}</div>
                      <span style={{ fontSize:14, fontWeight:800, color:scColor(r.status), whiteSpace:"nowrap" }}>{r.val}</span>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}
        {hasData && AU.reading && (
          <div style={{ marginTop:14, background:T.bgAlt, borderRadius:8, padding:"13px 16px" }}>
            <div style={{ fontSize:10.5, letterSpacing:"0.13em", textTransform:"uppercase", color:T.fgS, marginBottom:6 }}>Reading · intensity × capacity</div>
            <div style={{ fontSize:15, fontWeight:700, color:T.navy, marginBottom:4 }}>{AU.reading.label}</div>
            <p style={{ fontSize:12.5, color:T.fgM, margin:0, lineHeight:1.6 }}>{AU.reading.text} {AU.reading.assetMult !== 1 && <>Asset-fit paths in Revenue Diversification rank at <b>{AU.reading.assetMult.toFixed(2)}×</b> because of it.</>}</p>
          </div>
        )}
        {hasData && !AU.reading && (
          <div style={{ marginTop:14 }}><Flag type="info">The reading needs {AU.missing.length ? AU.missing.join(" and ") : "both machinery intensity and at least one capacity count"}. Until then Revenue Diversification ranks asset paths on the Assets lever alone.</Flag></div>
        )}
      </div>
      <div style={cardStyle()}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:showAccrual?14:0 }}>
          <div style={cardLblStyle({ marginBottom:0 })}>Accrual adjustments (advanced, optional)</div>
          <button onClick={()=>setShowAccrual(s=>!s)} style={{ ...btnStyle("outline"), fontSize:11.5, padding:"6px 14px" }}>{showAccrual?"Hide":"Show"}</button>
        </div>
        {!showAccrual && <div style={{ fontSize:12, color:T.fgM, lineHeight:1.5 }}>Cash-basis income is distorted by timing — when cash moved, not when it was actually earned or incurred. This optional section converts your numbers to the accrual-adjusted figure lenders and FINBIN/ARMS benchmarks actually use. Skip it entirely and everything above still works exactly as before.</div>}
        {showAccrual && (
          <>
            <div style={{ fontSize:12, color:T.fgM, marginBottom:14, lineHeight:1.5 }}>Every adjustment here is a <b>change</b> — ending balance minus beginning balance — from two balance sheet snapshots, not from the income statement itself. Leave any line blank if you don't track it; it's treated as no change. Many informal balance sheets lump these into one number — a rough split is far better than skipping this section entirely.</div>
            <div style={{ marginBottom:14, padding:12, background:T.bgAlt, borderRadius:8 }}><StoredSheetPicker fa={fa} setFA={setFA} withUpload /></div>
            <UploadInstead setFA={setFA} tab="inputs" />
            <div style={{ display:"grid", gridTemplateColumns:"2fr 1fr 1fr", gap:8, background:T.bgAlt, borderRadius:6, padding:"8px 12px", marginBottom:4 }}>
              {["Line item","Beginning","Ending"].map((hh,i)=>(<div key={i} style={{ fontSize:11, fontWeight:700, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.05em" }}>{hh}</div>))}
            </div>
            {ACCRUAL_ITEMS.map(it => (
              <div key={it.key} style={{ display:"grid", gridTemplateColumns:"2fr 1fr 1fr", gap:8, padding:"10px 12px", borderBottom:`1px solid ${T.div}`, alignItems:"center" }}>
                <div>
                  <div style={{ fontSize:12.5, fontWeight:600 }}><span style={{ color:it.sign==="+"?T.dgreen:T.red, fontWeight:800 }}>{it.sign}</span> {it.label}</div>
                  <div style={{ fontSize:10.5, color:T.fgS, fontStyle:"italic" }}>{it.hint}</div>
                </div>
                <input type="number" style={inputStyle({ fontSize:13 })} placeholder="$" value={v(it.key+"Begin")} onChange={e=>sv(it.key+"Begin",e.target.value)} />
                <input type="number" style={inputStyle({ fontSize:13 })} placeholder="$" value={v(it.key+"End")} onChange={e=>sv(it.key+"End",e.target.value)} />
              </div>
            ))}
            <div style={{ marginTop:14, marginBottom:4, fontSize:11, fontWeight:700, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.05em" }}>One-time capital events (not part of the operating trend)</div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16, marginTop:8 }}>
              <div><label style={labelStyle}>Gain/loss on sale of culled breeding livestock</label><input type="number" style={inputStyle()} placeholder="$" value={v("gainLossBreeding")} onChange={e=>sv("gainLossBreeding",e.target.value)} /></div>
              <div><label style={labelStyle}>Gain/loss on sale of capital assets</label><input type="number" style={inputStyle()} placeholder="$" value={v("gainLossCapitalAssets")} onChange={e=>sv("gainLossCapitalAssets",e.target.value)} /></div>
            </div>
            <div style={{ marginTop:12 }}><Flag type="info">FFSC keeps these one-time capital events separate from Net Farm Income from Operations specifically so they don't distort year-over-year benchmarking — a land sale shouldn't make this year look like a great operating year.</Flag></div>
          </>
        )}
      </div>
      {(
        <div style={{ ...cardStyle({ borderTop:`4px solid ${T.green}` }), display:ratioTab==="scorecard"?"block":"none" }}>
          <div style={cardLblStyle()}>Ratio scorecard{hasAccrualData && <span style={{ ...pillStyle("info"), marginLeft:10, fontSize:10 }}>Accrual-adjusted</span>}</div>
          {!hasData && <div style={{ marginBottom:12 }}><Flag type="info">Liquidity and solvency ratios calculate from the balance sheet alone. Efficiency and growth ratios also need {[!(parseFloat(s3.gross)>0) && "gross farm income", !(parseFloat(s3.opex)>0) && "operating expenses", !(parseFloat(s3.acres)>0) && "total acres farmed"].filter(Boolean).join(", ")} in the Financial inputs tab.</Flag></div>}
          {hasData && !peerClassKnown && (
            <div style={{ marginBottom:12 }}>
              <Flag type="warn">
                <b>Tier 2 and 3 labels below are read against an assumed class.</b> Only Tier 1 ratios can honestly be read against a fixed strong / watch / vulnerable label. The rest are read as percentiles within a peer class, and yours is incomplete: {peerClass.missing.map(m => m === "tenure (owned land value)" ? "enter owned land value in the Balance sheet tab to set your tenure class" : m === "enterprise type" ? "add your enterprises in Stage 3 to set your enterprise type" : "enter total acres to set your scale band").join("; ")}. Until then they are read against <b>{peerClass.label}</b> rather than your own.
              </Flag>
            </div>
          )}
          {hasData && peerClassKnown && (
            <div style={{ marginBottom:12 }}>
              <Flag type="info">Tier 2 and 3 labels are percentiles within a <b>{peerClass.label}</b> peer class of {peerClass.n.toLocaleString()} farms: strong is the top quartile, vulnerable the bottom. Tier 3 ratios carry a structural denominator; the land-excluded and economic versions are the comparable forms.</Flag>
            </div>
          )}
          <div role="tablist" aria-label="Ratio tier" style={{ display:"flex", gap:8, flexWrap:"wrap", marginBottom:12 }}>
            {[1,2,3].map(t => <button key={t} type="button" role="tab" aria-selected={tierTab===t} onClick={()=>setTierTab(t)} style={{ ...btnStyle(tierTab===t?"primary":"outline"), borderRadius:8 }}>{FA_TIER[t].label}</button>)}
          </div>
          <div style={{ marginBottom:14, padding:"12px 14px", background:T.bgAlt, borderRadius:8, fontSize:13, color:T.fgM, lineHeight:1.55 }}><b style={{ color:T.fg }}>{FA_TIER[tierTab].label}.</b> {FA_TIER[tierTab].desc}</div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 54px 100px 160px", gap:8, background:T.bgAlt, borderRadius:6, padding:"8px 12px", marginBottom:4 }}>
            {["Ratio","Tier","Your value","Benchmark"].map((hh,i)=>(<div key={i} style={{ fontSize:11, fontWeight:700, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.05em", textAlign:i===2?"right":i===1?"center":"left" }}>{hh}</div>))}
          </div>
          {(() => {
            const row = (r, i) => {
              const qualified = r.tier !== 1 && r.status !== "blank";
              return (
                <div key={r.key || i} style={{ display:"grid", gridTemplateColumns:"1fr 54px 100px 160px", gap:8, padding:"10px 12px", borderBottom:`1px solid ${T.div}`, alignItems:"center" }}>
                  <div style={{ fontSize:13 }}>{r.label}</div>
                  <div style={{ textAlign:"center" }} title={FA_TIER[r.tier].desc}><span style={{ ...pillStyle(r.tier===1?"strong":r.tier===2?"info":"blank"), letterSpacing:"0.06em" }}>{FA_TIER[r.tier].short}</span></div>
                  <div style={{ fontSize:18, fontWeight:800, color:qualified && !peerClassKnown && !r.peer ? T.fgM : scColor(r.status), textAlign:"right" }}>{r.val}</div>
                  <div style={{ fontSize:11.5, color:T.fgS }}>{r.bench}{qualified && <span style={{ display:"block", fontSize:10.5, fontStyle:"italic" }}>{r.peer && r.peer.better != null ? `better than ${r.peer.better}% of ${peerClassKnown ? "your class" : "the assumed class"}` : r.tier===3?"needs normalizing":"fixed threshold"}</span>}{r.survey && <span style={{ display:"block", fontSize:10.5, color:T.fgM }}>{r.survey}</span>}</div>
                </div>
              );
            };
            return (
              <>
                {coreRatios.filter(r => r.tier === tierTab).map(row)}
                {UTIL_GROUPS.some(([g]) => RATIOS.some(r => r.group === g && r.tier === tierTab)) && <div style={{ display:"flex", alignItems:"baseline", gap:10, padding:"14px 12px 6px" }}>
                  <span style={{ fontSize:11, fontWeight:700, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.08em" }}>Asset utilization</span>
                  <span style={{ fontSize:11, color:T.fgS }}>Efficiency sub-block · intensity, turnover and capacity kept apart</span>
                </div>}
                {UTIL_GROUPS.map(([g, label]) => {
                  const rows = RATIOS.filter(r => r.group === g && r.tier === tierTab);
                  if (!rows.length) return null;
                  return (
                    <div key={g}>
                      <div style={{ padding:"6px 12px 2px", fontSize:10.5, fontWeight:700, color:T.fgM, textTransform:"uppercase", letterSpacing:"0.06em" }}>{label}</div>
                      {rows.map(row)}
                    </div>
                  );
                })}
              </>
            );
          })()}
          <div style={{ marginTop:14 }}>
            {nfi!==null && nfi<0 && <Flag type="danger">Net farm income is negative — depreciation and interest are eroding equity.</Flag>}
            {nfi!==null && nfi>=0 && R.econTotalExpense!==null && R.econTotalExpense>1 && <Flag type="warn">Cash net farm income is positive, but the economic total expense ratio is {R.econTotalExpense.toFixed(2)}. Once owned land and your own labor are charged at market, this operation is not earning a return on them. That is a precise way into a conversation that is otherwise difficult to open.</Flag>}
            {oer!==null && oer>80 && <Flag type={peerClassKnown && R.tenureClass==="renter-heavy" ? "warn" : "danger"}>OER above 80% — operating costs consume more than 80 cents of every revenue dollar.{R.tenureClass==="renter-heavy" && " Rent sits in operating cost, so a renter-heavy operation runs structurally higher here; compare against renters, not owners."}</Flag>}
            {dscr!==null && dscr<1 && <Flag type="danger">DSCR below 1.0x — net income does not cover debt service. Contact your Farm Credit advisor.</Flag>}
            {sgr!==null && sgr<0 && <Flag type="danger">Sustainable growth rate is negative — the farm is drawing down equity to cover living expenses and taxes, not building it.{R.tenureClass==="renter-heavy" && " On a thin equity base this ratio swings violently; read it alongside debt service coverage."}</Flag>}
            {assetTurnover!==null && assetTurnover<20 && <Flag type="warn">Asset turnover below 20% — a large asset base relative to the revenue it generates.{R.opAssetTurnover!==null ? ` With land excluded it is ${Math.round(R.opAssetTurnover)}%, which is the figure to compare against another farm.` : " Common for land-heavy operations; enter owned land value to see the land-excluded figure."}</Flag>}
            {conf.level==="Low" && <Flag type="warn">Accounting profile is low confidence: {conf.note} Profitability ratios here are indicative, and will not override your assessed Financial analysis score.</Flag>}
          </div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// FA STAGE 4 — Peer benchmarking
// ─────────────────────────────────────────────────────────────────────────────
function FA4({ fa, setFA }) {
  const b = fa.s4bench || {};
  // The ratio deep dive already computes every figure this stage compares, so those
  // values flow in automatically. A figure typed here overrides the computed one.
  const R = computeFARatios(fa.s3vals || {});
  const round = (x, d) => (x === null || x === undefined || !Number.isFinite(x)) ? null : Number(x.toFixed(d));
  const derived = { oer: round(R.oer, 1), ipa: round(R.ipa, 0), grpa: round(R.grpa, 0), nrpa: round(R.nrpa, 0), dscr: round(R.dscr, 2), acres: parseFloat(fa.s3vals?.acres) > 0 ? parseFloat(fa.s3vals.acres) : null };
  const v = id => b[id]||""; const sv = (id,val) => setFA(s=>({...s,s4bench:{...(s.s4bench||{}),[id]:val}}));
  const gv = id => { const manual = parseFloat(b[id]); if (!isNaN(manual)) return manual; return derived[id] === null ? NaN : derived[id]; };
  const srcOf = id => !isNaN(parseFloat(b[id])) ? "manual" : derived[id] !== null ? "derived" : "none";
  const derivedCount = Object.keys(derived).filter(k => srcOf(k) === "derived").length;
  const B = [{key:"oer",label:"OER",unit:"%",avg:72,top:65,bot:85,lb:true},{key:"ipa",label:"Input cost/ac",unit:"$/ac",avg:507,top:478,bot:580,lb:true},{key:"grpa",label:"Gross revenue/ac",unit:"$/ac",avg:951,top:1017,bot:800,lb:false},{key:"nrpa",label:"Net return/ac",unit:"$/ac",avg:95,top:210,bot:20,lb:false},{key:"dscr",label:"DSCR",unit:"x",avg:1.10,top:1.40,bot:0.85,lb:false}];
  const clf = (bb,val) => { if(isNaN(val)) return "blank"; return bb.lb ? (val<=bb.top?"strong":val<=bb.avg?"watch":"vuln") : (val>=bb.top?"strong":val>=bb.avg?"watch":"vuln"); };
  const acres = gv("acres");
  const gaps = (!isNaN(acres)&&acres>0) ? B.filter(bb=>{const val=gv(bb.key);if(isNaN(val))return false;return bb.lb?val>bb.top:val<bb.top;}).map(bb=>{const val=gv(bb.key);return{label:bb.label,toTop:bb.lb?Math.round((val-bb.top)*acres):Math.round((bb.top-val)*acres)};}).filter(g=>g.toTop>0) : [];
  const pillLabel = { strong:"Top quartile", watch:"Peer avg", vuln:"Below avg", blank:"Enter value" };
  const unitSuf = bb => bb.unit==="%"?"%":bb.unit==="x"?"x":"";
  const srcBadge = id => { const s = srcOf(id); if (s === "none") return null; return <span style={{ marginLeft:6, fontSize:10, fontWeight:700, color:s==="derived"?T.green:T.blue, textTransform:"uppercase", letterSpacing:".04em" }}>{s==="derived" ? "From ratios" : "Your figure"}</span>; };
  // Plain render helper, not a component, so inputs keep focus while typing.
  const renderField = (id, label, unit, placeholder) => (
    <div key={id}>
      <label style={labelStyle}>{label}{unit ? ` (${unit})` : ""}{srcBadge(id)}</label>
      <input type="number" style={inputStyle()} placeholder={derived[id] !== null ? `${derived[id]} from ratio deep dive` : placeholder} value={v(id)} onChange={e=>sv(id,e.target.value)} />
      {srcOf(id)==="manual" && derived[id] !== null && <button type="button" onClick={()=>sv(id,"")} style={{ background:"none", border:"none", padding:0, marginTop:4, fontSize:11, color:T.blue, cursor:"pointer", textDecoration:"underline" }}>Use computed {derived[id]}{unit==="%"?"%":unit==="x"?"x":""}</button>}
    </div>
  );
  return (
    <div>
      <Head eyebrow="Financial Analysis · Stage 6" title="Peer benchmarking" sub="Compeer Financial and IFBA 2023–24 data. Mid-size row crop, $500K–$5M revenue, Midwest region." />
      {derivedCount === 0 && !R.hasData && (
        <div style={{ marginBottom:16 }}><Flag type="info">Nothing to benchmark yet. Enter gross farm income, operating expenses and acres in the Stage 5 <b>Financial inputs</b> tab and these figures fill in on their own, or type them below.</Flag></div>
      )}
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Your values</div>
        <div style={{ fontSize:12.5, color:T.fgM, marginBottom:14, lineHeight:1.5 }}>{R.hasData ? "Pulled from your Stage 5 ratio deep dive. Type over any figure to use a different number, for example a lender's calculation." : "Fill the Stage 5 inputs to have these computed, or enter them directly."}</div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:14 }}>
          {B.map(bb => renderField(bb.key, bb.label, bb.unit, `e.g. ${bb.avg}`))}
          {renderField("acres", "Acres farmed", "", "e.g. 1200")}
        </div>
      </div>
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Your position vs. peers</div>
        {B.map(bb => {
          const val = gv(bb.key); const hasVal = !isNaN(val); const status = clf(bb,val);
          const pct = hasVal ? (bb.lb?Math.min(100,Math.max(0,((bb.bot-val)/(bb.bot-bb.top))*100)):Math.min(100,Math.max(0,((val-bb.bot)/(bb.top-bb.bot))*100))) : 0;
          const barC = { strong:T.dgreen, watch:T.amber, vuln:T.red, blank:T.border }[status];
          return (
            <div key={bb.key} style={{ display:"grid", gridTemplateColumns:"150px 1fr 116px", gap:12, alignItems:"center", padding:"13px 0", borderBottom:`1px solid ${T.div}` }}>
              <div style={{ fontSize:13, fontWeight:600 }}>{bb.label}</div>
              <div>
                <div style={{ position:"relative", height:14, background:T.div, borderRadius:7, overflow:"hidden" }}><div style={{ position:"absolute", top:0, left:0, width:`${pct}%`, height:"100%", background:barC, borderRadius:7, transition:"width .4s" }} /></div>
                <div style={{ display:"flex", justifyContent:"space-between", marginTop:4, fontSize:10, color:T.fgS }}><span>Bot {bb.bot}{unitSuf(bb)}</span><span>Avg {bb.avg}{unitSuf(bb)}</span><span>Top {bb.top}{unitSuf(bb)}</span></div>
              </div>
              <div style={{ textAlign:"right" }}>{hasVal && <div style={{ fontSize:15, fontWeight:800, color:barC, marginBottom:3 }}>{val}{unitSuf(bb)}</div>}<span style={pillStyle(status)}>{pillLabel[status]}</span></div>
            </div>
          );
        })}
      </div>
      {gaps.length>0 && (
        <div style={cardStyle({ borderTop:`4px solid ${T.green}` })}>
          <div style={cardLblStyle()}>Gap analysis — annual value of reaching top quartile</div>
          {gaps.map((g,i) => (<div key={i} style={{ padding:"10px 0", borderBottom:i<gaps.length-1?`1px solid ${T.div}`:"none" }}><div style={{ fontSize:13, fontWeight:600, marginBottom:2 }}>{g.label}</div><div style={{ fontSize:12.5, color:T.dgreen, fontWeight:600 }}>Recover {fmt$(g.toTop)} annually vs. top quartile</div></div>))}
        </div>
      )}
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────────────
// RD helpers
// ─────────────────────────────────────────────────────────────────���───────────
// Each lever category is now built from specific, measurable items rather than one
// blanket rating. Every item is framed so a HIGHER value (0–100) always means MORE
// opportunity — i.e. "idle capacity" or "strength," not raw utilization — so scoring
// stays consistent without needing to invert any individual item.
// Internal keys (asset/trust/risk) are unchanged from earlier builds — every opportunity
// in OPPS has a fit:{asset,trust,risk} score, and the scoring engine keys off these exact
// names. Only the display labels and the items within each lever changed: "trust" now
// assesses Human Capital (labor, skills, management, succession) instead of relationship
// capital alone, and "risk" now assesses Financial Capital more explicitly, including
// access to credit. Renaming the underlying keys would mean touching all 24 opportunity
// definitions for no functional benefit — the fit scores already reasonably approximate
// "how much does this depend on people/expertise" (trust) vs. "how much does this depend
// on financial buffer" (risk), so they carry over cleanly under the new labels.
const ASSET_ITEMS = [
  { id:"land", label:"Underutilized or marginal acres", hint:"% of total acres not in full production use — field edges, marginal ground, or land not in your core rotation", default:10 },
  { id:"equipment", label:"Field equipment idle capacity", hint:"Estimated % below full annual utilization for tillage, planting, spraying, and harvest equipment — most farms run well under 60%", default:35 },
  { id:"truckingCap", label:"Trucking & hauling capacity", hint:"% of truck, trailer, and driver time available beyond your own hauling needs — separate from field equipment", default:20 },
  { id:"storageCap", label:"Excess grain/storage capacity", hint:"% of storage capacity beyond what your own production requires in a typical year", default:15 },
  { id:"facilities", label:"Underutilized buildings & facilities", hint:"% of barns, shops, or outbuilding space not in active daily use", default:20 },
];
const HUMAN_ITEMS = [
  { id:"laborCap", label:"Available labor capacity", hint:"% of family or hired labor time available beyond core operation needs, especially shoulder seasons", default:15 },
  { id:"management", label:"Management & decision-making experience", hint:"Years actively running or co-running the operation, including succession planning and delegation", default:35 },
  { id:"expertise", label:"Recognized skills or specialized expertise", hint:"Formal or informal recognition in a specific skill — agronomy, genetics, mechanics, marketing", default:25 },
  { id:"network", label:"Professional network & buyer relationships", hint:"Strength of existing relationships with buyers, cooperatives, processors, or a direct customer base", default:30 },
  { id:"succession", label:"Family or successor involvement", hint:"Active next-generation or partner involvement in daily decisions and operations", default:15 },
];
const FINANCIAL_ITEMS = [
  { id:"workingCapital", label:"Working capital position", hint:"Relative to peer benchmark (~$692/ac is top quartile for row crop operations)", default:40 },
  { id:"debtHeadroom", label:"Balance sheet headroom", hint:"Debt-to-asset cushion — higher score means less leveraged, more room to invest", default:45 },
  { id:"cashReserve", label:"Operating cash reserve", hint:"Months of operating expenses covered by cash reserves, higher is stronger", default:30 },
  { id:"creditAccess", label:"Access to credit", hint:"Strength of your lending relationship and unused borrowing capacity with your Farm Credit or bank", default:35 },
  { id:"existingDiversification", label:"Existing revenue diversification", hint:"How spread out current income already is across enterprises, buyers, or markets", default:20 },
];
const LEVER_ITEM_GROUPS = { asset:ASSET_ITEMS, trust:HUMAN_ITEMS, risk:FINANCIAL_ITEMS };
const LEVER_META = {
  asset: { label:"Assets", color:T.dgreen, desc:"Physical assets that could generate diversified income" },
  trust: { label:"Human Capital", color:T.tan, desc:"Labor, skills, management, and relationships that can be leveraged" },
  risk: { label:"Financial Capital", color:T.blue, desc:"Financial buffers and credit capacity that let the farm absorb startup risk" },
};


const leverCategoryScore = (items, category) => {
  const group = LEVER_ITEM_GROUPS[category] || [];
  if (group.length === 0) return 0;
  const sum = group.reduce((s,it) => s + (items[it.id] !== undefined ? Number(items[it.id]) : it.default), 0);
  return Math.round(sum / group.length);
};
const leverBucket = (score) => score >= 67 ? "strong" : score >= 34 ? "some" : "none";
const LEVER_BUCKET_LABEL = { strong:"Strong", some:"Some in place", none:"Limited" };
const leverScoreColor = (score) => score >= 67 ? T.dgreen : score >= 34 ? T.amber : T.red;

// ─────────────────────────────────────────────────────────────────────────────
// OBJECTIVE CAPACITY MEASUREMENT
// ───────────────────────���─────────────────────────────────────────────────────
// Replaces the 15 self-rated sliders with measures a peer group can compare like for
// like: the Financial lever is derived from Financial Analysis ratios plus one question,
// the Assets lever is built from counts the farmer already knows, and the Human lever
// combines a 12-month commitment calendar with behavioral anchors. Slider data is kept
// only as a silent fallback per lever (rd.data.leverItems) and is never averaged with an
// objective value. Band thresholds are fixed by the MFP spec and verified against its
// worked examples, so treat them as constants rather than tuning knobs.
const MONTHS_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const MONTHS_LONG = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const CALENDAR_LEVELS = [
  { v:0, label:"Light", help:"Could take on substantial new work" },
  { v:1, label:"Moderate", help:"Some room" },
  { v:2, label:"Busy", help:"Little room" },
  { v:3, label:"Flat out", help:"No room at all" },
];
const EMPTY_CAPACITY = { assets:{ hasStorableCrop:true, ownsTrucks:true }, calendar:null, behaviour:{}, financial:{} };
const capacityOf = (d, fa) => { const c = d?.capacity || {}; return { assets:capacityAssetsOf(fa, d), calendar:Array.isArray(c.calendar) && c.calendar.length===12 ? c.calendar : null, behaviour:c.behaviour||{}, financial:c.financial||{} }; };
const numOrNull = (v) => { if (v === null || v === undefined || v === "") return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
const meanOf = (arr) => { const xs = arr.filter(v => v !== null && v !== undefined); return xs.length ? xs.reduce((s,v)=>s+v,0)/xs.length : null; };
// bands: [[minInclusive, score], ...] in descending order; `floor` is the score below the lowest band
const bandUp = (v, bands, floor) => { for (const [min, s] of bands) if (v >= min) return s; return floor; };
// bands: [[maxExclusive, score], ...] in ascending order; `ceil` is the score at or above the highest band
const bandDown = (v, bands, ceil) => { for (const [max, s] of bands) if (v < max) return s; return ceil; };

// Calendars are circular: December into January is a real run.
const longestFreeRun = (cal, maxLevel = 1) => {
  const d = [...cal, ...cal]; let best = 0, cur = 0;
  for (let i = 0; i < d.length; i++) { if (d[i] <= maxLevel) { cur++; best = Math.max(best, Math.min(cur, 12)); } else cur = 0; }
  return best;
};
// Where the longest open window starts, so the UI can say "Dec–Feb" and the farmer can
// verify it against their own year.
const longestFreeWindow = (cal, maxLevel = 1) => {
  const run = longestFreeRun(cal, maxLevel);
  if (!run) return { run:0, start:null, end:null };
  if (run >= 12) return { run:12, start:0, end:11 };
  for (let s = 0; s < 12; s++) {
    if (cal[(s+11)%12] <= maxLevel) continue; // only true run starts
    let ok = true;
    for (let k = 0; k < run; k++) if (cal[(s+k)%12] > maxLevel) { ok = false; break; }
    if (ok) return { run, start:s, end:(s+run-1)%12 };
  }
  return { run, start:null, end:null };
};
// A simple average must not be used: a dairy at constant "moderate" and a row-crop farm
// with a real three-month opening have identical slack. Contiguity is what matters.
const calendarScore = (cal) => {
  const slack = cal.reduce((s, v) => s + (3 - v), 0) / 36;
  const run = Math.min(longestFreeRun(cal, 1), 6) / 6;
  return Math.round((slack * 0.4 + run * 0.6) * 100);
};
// 0.60 – 1.20. Flexible paths (no demand months) are never penalized.
const seasonalFit = (cal, demandMonths) => {
  if (!cal || !demandMonths || !demandMonths.length) return 1.0;
  const freeness = demandMonths.map(m => (3 - cal[m]) / 3);
  const mean = freeness.reduce((a, b) => a + b, 0) / freeness.length;
  return +(0.6 + mean * 0.6).toFixed(2);
};
const listMonths = (idx) => { const names = idx.map(m => MONTHS_LONG[m]); return names.length <= 1 ? names.join("") : names.slice(0,-1).join(", ") + " and " + names[names.length-1]; };
const seasonalReason = (cal, demandMonths, mult) => {
  if (!cal || mult >= 0.85 || !demandMonths || !demandMonths.length) return null;
  if (demandMonths.length >= 12) { const open = cal.filter(v => v <= 1).length; return `Ranks lower because it needs attention year-round, and only ${open} month${open===1?"":"s"} of your calendar ${open===1?"has":"have"} real room.`; }
  const sorted = [...demandMonths].sort((a,b) => cal[b]-cal[a] || a-b);
  const committed = sorted.filter(m => cal[m] >= 2);
  const named = (committed.length ? committed : sorted).slice(0, 4).sort((a,b)=>a-b);
  const allFlatOut = named.every(m => cal[m] === 3);
  const tail = named.length === 1 ? (allFlatOut ? "which is your most committed month" : "which is one of your most committed months") : (allFlatOut && named.length === 2 ? "which are your two most committed months" : "which are among your most committed months");
  return `Ranks lower because it needs ${listMonths(named)}, ${tail}.`;
};

const BEHAVIOR_ITEMS = [
  { id:"buyerCount", label:"How many distinct buyers did you sell to last year?", kind:"count", score:(n) => bandUp(n, [[8,90],[5,75],[3,55],[2,30]], 10) },
  { id:"othersRunEnterprise", label:"Has anyone other than you run an enterprise start to finish?", kind:"yesno", score:(v) => v ? 80 : 20 },
  { id:"decisionMakers", label:"How many people can make an operating decision if you are away?", kind:"count", score:(n) => bandUp(n, [[3,90],[2,70],[1,40]], 5) },
  { id:"hiredRecently", label:"Have you hired and onboarded someone in the last 3 years?", kind:"yesno", score:(v) => v ? 70 : 30 },
  { id:"successorInMgmt", label:"Is a successor actively involved in management, not just labor?", kind:"successor", score:(v) => v === "yes" ? 85 : v === "no" ? 35 : 15 },
];

// Lever 1 — Financial capital. Four of five sub-scores come straight from Financial
// Analysis; the only question asked is unused operating-line capacity.
const capacityFinancial = (cap, faS3vals, sourceCount) => {
  const r = computeFARatios(faS3vals);
  const cr = r.hasData ? r.currentRatio : null, da = r.hasData ? r.debtToAsset : null, wcr = r.hasData ? r.wcToRevenue : null;
  const opex = parseFloat(faS3vals?.opex) || 0;
  const unused = numOrNull(cap.financial.unusedCreditLine);
  const creditRatio = unused !== null && opex > 0 ? unused / opex : null;
  const rows = [
    { id:"wc", label:"Working capital position", measure: cr === null ? null : `Current ratio ${cr.toFixed(2)}x`, score: cr === null ? null : bandUp(cr, [[3.0,95],[2.0,80],[1.5,60],[1.2,42],[1.0,25]], 8) },
    { id:"bs", label:"Balance sheet headroom", measure: da === null ? null : `Debt-to-asset ${Math.round(da)}%`, score: da === null ? null : bandDown(da, [[20,95],[30,82],[40,62],[50,42],[60,22]], 8) },
    { id:"oc", label:"Operating cash reserve", measure: wcr === null ? null : `WC to revenue ${Math.round(wcr)}%`, score: wcr === null ? null : bandUp(wcr, [[35,95],[25,78],[15,55],[10,35]], 15) },
    { id:"div", label:"Existing diversification", measure: `${sourceCount} revenue source${sourceCount===1?"":"s"}`, score: [0,15,35,55,75,90][Math.min(sourceCount,5)] },
    { id:"cred", label:"Access to credit", measure: creditRatio === null ? (unused !== null ? "Needs operating expense in Financial Analysis" : null) : `${Math.round(creditRatio*100)}% of annual opex`, score: creditRatio === null ? null : bandUp(creditRatio, [[0.50,95],[0.30,78],[0.15,55],[0.05,30]], 10) },
  ];
  const faDerived = rows.slice(0,3).some(x => x.score !== null);
  const hasInputs = faDerived || creditRatio !== null;
  const score = hasInputs ? Math.round(meanOf(rows.map(x => x.score))) : null;
  return { score, rows, hasInputs, faHasData:r.hasData, raw:{ currentRatio:cr, debtToAsset:da, wcToRevenue:wcr, creditRatio, sourceCount } };
};

// Lever 2 — Assets. Counts in units the farmer already knows, converted to ratios so a
// 400-acre and a 4,000-acre farm compare directly. Skipped questions are excluded from
// the mean, never scored zero.
const IDLE_WEEK_BANDS = [[30,95],[24,78],[18,58],[12,38]];
// Upper bounds keep a typo from sailing past every band: more marginal acres than total
// acres, or storage ten times production, is almost always a mis-entered figure.
const STORAGE_RATIO_CAP = 2.0, MARGINAL_RATIO_CAP = 1.0, IDLE_WEEKS_CAP = 52;
const capacityAssets = (cap, totalAcres) => {
  const a = cap.assets;
  const storageBu = numOrNull(a.storageCapacityBu), prodBu = numOrNull(a.typicalProductionBu);
  const rawStorageRatio = a.hasStorableCrop !== false && storageBu !== null && prodBu !== null && prodBu > 0 ? storageBu / prodBu : null;
  const storageRatio = rawStorageRatio === null ? null : Math.min(rawStorageRatio, STORAGE_RATIO_CAP);
  const rawIdle = numOrNull(a.equipmentIdleWeeks);
  const idle = rawIdle === null ? null : Math.min(rawIdle, IDLE_WEEKS_CAP);
  const marginal = numOrNull(a.marginalAcres);
  const acres = numOrNull(totalAcres);
  const rawMarginalRatio = marginal !== null && acres !== null && acres > 0 ? marginal / acres : null;
  const marginalRatio = rawMarginalRatio === null ? null : Math.min(rawMarginalRatio, MARGINAL_RATIO_CAP);
  const sf = numOrNull(a.unusedBuildingSqFt);
  const rawTruckIdle = a.ownsTrucks !== false ? numOrNull(a.truckIdleWeeks) : null;
  const truckIdle = rawTruckIdle === null ? null : Math.min(rawTruckIdle, IDLE_WEEKS_CAP);
  const rows = [
    { id:"storage", label:"Storage beyond own production", skipped: a.hasStorableCrop === false, measure: storageRatio === null ? null : `${storageRatio.toFixed(2)}× typical production`, score: storageRatio === null ? null : bandUp(storageRatio, [[1.5,95],[1.25,78],[1.05,55],[0.90,30]], 10), check: rawStorageRatio !== null && rawStorageRatio > STORAGE_RATIO_CAP ? `Storage is ${rawStorageRatio.toFixed(1)}× a typical crop. Check this figure; it is scored at ${STORAGE_RATIO_CAP.toFixed(1)}×.` : null },
    { id:"equipment", label:"Equipment idle time", skipped:false, measure: idle === null ? null : `${Math.round(idle)} idle weeks a year`, score: idle === null ? null : bandUp(idle, IDLE_WEEK_BANDS, 18), check: rawIdle !== null && rawIdle > IDLE_WEEKS_CAP ? "More than 52 weeks a year. Check this figure." : null },
    { id:"land", label:"Marginal or idle ground", skipped: acres === null || acres <= 0, measure: marginalRatio === null ? (marginal !== null && (acres === null || acres <= 0) ? "Needs total acres in Financial Analysis" : null) : `${Math.round(marginalRatio*100)}% of ${Math.round(acres).toLocaleString()} acres`, score: marginalRatio === null ? null : bandUp(marginalRatio, [[0.15,95],[0.10,78],[0.05,55],[0.02,30]], 10), check: rawMarginalRatio !== null && rawMarginalRatio > MARGINAL_RATIO_CAP ? `${Math.round(marginal).toLocaleString()} marginal acres is more than the ${Math.round(acres).toLocaleString()} total acres in Financial Analysis. Check this figure.` : null },
    { id:"buildings", label:"Unused building space", skipped:false, measure: sf === null ? null : `${Math.round(sf).toLocaleString()} sq ft`, score: sf === null ? null : bandUp(sf, [[10000,95],[5000,78],[2000,55],[500,30]], 10) },
    { id:"trucks", label:"Truck idle time", skipped: a.ownsTrucks === false, measure: truckIdle === null ? null : `${Math.round(truckIdle)} idle weeks a year`, score: truckIdle === null ? null : bandUp(truckIdle, IDLE_WEEK_BANDS, 18), check: rawTruckIdle !== null && rawTruckIdle > IDLE_WEEKS_CAP ? "More than 52 weeks a year. Check this figure." : null },
  ];
  const scored = rows.filter(x => !x.skipped && x.score !== null);
  const score = scored.length ? Math.round(meanOf(scored.map(x => x.score))) : null;
  return { score, rows, hasInputs:scored.length > 0, raw:{ storageRatio, equipmentIdleWeeks:idle, marginalAcreRatio:marginalRatio, unusedSqFt:sf, truckIdleWeeks:truckIdle } };
};

// Lever 3 — Human capital. 40% commitment calendar, 60% behavioral anchors. When only
// one part is answered it stands alone rather than being padded with a default.
const capacityHuman = (cap) => {
  const cal = cap.calendar;
  const calScore = cal ? calendarScore(cal) : null;
  const window = cal ? longestFreeWindow(cal, 1) : null;
  const b = cap.behaviour;
  const rows = BEHAVIOR_ITEMS.map(it => { const v = b[it.id]; const answered = v !== null && v !== undefined && v !== ""; return { id:it.id, label:it.label, answered, value:v, score: answered ? it.score(it.kind === "count" ? Number(v) : v) : null }; });
  const behaviorMean = meanOf(rows.map(x => x.score));
  const score = calScore !== null && behaviorMean !== null ? Math.round(calScore * 0.4 + behaviorMean * 0.6) : calScore !== null ? calScore : behaviorMean !== null ? Math.round(behaviorMean) : null;
  return { score, calendarScore:calScore, window, rows, behaviorMean: behaviorMean === null ? null : Math.round(behaviorMean), hasInputs:score !== null, flatOut: !!cal && cal.every(v => v === 3), raw:{ calendarScore:calScore, longestFreeRun:window ? window.run : null, buyerCount:numOrNull(b.buyerCount), decisionMakers:numOrNull(b.decisionMakers) } };
};

// One source of truth for lever scores. A lever is "objective" the moment its inputs
// exist; otherwise it silently falls back to the slider value (or slider default) so a
// farm with only slider data behaves exactly as before. Mixed mode is expected.
const capacityReportOf = (rdData, fa) => {
  const d = rdData || {};
  const faS3vals = fa?.s3vals, faEnterprises = fa?.enterprises;
  const cap = capacityOf(d, fa);
  const sourceCount = new Set(faEnterprises || []).size + (d.selectedOpps || []).length;
  const financial = capacityFinancial(cap, faS3vals, sourceCount);
  const assets = capacityAssets(cap, faS3vals?.acres);
  const human = capacityHuman(cap);
  const items = d.leverItems || {};
  const sliderTouched = (cat) => (LEVER_ITEM_GROUPS[cat] || []).some(it => items[it.id] !== undefined);
  const pick = (cat, lever) => lever.hasInputs ? { score:lever.score, mode:"objective" } : { score:leverCategoryScore(items, cat), mode: sliderTouched(cat) ? "slider" : "default" };
  const a = pick("asset", assets), t = pick("trust", human), r = pick("risk", financial);
  return { financial, assets, human, calendar:cap.calendar, scores:{ asset:a.score, trust:t.score, risk:r.score }, modes:{ asset:a.mode, trust:t.mode, risk:r.mode } };
};
const leverScoresOf = (rd, fa) => capacityReportOf(rd?.data, fa).scores;
const leverPct = (scores, k) => (scores && Number.isFinite(scores[k])) ? scores[k] : 0;
const leverColor = (scores, k) => leverScoreColor(leverPct(scores, k));
const LEVER_MODE_LABEL = { objective:"Measured", slider:"Self-rated", default:"Not yet measured" };

// Derived from the four computed financial health categories rather than a manual
// self-rating. Falls back to a neutral 3.0 until enough financial data is entered.
const faScoreOf = (fa) => {
  const { hasData, categories } = faRatiosOf(fa);
  if (!hasData) return 3.0;
  const scored = (categories||[]).filter(c => c.status !== "blank");
  if (!scored.length) return 3.0;
  const vuln = scored.filter(c => c.status === "vuln").length;
  const strong = scored.filter(c => c.status === "strong").length;
  if (vuln >= 2) return 1.5;
  if (vuln === 1) return 2.5;
  if (strong >= 3) return 4.0;
  return 3.0;
};

// Stabilize / Optimize / Advance, keyed off the sustainable growth category.
// ─────────────────────────────────────────────────────────────────────────────
// LENDER OPPORTUNITIES — derived from the Financial Analysis module
// ─────────────────────────────────────────────────────────────────────────────
// Each rule reads a specific computed ratio and, when it trips, names a concrete
// conversation the lender is positioned to bring. Rules are ordered by urgency, and
// the signal that triggered each one is shown so nothing reads as a generic pitch.
const lenderOpportunities = (fa, rdData) => {
  const r = faRatiosOf(fa, rdData);
  if (!r.hasData) return [];
  const { dscr, currentRatio, debtToAsset, sgr, oer, assetTurnover, opAssetTurnover, nfi, hasAccrualData, assetUtilization } = r;
  const pct = (v) => Math.round(v) + "%";
  const x = (v) => v.toFixed(2) + "x";
  const out = [];

  if (nfi !== null && nfi < 0) out.push({ kind:"t", tag:"STABILIZE FIRST", title:"Net farm income is negative",
    body:"Depreciation and interest are eroding equity before any growth conversation is worth having. The near-term work is cash flow and cost structure, not new capital. Anything that adds debt service now compounds the problem.",
    signal:`Signal: net farm income at ${fmt$(nfi)}` });

  if (dscr !== null && dscr < 1.0) out.push({ kind:"t", tag:"TERM DEBT", title:"Debt service is not covered by operations",
    body:"Coverage below 1.0x means the operation is not generating enough to service its existing obligations. Restructuring amortization, or terming out a portion of the operating line, is the immediate lever available to the lender.",
    signal:`Signal: debt service coverage at ${x(dscr)}` });
  else if (dscr !== null && dscr < 1.25) out.push({ kind:"w", tag:"TERM DEBT", title:"Coverage is thin enough to revisit structure",
    body:"Coverage clears 1.0x but sits under the 1.25x comfort threshold, which leaves no room for a soft year. Better to review amortization terms before the next renewal than during it.",
    signal:`Signal: debt service coverage at ${x(dscr)}` });

  if (currentRatio !== null && currentRatio < 1.5) out.push({ kind:"w", tag:"WORKING CAPITAL", title:"Short-term position is tight going into the season",
    body:"The operation is carrying limited cushion against current obligations. Right-sizing the operating line, or converting a portion of current debt to term, protects the season without changing the underlying business.",
    signal:`Signal: current ratio at ${x(currentRatio)}` });

  if (currentRatio !== null && currentRatio >= 2.0 && sgr !== null && sgr < 5) out.push({ kind:"o", tag:"CAPITAL DEPLOYMENT", title:"Liquidity is strong while equity growth has stalled",
    body:"The operation holds more short-term capital than it currently needs while the balance sheet is not compounding. That is a conversation about where the capital should go: a term investment, a revenue-generating asset, or a diversification path the Revenue Diversification module can rank against this farm's own capacity.",
    signal:`Signal: current ratio ${x(currentRatio)} against a sustainable growth rate of ${pct(sgr)}` });

  if (sgr !== null && sgr < 0) out.push({ kind:"t", tag:"EQUITY", title:"The operation is not retaining enough to fund its own growth",
    body:"After family living and taxes, earnings are not adding to net worth. Growth from here is debt-funded unless margin or withdrawals change. Worth modeling what withdrawal level or margin improvement returns the operation to positive retention.",
    signal:`Signal: sustainable growth rate at ${pct(sgr)}` });

  if (debtToAsset !== null && debtToAsset < 30) out.push({ kind:"o", tag:"BORROWING CAPACITY", title:"Unused balance sheet capacity",
    body:"Leverage sits well below the point where it constrains decisions. If the operation has an expansion, land, or facility opportunity worth taking, the balance sheet can support it. The constraint here is cash flow, not equity.",
    signal:`Signal: debt-to-asset ratio at ${pct(debtToAsset)}` });

  if (debtToAsset !== null && debtToAsset > 60) out.push({ kind:"t", tag:"LEVERAGE", title:"Leverage is limiting what the operation can do next",
    body:"At this level, further borrowing narrows rather than widens the options. The productive conversation is which assets are carrying their debt and which are not, and whether any of them should be sold or restructured.",
    signal:`Signal: debt-to-asset ratio at ${pct(debtToAsset)}` });

  if (oer !== null && oer >= 65 && oer <= 80) out.push({ kind:"w", tag:"COST STRUCTURE", title:"Operating costs are consuming most of revenue",
    body:"Above the strong threshold but not yet critical. This is the window where input financing terms, prepay timing, and enterprise-level cost visibility still change the outcome. Financial Analysis breaks the cost side out per acre.",
    signal:`Signal: operating expense ratio at ${pct(oer)}` });
  else if (oer !== null && oer > 80) out.push({ kind:"t", tag:"COST STRUCTURE", title:"Operating costs leave almost nothing to work with",
    body:"More than eighty cents of every revenue dollar is consumed before depreciation and interest. Financing structure cannot fix a cost problem of this size, but it can buy time while the cost side is addressed.",
    signal:`Signal: operating expense ratio at ${pct(oer)}` });

  // Raw turnover alone would flag every land-heavy owner. The card fires only when
  // the land-excluded figure is weak AND something is measurably idle; when turnover
  // is weak but nothing sits still, the useful conversation is about land or price.
  const opAT = opAssetTurnover !== null ? opAssetTurnover : assetTurnover;
  const opATWeak = opAT !== null && (assetUtilization.turnover[0]?.peer ? assetUtilization.turnover[0].peer.status === "vuln" : opAT < (opAssetTurnover !== null ? 75 : 20));
  const capScore = assetUtilization.capacity.score;
  if (opATWeak && capScore !== null && capScore >= 55) out.push({ kind:"o", tag:"ASSET UTILIZATION", title:"Assets are working below their class and part of the year is idle",
    body:`${assetUtilization.reading ? assetUtilization.reading.text + " " : ""}Custom services, hauling and storage leasing are the paths that use what is already on the balance sheet; the Revenue Diversification module ranks them against this farm's own calendar.`,
    signal:`Signal: operating asset turnover ${pct(opAT)}${opAssetTurnover === null ? " (raw; enter owned land value for the land-excluded figure)" : ""}, idle capacity ${capScore}/100` });
  else if (opATWeak && capScore !== null && capScore < 35) out.push({ kind:"w", tag:"ASSET UTILIZATION", title:"Turnover is weak but nothing is idle",
    body:"The machinery line is busy, so the gap is not idle capacity. It is land that earns less than it costs, price, or yield. Pushing custom work here would compete with the core operation for the same weeks; the productive review is which acres and which assets earn their place.",
    signal:`Signal: operating asset turnover ${pct(opAT)}, idle capacity ${capScore}/100` });
  else if (opATWeak && capScore === null) out.push({ kind:"o", tag:"ASSET UTILIZATION", title:"Turnover is weak; idle capacity has not been measured",
    body:"Whether this is an opportunity or a structural fact depends on how many weeks the equipment, storage and ground sit unused. Those counts take two minutes in Financial Analysis and decide which conversation to have.",
    signal:`Signal: operating asset turnover ${pct(opAT)}; capacity counts not entered` });

  if (hasAccrualData) out.push({ kind:"o", tag:"ACCRUAL VIEW", title:"Accrual-adjusted numbers are available for this operation",
    body:"Most farm credit files rely on cash-basis tax figures, which move income between years. This operation has entered the balance sheet detail needed for an accrual-adjusted view, which is the same basis FINBIN and peer benchmarks use. Worth using it in the credit narrative.",
    signal:"Signal: accrual adjustments entered in Financial Analysis" });

  return out;
};

const faTierOf = (fa) => {
  const { hasData, categories } = faRatiosOf(fa);
  if (!hasData) return "Optimize";
  const g = (categories||[]).find(c => c.id === "growth");
  if (!g || g.status === "blank") return "Optimize";
  return g.status === "vuln" ? "Stabilize" : g.status === "strong" ? "Advance" : "Optimize";
};
const HIGH_CAP_OPPS = ["processing","demolition","manure","eventRental","shopAcquisition","fiberCrew","meatproc"];
const PASSIVE_TIME_OPPS = ["energy","carbon","envServices","storage"];

// Embeds Financial Analysis directly into the Revenue Diversification optimization
// logic. Two signals derived from Stage 3's actual computed ratios (via the shared
// computeFARatios engine) adjust scoring on top of the existing lever/capital/time/size
// logic: financial distress (weak DSCR or negative net farm income) shifts scoring toward
// low-capital, low-effort, high-liquidity paths and away from high-capital ones; financial
// strength (healthy DSCR and OER) modestly favors higher-capital, higher-growth-tier paths.
const faFinancialSignal = (faS3vals) => {
  const { hasData, dscr, nfi, oer } = computeFARatios(faS3vals);
  const distress = hasData && ((dscr!==null && dscr<1.0) || (nfi!==null && nfi<0));
  const strong = hasData && dscr!==null && dscr>=1.25 && oer!==null && oer<70;
  return { hasData, distress, strong };
};

// Asset-fit paths are the ones that monetize what the farm already owns. They take
// their multiplier from the intensity × capacity reading, never from turnover alone.
const ASSET_FIT_MIN = 60;
const scoredOpps = (rd, fa) => { const d=rd.data||{}; const g=d.goals2||{}; const b=d.baseline||{}; const capMap={zero:0,low:10000,medium:50000,high:200000}; const capLimit=capMap[g.capitalAppetite]!==undefined?capMap[g.capitalAppetite]:200000;
  const faEnterprises = fa?.enterprises, faS3vals = fa?.s3vals;
  const capacity = capacityReportOf(d, fa); const lev = capacity.scores; const cal = capacity.calendar;
  const sizeBucket = sizeBucketFromTier(b.revTier);
  const { distress: faDistress, strong: faStrong } = faFinancialSignal(faS3vals);
  const reading = faRatiosOf(fa, d).assetUtilization.reading;
  const enterprises = faEnterprises || [];
  const faEnt = enterprises[0] || "";
  return OPPS.map(o => { const a=o.fit.asset/100*leverPct(lev,"asset"), t=o.fit.trust/100*leverPct(lev,"trust"), r=o.fit.risk/100*leverPct(lev,"risk"); let leverMatch=(a+t+r)/3;
    const assetFit = o.fit.asset >= ASSET_FIT_MIN;
    const utilMult = assetFit && reading ? reading.assetMult : 1;
    const utilReason = assetFit && reading && reading.assetMult !== 1 ? `${reading.assetMult > 1 ? "Ranks higher" : "Ranks lower"} because the asset base reads "${reading.label.toLowerCase()}".` : null;
    leverMatch = leverMatch * utilMult;
    // Seasonal fit: does this path need the months the calendar says are already gone?
    const demandMonths = oppDemandMonths(o);
    const seasonFit = seasonalFit(cal, demandMonths);
    const seasonReason = seasonalReason(cal, demandMonths, seasonFit);
    leverMatch = leverMatch * seasonFit;
    const capOk = HIGH_CAP_OPPS.includes(o.id) ? (capLimit>=20000) : (capLimit>=5000 || PASSIVE_TIME_OPPS.includes(o.id) || o.id==="consulting" || o.id==="dataAdvisory");
    const timeOk = g.timeAppetite!=="minimal" || PASSIVE_TIME_OPPS.includes(o.id);
    const sizeMatch = !sizeBucket || !o.sizeFit ? true : o.sizeFit.includes(sizeBucket);
    const entMatch = !o.entSpecific || o.entSpecific===faEnt;
    // entExclude: for "add a new enterprise you don't already run" opportunities ─ suppress
    // if the farmer already operates any of the excluded enterprises. entRelevant: modest
    // boost if the farmer runs an enterprise this opportunity is a natural complement to.
    const isExcluded = o.entExclude && o.entExclude.some(e => enterprises.includes(e));
    const isRelevant = o.entRelevant && o.entRelevant.some(e => enterprises.includes(e));
    if (sizeMatch) leverMatch = leverMatch * 1.15; // modest boost for farms this opportunity typically suits
    if (o.entSpecific && !entMatch) leverMatch = leverMatch * 0.15; // heavily suppress enterprise-specific paths that don't apply
    if (isRelevant) leverMatch = leverMatch * 1.2; // boost — this complements an enterprise the farm already runs
    if (isExcluded) leverMatch = leverMatch * 0.2; // heavily suppress — this isn't diversification if you already run it
    const crew = d.crewSkills || [];
    const skillMatch = CREW_SKILLS.some(c => crew.includes(c.id) && c.opps.includes(o.id));
    if (skillMatch) leverMatch = leverMatch * 1.35;
    if (d.ownerTimeBound && o.employeeLed) leverMatch = leverMatch * 1.15;
    if (d.yearRoundGoal && o.offSeason) leverMatch = leverMatch * 1.15;
    if (d.yearRoundGoal && o.seasonal >= 4) leverMatch = leverMatch * 0.9;

    // Financial-health adjustment, embedded directly from FA Stage 3's ratios
    let faAdj = 1;
    const lowFriction = (o.effort||3)<=2 || (o.liquidity||3)>=4 || PASSIVE_TIME_OPPS.includes(o.id);
    if (faDistress) faAdj = lowFriction ? 1.25 : (HIGH_CAP_OPPS.includes(o.id) ? 0.4 : 0.85);
    else if (faStrong) faAdj = (HIGH_CAP_OPPS.includes(o.id) || o.growthTier===2) ? 1.15 : 1;

    return { ...o, leverMatch:Math.round(Math.min(100,leverMatch)), capOk, timeOk, sizeMatch, entMatch, isRelevant, isExcluded, skillMatch, faAdj, seasonFit, seasonReason, demandMonths, utilMult, utilReason, score:leverMatch*(capOk?1:0.3)*(timeOk?1:0.7)*(entMatch?1:0.1)*faAdj }; }).sort((a,b)=>b.score-a.score); };

// ───────────────────────────────────────────────────────────────────────
// RD STAGE 1 — Before you start
// ─────────────────────────────────────────────────────────────────────────
function RD0({ profile, onStart, total }) {
  return <ModuleIntro steps={total} minutes={5} subtitle="Why revenue diversification matters, and how this module works"
    heading="Why revenue diversification matters"
    lead="A farm revenue diversification strategy turns the farm's income model into a more resilient, scalable business that can absorb shocks and grow over time without sacrificing its long-term vision."
    body={["New income only helps if it fits your people, equipment, market and appetite for more complexity. This module tests the fit before you chase an idea."]}
    valueLabel="The goal of diversifying" valueQuote="Stabilize income and reduce risk by adding a second or third sturdy leg to the stool."
    scoreLabel="Income Diversification" scoreBlock={5} profile={profile}
    howToStart={[
      ["Start from your answers", "Your Strategic Vision and Financial Analysis answers load in automatically. Review and change anything before moving on."],
      ["Have these nearby", "Your Financial Analysis results, a count of machinery, buildings and acres, your seasonal labor calendar, and any ideas you are considering."],
      ["Your answers save as you go", "Stop and come back at any time."],
    ]}
    process={[
      ["Baseline & readiness", "Baseline", "Confirms the farm profile and how ready the operation is to take on something new."],
      ["Goal alignment", "Baseline", "Ties diversification to what you want the farm to make possible."],
      ["People, assets & capital", "Baseline", "Takes stock of the people, equipment and money you could put behind a new income stream."],
      ["Opportunity mapping", "Analysis", "Ranks ideas by how well they fit your lever, capital, time and season."],
      ["Barriers, policy & grants", "Analysis", "Names what could stop an idea and which programs could help."],
      ["Scenarios & action plan", "Plan", "Compares options, sequences them against your reserves, and ends in a plan you can act on."],
    ]}
    ctaNote="Your earlier answers are already loaded into the next step." ctaLabel="Start with baseline & readiness" onStart={onStart} />;
}

// ───────────────────────────────────────────────────────────────────────
// RD STAGE 2 — Baseline & readiness
// ─────────────────────────────────────────────────────────────────────────
function RD1({ rd, setRData, fa, profile }) {
  const d = rd.data; const b = d.baseline || {};
  const profileFarmTypes = [...new Set((Array.isArray(profile?.farmTypes) ? profile.farmTypes : String(profile?.productionMix||"").split(/,|;|\n/).map(v=>v.trim()).filter(Boolean)))];
  const profileFarmType = profileFarmTypes[0] || profile?.farmType || "";
  const profileRevenueTier = profile?.revTier || "";
  const profileBusinessStage = profile?.bizStage || profile?.businessStage || "";
  // FA stores gross farm income under `gross`; the Strategic Vision profile keeps a
  // free-text gross income. Either one is enough to place the farm in a revenue tier.
  const parseMoney = (v) => { const n = parseFloat(String(v ?? "").replace(/[^0-9.]/g, "")); return Number.isFinite(n) ? n : 0; };
  const financialRevenue = parseMoney(fa?.s3vals?.gross) || parseMoney(profile?.grossIncome);
  const financialRevenueTier = financialRevenue >= 5000000 ? "$5M+" : financialRevenue >= 2000000 ? "$2M – $5M" : financialRevenue >= 500000 ? "$500K – $2M" : financialRevenue > 0 ? "< $500K" : "";
  const profileSwot = [profile?.swotStrengths && `Strengths: ${profile.swotStrengths}`, profile?.swotWeaknesses && `Weaknesses: ${profile.swotWeaknesses}`, profile?.swotOpportunities && `Opportunities: ${profile.swotOpportunities}`, profile?.swotThreats && `Threats: ${profile.swotThreats}`].filter(Boolean).join("\n");
  // Carry upstream answers into the baseline, but only into fields the farmer has not
  // already filled here so their edits on this screen survive re-renders.
  useEffect(() => {
    setRData(s => {
      const cur = s.baseline || {}; const patch = {};
      const hasTypes = (cur.farmTypes||[]).length > 0 || !!cur.farmType;
      if (!hasTypes && (profileFarmTypes.length || fa?.enterprises?.length)) { patch.farmTypes = profileFarmTypes.length ? profileFarmTypes : [({ grain:"Row crop (grain)", dairy:"Dairy", beef:"Beef cattle", hogs:"Hogs", broilers:"Broilers", layers:"Layers", mixed:"Mixed" }[fa.enterprises[0]] || "")].filter(Boolean); patch.farmType = patch.farmTypes[0] || ""; }
      const tier = financialRevenueTier || profileRevenueTier;
      if (tier && !cur.revTier) patch.revTier = tier;
      if (profileBusinessStage && !cur.bizStage) patch.bizStage = profileBusinessStage;
      if (profileSwot && !cur.swot) patch.swot = profileSwot;
      const score = faScoreOf(fa); if (Number.isFinite(score) && !cur.mfpScore) patch.mfpScore = score;
      return Object.keys(patch).length ? { ...s, baseline:{ ...cur, ...patch } } : s;
    });
  }, [profileFarmTypes.join("|"), profileFarmType, profileRevenueTier, profileBusinessStage, profileSwot, financialRevenueTier, fa]);
  const set = (f,v) => setRData(s => ({ ...s, baseline:{ ...(s.baseline||{}), [f]:v } }));
  const inheritedTypes = Array.isArray(profile?.farmTypes) ? profile.farmTypes : String(profile?.productionMix||"").split(/,|;|\n/).map(v=>v.trim()).filter(Boolean);
  const farmTypes = [...new Set((b.farmTypes||((b.farmType||"")?[b.farmType]:[])).concat(inheritedTypes))];
  const toggleFarmType = (type) => set("farmTypes", farmTypes.includes(type) ? farmTypes.filter(v=>v!==type) : [...farmTypes,type]);
  const faEnt = (fa.enterprises||[])[0] || ""; const faEnt2 = { grain:"Row crop (grain)", dairy:"Dairy", beef:"Beef cattle" }[faEnt] || "";
  const sc = faScoreOf(fa); const mfp = parseFloat(b.mfpScore) || sc; const rf = mfp>=3.5?"ready":mfp>=2.5?"caution":"foundation"; const rl = { ready:"Ready to diversify", caution:"Diversify with caution", foundation:"Foundation first" }[rf];
  const FARM=["Row crop (grain)","Dairy","Beef cattle","Hogs","Broilers","Layers","Mixed"], TIERS=["< $500K","$500K – $2M","$2M – $5M","$5M+"], STAGES=["Establishment (0–3 yrs)","Growth (3–7 yrs)","Consolidation (7–15 yrs)","Transition (15+ yrs / succession)"];
  const SelField = ({ label, k, opts, val }) => (<div><label style={labelStyle}>{label}</label><select style={inputStyle()} value={val} onChange={e=>set(k,e.target.value)}><option value="">Select</option>{opts.map(t=><option key={t} value={t}>{t}</option>)}</select></div>);
  return (
    <div>
      <Head eyebrow="Revenue Diversification · Stage 2" title="Baseline & readiness" sub="Strategic Vision and Financial Analysis carry forward the farm types, financial tier, health score, and SWOT signals that shape this flow." />
      <FinancialHealthStrip fa={fa} />
      {faEnt && (<div style={{ background:T.waterL, color:"#0A6E8C", borderRadius:8, padding:"11px 14px", fontSize:12.5, display:"flex", alignItems:"flex-start", gap:9, marginBottom:16, lineHeight:1.5 }}><Fic type="link" /><span>Financial Analysis carried over — enterprise <b>{faEnt2||faEnt}</b> · financial-health score <b>{sc.toFixed(1)}/5</b> · readiness <b>{rl}</b></span></div>)}
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Farm profile — confirm or update</div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>
  <div><label style={labelStyle}>Farm types</label><div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8 }}>{FARM.map(type=><label key={type} style={{ display:"flex", alignItems:"center", gap:8, padding:"9px 10px", border:`1px solid ${farmTypes.includes(type)?T.blue:T.border}`, borderRadius:8, background:farmTypes.includes(type)?T.blueL:"#fff", cursor:"pointer", fontSize:12.5 }}><input type="checkbox" checked={farmTypes.includes(type)} onChange={()=>toggleFarmType(type)} />{type}</label>)}</div></div>
  <div>
    <SelField label="Revenue tier" k="revTier" opts={TIERS} val={b.revTier||""} />
    <div style={{ fontSize:11.5, color:T.fgS, marginTop:6, lineHeight:1.5 }}>{financialRevenueTier ? <>Placed from gross farm income of <b>{"$" + Math.round(financialRevenue).toLocaleString()}</b> in {parseMoney(fa?.s3vals?.gross) ? "Financial Analysis" : "your Strategic Vision profile"}. Change it if that figure is not representative.</> : "Financial Analysis has no gross farm income yet, so pick the tier that fits your typical year. It sets the peer group below and is required to continue."}</div>
  </div>
          <SelField label="Business stage" k="bizStage" opts={STAGES} val={b.bizStage||""} />
                </div>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
        <div style={cardStyle({ marginBottom:0 })}>
          <div style={cardLblStyle()}>MFP financial-health score</div>
          <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:12 }}><input type="number" style={inputStyle({ width:88 })} min={1} max={5} step={0.1} value={b.mfpScore||sc} onChange={e=>set("mfpScore",e.target.value)} /><span style={{ fontSize:13, color:T.fgS }}>out of 5.0</span></div>
          <span style={pillStyle(rf)}>{rl}</span>
          {rf==="foundation" && <div style={{ marginTop:12 }}><Flag type="danger">Foundation-first path. Strengthen core financials before diversification investment.</Flag></div>}
        </div>
        <div style={cardStyle({ marginBottom:0 })}>
          <div style={cardLblStyle()}>SWOT signals</div>
          <textarea style={inputStyle({ minHeight:96, resize:"vertical", lineHeight:1.5 })} placeholder="Note strengths, weaknesses, opportunities or threats. e.g. 'Strong equipment base. Neighbor asked about custom spraying.'" value={b.swot||""} onChange={e=>set("swot",e.target.value)} />
        </div>
      </div>
      <PeerIncomeBenchmark revTier={b.revTier} bizStage={b.bizStage} />
    </div>
  );
}

// Household income mix by farm size category — USDA ERS EIB-101 / Multi-Enterprising
// Farm Households pattern. Helps a farmer see how much of household income peers like
// them typically draw from farm business vs. wages vs. nonfarm business vs. transfers.
const INCOME_BENCHMARK = [
  { label:"Residence farm", sub:"Small; operator's main job is off-farm", farm:"5–10%", wages:"55–65%", nonfarm:"10–15%", transfers:"15–25%", tiers:["< $500K"] },
  { label:"Intermediate farm", sub:"Small; farming is the primary occupation", farm:"15–25%", wages:"45–55%", nonfarm:"10–15%", transfers:"15–20%", tiers:["< $500K","$500K – $2M"] },
  { label:"Commercial family farm", sub:"≥ $350K gross cash income", farm:"55–70%", wages:"15–25%", nonfarm:"5–10%", transfers:"10–15%", tiers:["$500K – $2M","$2M – $5M"] },
  { label:"Large-scale family farm", sub:"≥ $1M gross cash income", farm:"70–85%", wages:"5–15%", nonfarm:"5–10%", transfers:"5–10%", tiers:["$2M – $5M","$5M+"] },
];
function PeerIncomeBenchmark({ revTier }) {
  const match = INCOME_BENCHMARK.filter(row => !revTier || row.tiers.includes(revTier));
  const highlight = revTier ? INCOME_BENCHMARK.find(row => row.tiers.includes(revTier)) : null;
  return (
    <div style={cardStyle({ borderTop:`4px solid ${T.green}` })}>
      <div style={cardLblStyle()}>How similar farms split household income</div>
      <div style={{ fontSize:12.5, color:T.fgM, marginBottom:14, lineHeight:1.5 }}>USDA ERS research on multi-enterprising farm households. Roughly 8–12% of total household income for commercial and intermediate farms comes from alternative business ventures off the farm — this is the pool your diversification plan is drawing from.</div>
      <div style={{ display:"grid", gridTemplateColumns:"1.3fr 1fr 1fr 1fr 1fr", gap:6, background:T.bgAlt, borderRadius:6, padding:"8px 12px", marginBottom:4 }}>
        {["Farm category","Farm business","Wages/salary","Nonfarm business","Transfers/other"].map((h,i) => (<div key={i} style={{ fontSize:10.5, fontWeight:700, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.04em", textAlign:i===0?"left":"center" }}>{h}</div>))}
      </div>
      {INCOME_BENCHMARK.map((row,i) => {
        const isHighlight = highlight && row.label===highlight.label;
        return (
          <div key={i} style={{ display:"grid", gridTemplateColumns:"1.3fr 1fr 1fr 1fr 1fr", gap:6, padding:"10px 12px", borderBottom:`1px solid ${T.div}`, alignItems:"center", background:isHighlight?T.greenL:"transparent", borderRadius:isHighlight?6:0 }}>
            <div><div style={{ fontSize:12.5, fontWeight:600, color:T.navy }}>{row.label}</div><div style={{ fontSize:10.5, color:T.fgS }}>{row.sub}</div></div>
            <div style={{ fontSize:12.5, textAlign:"center", fontWeight:isHighlight?700:400 }}>{row.farm}</div>
            <div style={{ fontSize:12.5, textAlign:"center", fontWeight:isHighlight?700:400 }}>{row.wages}</div>
            <div style={{ fontSize:12.5, textAlign:"center", fontWeight:isHighlight?700:400, color:isHighlight?T.dgreen:T.navy }}>{row.nonfarm}</div>
            <div style={{ fontSize:12.5, textAlign:"center", fontWeight:isHighlight?700:400 }}>{row.transfers}</div>
          </div>
        );
      })}
      {highlight && <div style={{ marginTop:12 }}><Flag type="info">Farms in your revenue tier typically draw <b>{highlight.nonfarm}</b> of household income from nonfarm business ventures. Use this as a rough target as you weigh how much diversification makes sense for your operation.</Flag></div>}
    </div>
  );
}

// ──────────────────────────────���──────────────���──────���───────────────────────
// RD STAGE 2 — Goal alignment
// ──────────────────────────────��──────�����������───────────────────────────────────────
function RD2({ rd, setRData }) {
  const g = rd.data.goals2 || {};
  const set = (f,v) => setRData(s => ({ ...s, goals2:{ ...(s.goals2||{}), [f]:v } }));
  const Qs = [
    { key:"trigger", title:"What is prompting you to think about diversification?", opts:[["income","Add a new income stream","Grow total revenue beyond the primary commodity"],["risk","Reduce commodity price dependence","One bad year in grain or milk prices is too much exposure"],["assets","Put underutilized assets to work","Land, equipment or facilities that could generate more"],["succession","Build something to pass on","Diversification as part of a legacy and transition plan"],["curiosity","Understand my options first","No specific trigger — want to see what's possible"]] },
    { key:"horizon", title:"What time horizon are you planning for?", opts:[["1yr","First revenue within 12 months","Need results quickly"],["3yr","Building toward a 3-year plan","Willing to invest in groundwork now"],["5yr","Long-term structural change","A fundamental shift in how the farm generates income"]] },
    { key:"capitalAppetite", title:"How much capital are you willing to invest?", opts:[["zero","$0 — no-capital paths only","Revenue from existing assets only"],["low","Under $10K","Small pilot investment"],["medium","$10K–$50K","Moderate investment if the return case is clear"],["high","$50K+","Meaningful investment for the right opportunity"]] },
    { key:"timeAppetite", title:"How much personal time can you commit?", opts:[["minimal","Less than 5 hours/week","Largely passive or handled by existing labor"],["moderate","5–15 hours/week","Can add a side activity without sacrificing core operations"],["significant","15+ hours/week","Willing to restructure around a new primary activity"]] },
  ];
  const Radio = ({ on }) => <div style={{ width:18, height:18, borderRadius:"50%", border:`2px solid ${on?T.blue:T.border}`, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>{on && <div style={{ width:8, height:8, borderRadius:"50%", background:T.blue }} />}</div>;
  const optSty = (on) => ({ padding:"13px 15px", borderRadius:8, border:on?`2px solid ${T.blue}`:`1px solid ${T.border}`, cursor:"pointer", background:on?T.blueL:"#fff", marginBottom:8, transition:"all .12s" });
  return (
    <div>
      <Head eyebrow="Revenue Diversification · Stage 3" title="Goal alignment" sub="These answers shape which opportunities surface and how aggressively they are prioritized." />
      {Qs.map(q => (
        <div key={q.key} style={cardStyle()}>
          <div style={cardLblStyle()}>{q.title}</div>
          {q.opts.map(([val,title,desc]) => (
            <div key={val} style={optSty(g[q.key]===val)} onClick={()=>set(q.key,val)}>
              <div style={{ display:"flex", alignItems:"center", gap:10 }}><Radio on={g[q.key]===val} /><div><div style={{ fontSize:13.5, fontWeight:600, color:g[q.key]===val?T.blue:T.navy, marginBottom:1 }}>{title}</div><div style={{ fontSize:11.5, color:T.fgS, lineHeight:1.4 }}>{desc}</div></div></div>
            </div>
          ))}
        </div>
      ))}
      <div style={cardStyle({ borderTop:`4px solid ${T.moss}` })}>
        <div style={cardLblStyle()}>Income and opportunity lens</div>
        <p style={{ fontSize:13, color:T.fgM, lineHeight:1.55, marginTop:0 }}>Diversification is not limited to a new farm enterprise. Off-farm wages, a spouse&apos;s income, a part-time job, buying an existing ag-adjacent business, or collaborating with another farm can all improve the household&apos;s revenue mix.</p>
        {legRow("What off-farm income or work is already part of the household picture, or could realistically be added?", <textarea style={inputStyle({ minHeight:62 })} value={g.offFarmIncome||""} onChange={e=>set("offFarmIncome",e.target.value)} placeholder="W-2 income, spouse income, consulting, part-time work, or none." />)}
        {legRow("Which possibility is worth exploring first?", <select style={inputStyle()} value={g.opportunityMode||""} onChange={e=>set("opportunityMode",e.target.value)}><option value="">Select</option><option value="farm">A new on-farm enterprise</option><option value="offFarm">Off-farm income or service work</option><option value="collaboration">A partnership or collaboration with another farm</option><option value="acquisition">Acquire an existing ag-adjacent business</option><option value="unsure">I need to widen the opportunity set first</option></select>)}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// RD STAGE 3 — Human capital, assets & financial capital
// ────────────────────────────────────────────────────────────────────────────
function CrewSkillsCard({ rd, setRData }) {
  const crew = rd.data.crewSkills || [];
  const toggleSkill = (id) => setRData(s => { const cur = s.crewSkills || []; return { ...s, crewSkills: cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id] }; });
  const setFlag = (k) => setRData(s => ({ ...s, [k]: !s[k] }));
  const unlocked = OPPS.filter(o => CREW_SKILLS.some(c => crew.includes(c.id) && c.opps.includes(o.id)));
  const th = { padding:"9px 12px", fontSize:12, fontWeight:700, color:"#fff", background:T.blue, textAlign:"left" };
  const td = { padding:"10px 12px", fontSize:12.5, color:T.fg, lineHeight:1.45, borderTop:`1px solid ${T.border}`, verticalAlign:"top" };
  const Toggle = ({ k, title, sub }) => {
    const on = !!rd.data[k];
    return (
      <button type="button" role="switch" aria-checked={on} onClick={() => setFlag(k)} style={{ display:"flex", alignItems:"flex-start", gap:10, textAlign:"left", padding:"12px 14px", border:`1.5px solid ${on ? T.blue : T.border}`, borderRadius:8, background:on ? T.blueL : "#fff", cursor:"pointer", flex:"1 1 260px" }}>
        <span aria-hidden="true" style={{ width:30, height:17, borderRadius:999, background:on ? T.blue : T.border, position:"relative", flexShrink:0, marginTop:2, transition:"background .15s" }}><span style={{ position:"absolute", top:2, left:on ? 15 : 2, width:13, height:13, borderRadius:"50%", background:"#fff", transition:"left .15s" }} /></span>
        <span><span style={{ display:"block", fontSize:13, fontWeight:700, color:T.navy }}>{title}</span><span style={{ display:"block", fontSize:12, color:T.fgM, lineHeight:1.45, marginTop:2 }}>{sub}</span></span>
      </button>
    );
  };
  return (
    <div style={cardStyle({ borderTop:`4px solid ${T.moss}` })}>
      <div style={{ fontSize:11, fontWeight:700, color:T.green, textTransform:"uppercase", letterSpacing:"0.12em", marginBottom:4 }}>Optimizing for employees</div>
      <div style={{ fontSize:20, fontWeight:800, color:T.navy, lineHeight:1.2, marginBottom:4 }}>The crew&apos;s skills are a second product</div>
      <p style={{ fontSize:13, color:T.fgM, lineHeight:1.55, marginTop:0, marginBottom:16 }}>Industries short on small contractors need work that farm crews can be trained into. Check the skills your crew already has. Matching paths move up in Opportunity mapping.</p>
      <div style={{ display:"grid", gridTemplateColumns:"minmax(200px,240px) 1fr", gap:16, alignItems:"stretch" }}>
        <div style={{ background:T.navy, borderRadius:10, padding:"18px 20px", display:"flex", flexDirection:"column", gap:14 }}>
          {CREW_STATS.map((s, i) => (
            <div key={s.value} style={{ paddingTop:i ? 14 : 0, borderTop:i ? "1px solid rgba(255,255,255,0.15)" : "none" }}>
              <div style={{ fontSize:30, fontWeight:800, color:s.color, lineHeight:1.05 }}>{s.value}</div>
              <div style={{ fontSize:12.5, color:"rgba(255,255,255,0.85)", lineHeight:1.45, marginTop:4 }}>{s.label}</div>
            </div>
          ))}
        </div>
        <div style={{ border:`1px solid ${T.border}`, borderRadius:10, overflow:"hidden", alignSelf:"start" }}>
          <table style={{ width:"100%", borderCollapse:"collapse" }}>
            <thead><tr><th style={{ ...th, width:44 }}><span className="sr-only">Crew has this skill</span></th><th style={th}>Farm skill</th><th style={th}>Trains into</th><th style={th}>Main training gap</th></tr></thead>
            <tbody>
              {CREW_SKILLS.map((c, i) => {
                const on = crew.includes(c.id);
                return (
                  <tr key={c.id} onClick={() => toggleSkill(c.id)} style={{ cursor:"pointer", background:on ? T.greenL : i % 2 ? T.bgAlt : "#fff" }}>
                    <td style={{ ...td, textAlign:"center" }}><input type="checkbox" checked={on} onChange={() => toggleSkill(c.id)} onClick={e => e.stopPropagation()} aria-label={`Crew has ${c.role}`} /></td>
                    <td style={{ ...td, fontWeight:on ? 700 : 500, color:T.navy }}>{c.role}</td>
                    <td style={td}>{c.trains}</td>
                    <td style={{ ...td, color:T.fgM }}>{c.gap}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <div style={{ display:"flex", gap:10, flexWrap:"wrap", marginTop:16 }}>
        <Toggle k="ownerTimeBound" title="My own time is the binding constraint" sub="Favor work a trained employee can lead. 10 of 12 farmers interviewed struggle to find and keep skilled labor." />
        <Toggle k="yearRoundGoal" title="Turn seasonal hires into year-round jobs" sub="Favor work that is busiest when fields are quiet and pull back on paths that compete with planting and harvest." />
      </div>
      {unlocked.length > 0 && <div style={{ marginTop:14 }}><Flag type="ok">Your crew&apos;s skills point to: {unlocked.map(o => o.label).join(", ")}.</Flag></div>}
      <p style={{ fontSize:12, color:T.fgM, lineHeight:1.55, margin:"14px 0 0" }}><b style={{ color:T.navy }}>Protecting your workforce:</b> data center jobs pay about 32% more than other construction work, which pulls skilled people off farms. Offering a path into skilled-trades work in the off-season diversifies the farm and helps keep your crew. Drone spraying is commoditizing (custom rates fell from $22–$25 to about $13 an acre), so it isn&apos;t listed here.</p>
    </div>
  );
}

const CAL_LEVEL_COLOR = [T.dgreen, T.green, T.amber, T.red];
const fmtWindow = (w) => !w || !w.run ? "none" : w.run >= 12 ? "all year" : `${w.run} month${w.run===1?"":"s"} (${MONTHS_SHORT[w.start]}${w.run>1?`–${MONTHS_SHORT[w.end]}`:""})`;

function LeverHeader({ cat, score, mode }) {
  const meta = LEVER_META[cat]; const has = Number.isFinite(score);
  return (
    <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", marginBottom:16, gap:12, flexWrap:"wrap" }}>
      <div><div style={{ fontSize:17, fontWeight:700, marginBottom:2 }}>{meta.label}</div><div style={{ fontSize:12.5, color:T.fgM }}>{meta.desc}</div></div>
      <div style={{ textAlign:"right", flexShrink:0 }}>
        <div style={{ fontSize:22, fontWeight:800, color:has ? leverScoreColor(score) : T.fgS }}>{has ? `${score} / 100` : "—"}</div>
        <div style={{ display:"flex", gap:6, justifyContent:"flex-end", alignItems:"center" }}>
          {has && <span style={{ fontSize:11, fontWeight:600, color:leverScoreColor(score) }}>{LEVER_BUCKET_LABEL[leverBucket(score)]}</span>}
          <span style={{ fontSize:10, fontWeight:700, padding:"2px 7px", borderRadius:999, background:mode==="objective"?T.greenL:T.bgAlt, color:mode==="objective"?T.dgreen:T.fgS }}>{LEVER_MODE_LABEL[mode]}</span>
        </div>
      </div>
    </div>
  );
}

// Every derived sub-score shows the figure that produced it, so nothing reads as a black box.
function DerivationRows({ rows, total, totalLabel, color }) {
  return (
    <div style={{ border:`1px solid ${T.border}`, borderRadius:8, overflow:"hidden", marginTop:14 }}>
      {rows.map((r, i) => (
        <div key={r.id} style={{ display:"grid", gridTemplateColumns:"minmax(150px,1.4fr) minmax(120px,1.2fr) 72px", gap:10, alignItems:"center", padding:"8px 12px", borderTop:i?`1px solid ${T.border}`:"none", background:i%2?T.bgAlt:"#fff", opacity:r.skipped?0.55:1 }}>
          <span style={{ fontSize:12.5, fontWeight:600, color:T.navy }}>{r.label}</span>
          <span style={{ fontSize:11.5, color:T.fgM }}>{r.skipped ? "Not applicable, excluded" : r.measure || "Not answered"}{!r.skipped && r.check && <span style={{ display:"block", fontSize:11, color:T.amberT, fontWeight:600, marginTop:2 }}>{r.check}</span>}</span>
          <span style={{ fontSize:12.5, fontWeight:700, textAlign:"right", color:r.score===null||r.skipped?T.fgS:color }}>{r.skipped||r.score===null ? "—" : `${r.score} / 100`}</span>
        </div>
      ))}
      <div style={{ display:"flex", justifyContent:"flex-end", alignItems:"baseline", gap:10, padding:"9px 12px", borderTop:`2px solid ${T.border}`, background:"#fff" }}>
        <span style={{ fontSize:11.5, fontWeight:700, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.05em" }}>{totalLabel||"Lever"}</span>
        <span style={{ fontSize:14, fontWeight:800, color:Number.isFinite(total)?color:T.fgS, width:72, textAlign:"right" }}>{Number.isFinite(total) ? `${total} / 100` : "—"}</span>
      </div>
    </div>
  );
}

function CountField({ label, hint, value, onChange, unit, min=0, max }) {
  return legRow(label, (
    <div>
      <div style={{ display:"flex", alignItems:"center", gap:8 }}>
        <input type="number" inputMode="numeric" min={min} max={max} value={value ?? ""} onChange={e=>onChange(e.target.value === "" ? null : e.target.value)} style={inputStyle({ maxWidth:200 })} aria-label={label} />
        {unit && <span style={{ fontSize:12, color:T.fgM }}>{unit}</span>}
      </div>
      {hint && <div style={{ fontSize:11, color:T.fgS, fontStyle:"italic", marginTop:4, lineHeight:1.45 }}>{hint}</div>}
    </div>
  ));
}

function ChoiceField({ label, value, onChange, options, hint }) {
  return legRow(label, (
    <div>
      <div role="radiogroup" aria-label={label} style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
        {options.map(([v, text]) => { const on = value === v; return <button key={String(v)} type="button" role="radio" aria-checked={on} onClick={()=>onChange(on ? null : v)} style={{ padding:"6px 13px", borderRadius:999, border:`1.5px solid ${on?T.blue:T.border}`, cursor:"pointer", fontSize:12, fontWeight:600, background:on?T.blue:"#fff", color:on?"#fff":T.fgM }}>{text}</button>; })}
      </div>
      {hint && <div style={{ fontSize:11, color:T.fgS, fontStyle:"italic", marginTop:4, lineHeight:1.45 }}>{hint}</div>}
    </div>
  ));
}

// Starting patterns by operation type. Labeled as a starting point and the score carries a
// marker until at least one month has been changed by hand, so nobody accepts one blindly.
const CALENDAR_PRESETS = [
  { id:"rowcrop", label:"Row crop", cal:[1,1,2,3,3,2,1,2,3,3,2,1] },
  { id:"dairy", label:"Dairy", cal:[2,2,2,2,2,2,2,2,2,2,2,2] },
  { id:"cowcalf", label:"Cow-calf", cal:[1,2,3,3,2,2,2,2,2,2,1,1] },
  { id:"orchard", label:"Orchard", cal:[1,1,2,2,2,1,2,3,3,3,1,0] },
];

// Phones get a row-per-month layout with four labeled buttons: a 12-cell strip is 19–22px
// per cell on a phone, well under a 44px tap target, and a mis-tap on tap-to-cycle costs
// three more taps to undo. No horizontal scroll either way.
const useIsNarrow = (bp = 768) => {
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.innerWidth < bp);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia(`(max-width: ${bp - 1}px)`);
    const on = () => setNarrow(mq.matches);
    on();
    if (mq.addEventListener) mq.addEventListener("change", on); else mq.addListener(on);
    return () => { if (mq.removeEventListener) mq.removeEventListener("change", on); else mq.removeListener(on); };
  }, [bp]);
  return narrow;
};

function CommitmentCalendar({ calendar, presetLabel, onCycle, onSet, onPreset, onClear, window, flatOut }) {
  const narrow = useIsNarrow(768);
  const cal = calendar || Array(12).fill(null);
  return (
    <div>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline", gap:10, flexWrap:"wrap", marginBottom:8 }}>
        <div style={{ fontSize:12.5, fontWeight:600, color:T.navy }}>How committed is the operation in each month?{narrow ? "" : " Tap a month to cycle Light, Moderate, Busy, Flat out."}</div>
        {calendar && <button type="button" onClick={onClear} style={{ ...btnStyle("outline"), fontSize:11, padding:"6px 12px", minHeight:36 }}>Clear calendar</button>}
      </div>
      <div style={{ display:"flex", alignItems:"center", gap:6, flexWrap:"wrap", marginBottom:10 }}>
        <span style={{ fontSize:11.5, color:T.fgM }}>Start from a typical pattern, then adjust:</span>
        {CALENDAR_PRESETS.map(p => <button key={p.id} type="button" onClick={()=>onPreset(p)} style={{ padding:"6px 12px", minHeight:36, borderRadius:999, border:`1.5px solid ${presetLabel===p.label?T.blue:T.border}`, background:presetLabel===p.label?T.blueL:"#fff", color:T.navy, fontSize:12, fontWeight:600, cursor:"pointer" }}>{p.label}</button>)}
      </div>
      {narrow ? (
        <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
          {cal.map((v, i) => (
            <div key={i} role="radiogroup" aria-label={`${MONTHS_LONG[i]} commitment`} style={{ display:"flex", alignItems:"center", gap:6 }}>
              <span style={{ width:38, flexShrink:0, fontSize:12.5, fontWeight:700, color:T.navy }}>{MONTHS_SHORT[i]}</span>
              {CALENDAR_LEVELS.map(l => { const on = v === l.v; return (
                <button key={l.v} type="button" role="radio" aria-checked={on} aria-label={`${MONTHS_LONG[i]}: ${l.label}`} onClick={()=>onSet(i, l.v)} style={{ flex:1, minWidth:0, minHeight:44, padding:"6px 2px", borderRadius:7, border:`1.5px solid ${on?CAL_LEVEL_COLOR[l.v]:T.border}`, background:on?CAL_LEVEL_COLOR[l.v]:"#fff", color:on?"#fff":T.fgM, fontSize:11.5, fontWeight:700, cursor:"pointer" }}>{l.label}</button>
              ); })}
            </div>
          ))}
        </div>
      ) : (
        <div style={{ display:"grid", gridTemplateColumns:"repeat(12, minmax(0,1fr))", gap:4 }}>
          {cal.map((v, i) => {
            const set = v !== null && v !== undefined; const lvl = set ? CALENDAR_LEVELS[v] : null;
            return (
              <button key={i} type="button" onClick={()=>onCycle(i)} aria-label={`${MONTHS_LONG[i]}: ${lvl ? lvl.label : "not set"}. Tap to change.`} style={{ display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:4, minHeight:48, padding:"8px 2px", borderRadius:7, border:`1.5px solid ${set?CAL_LEVEL_COLOR[v]:T.border}`, background:set?CAL_LEVEL_COLOR[v]:"#fff", color:set?"#fff":T.fgM, cursor:"pointer", minWidth:0 }}>
                <span style={{ fontSize:11, fontWeight:700 }}>{MONTHS_SHORT[i]}</span>
                <span style={{ fontSize:9.5, fontWeight:600, lineHeight:1.1, textAlign:"center" }}>{lvl ? lvl.label : "–"}</span>
              </button>
            );
          })}
        </div>
      )}
      <div style={{ display:"flex", gap:12, flexWrap:"wrap", marginTop:8 }}>
        {CALENDAR_LEVELS.map(l => <span key={l.v} style={{ display:"flex", alignItems:"center", gap:5, fontSize:11, color:T.fgM }}><span aria-hidden="true" style={{ width:10, height:10, borderRadius:3, background:CAL_LEVEL_COLOR[l.v], display:"inline-block" }} /><b style={{ color:T.navy }}>{l.label}</b> · {l.help}</span>)}
      </div>
      {calendar && <div style={{ marginTop:12, fontSize:13, fontWeight:700, color:T.navy }}>Longest open window: {fmtWindow(window)}</div>}
      {calendar && presetLabel && <div style={{ marginTop:4, fontSize:11.5, color:T.amberT, fontStyle:"italic" }}>Starting point from the {presetLabel} pattern. Change at least one month to make it yours; until then the score carries this marker.</div>}
      {!calendar && <div style={{ marginTop:12, fontSize:12, color:T.fgS, fontStyle:"italic" }}>Untouched calendars are treated as not answered, not as an average year.</div>}
      {flatOut && <div style={{ marginTop:10 }}><Flag type="danger">No open window anywhere in the year. Any new venture needs someone other than you to run it, or something existing has to come off the plate first.</Flag></div>}
    </div>
  );
}

function RD3({ rd, setRData, fa, setFA, goFA }) {
  const d = rd.data;
  const cap = capacityOf(d, fa);
  const report = capacityReportOf(d, fa);
  const { financial, assets, human, scores, modes } = report;
  // Asset counts are Financial Analysis data (they feed its asset utilization block),
  // so edits here write there; the other sections stay in Revenue Diversification.
  const setCap = (section, key, value) => section === "assets"
    ? setFA(s => ({ ...s, capacity:{ ...(s.capacity||{}), [key]:value } }))
    : setRData(s => { const c = s.capacity || {}; return { ...s, capacity:{ ...c, [section]:{ ...(c[section]||{}), [key]:value } } }; });
  // Any hand edit clears the preset marker; applying a preset sets it.
  const setCalendar = (cal, presetId = null) => setRData(s => ({ ...s, capacity:{ ...(s.capacity||{}), calendar:cal, calendarPreset:presetId } }));
  const cycleMonth = (i) => { const cur = cap.calendar || Array(12).fill(0); const next = cur.slice(); next[i] = (next[i] + 1) % 4; setCalendar(next); };
  const setMonth = (i, v) => { const cur = cap.calendar || Array(12).fill(0); const next = cur.slice(); next[i] = v; setCalendar(next); };
  const applyPreset = (p) => setCalendar(p.cal.slice(), p.id);
  const activePreset = cap.calendar ? CALENDAR_PRESETS.find(p => p.id === d.capacity?.calendarPreset) : null;
  const totalAcres = numOrNull(fa.s3vals?.acres);
  const anyMeasured = Object.values(modes).some(m => m === "objective");
  const allWeak = Object.values(scores).every(s => Number.isFinite(s) && s < 34);
  return (
    <div>
      <Head eyebrow="Revenue Diversification · Stage 4" title="Human capital, assets & financial capital" sub="Measured, not self-rated. Financial capital derives itself from Financial Analysis, assets come from counts you already know, and labor is a calendar rather than a guess. Every figure here can be compared against a peer group like for like." />

      <div style={cardStyle({ borderTop:`4px solid ${T.blue}` })}>
        <LeverHeader cat="risk" score={scores.risk} mode={modes.risk} />
        {!financial.faHasData && (
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:12, flexWrap:"wrap", padding:"12px 14px", background:T.blueL, borderRadius:8, marginBottom:4 }}>
            <span style={{ fontSize:12.5, color:T.navy, lineHeight:1.5 }}>Complete the financial data in Financial Analysis and this lever calculates itself.</span>
            <button type="button" onClick={()=>goFA(4)} style={{ ...btnStyle("outline"), fontSize:11.5, padding:"6px 14px" }}>Go to Financial Analysis →</button>
          </div>
        )}
        <DerivationRows rows={financial.rows} total={financial.score} color={LEVER_META.risk.color} />
        <div style={{ marginTop:16 }}>
          <CountField label="How much unused capacity is on your operating line right now?" hint="The amount you could draw today without asking for an increase. If you do not carry an operating line, enter 0." unit="$" value={cap.financial.unusedCreditLine ?? null} onChange={v=>setCap("financial","unusedCreditLine",v)} />
        </div>
      </div>

      <div style={cardStyle({ borderTop:`4px solid ${T.dgreen}` })}>
        <LeverHeader cat="asset" score={scores.asset} mode={modes.asset} />
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:12, flexWrap:"wrap", padding:"10px 14px", background:T.bgAlt, borderRadius:8, marginBottom:10 }}>
          <span style={{ fontSize:12, color:T.fgM, lineHeight:1.5 }}>These counts are shared with Financial Analysis, where they form the capacity row of the asset utilization block. Enter them in either place.</span>
          <button type="button" onClick={()=>goFA(5)} style={{ ...btnStyle("outline"), fontSize:11.5, padding:"6px 14px" }}>See asset utilization reading →</button>
        </div>
        <div style={{ display:"flex", gap:10, flexWrap:"wrap", marginBottom:6 }}>
          {[["hasStorableCrop","We grow a storable crop (grain, beans, hay)"],["ownsTrucks","We own trucks or trailers"]].map(([k,label]) => { const on = cap.assets[k] !== false; return <label key={k} style={{ display:"flex", alignItems:"center", gap:8, fontSize:12.5, color:T.navy, cursor:"pointer", padding:"8px 12px", border:`1px solid ${T.border}`, borderRadius:8, background:on?T.greenL:"#fff" }}><input type="checkbox" checked={on} onChange={e=>setCap("assets",k,e.target.checked)} />{label}</label>; })}
        </div>
        {cap.assets.hasStorableCrop !== false && (
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(240px,1fr))", gap:"0 16px" }}>
            <CountField label="How many bushels of on-farm storage do you have?" unit="bu" value={cap.assets.storageCapacityBu ?? null} onChange={v=>setCap("assets","storageCapacityBu",v)} />
            <CountField label="In a typical year, how many bushels do you produce?" unit="bu" value={cap.assets.typicalProductionBu ?? null} onChange={v=>setCap("assets","typicalProductionBu",v)} />
          </div>
        )}
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(240px,1fr))", gap:"0 16px" }}>
          <CountField label="In a typical year, how many weeks is your main equipment set not in use?" unit="weeks" max={52} value={cap.assets.equipmentIdleWeeks ?? null} onChange={v=>setCap("assets","equipmentIdleWeeks",v)} />
          <CountField label="How many acres are marginal, idle, or in a low-return use?" unit="acres" hint={totalAcres ? `Compared against ${Math.round(totalAcres).toLocaleString()} total acres from Financial Analysis.` : "Total acres come from Financial Analysis. Until they are entered this question is excluded, not scored zero."} value={cap.assets.marginalAcres ?? null} onChange={v=>setCap("assets","marginalAcres",v)} />
          <CountField label="Roughly how many square feet of building space is not in active use?" unit="sq ft" value={cap.assets.unusedBuildingSqFt ?? null} onChange={v=>setCap("assets","unusedBuildingSqFt",v)} />
          {cap.assets.ownsTrucks !== false && <CountField label="How many weeks a year are your trucks not hauling?" unit="weeks" max={52} value={cap.assets.truckIdleWeeks ?? null} onChange={v=>setCap("assets","truckIdleWeeks",v)} />}
        </div>
        <DerivationRows rows={assets.rows} total={assets.score} color={LEVER_META.asset.color} />
      </div>

      <div style={cardStyle({ borderTop:`4px solid ${T.tan}` })}>
        <LeverHeader cat="trust" score={scores.trust} mode={modes.trust} />
        <div style={{ fontSize:11, fontWeight:700, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:8 }}>Part A · Commitment calendar</div>
        <p style={{ fontSize:12.5, color:T.fgM, lineHeight:1.55, marginTop:0, marginBottom:12 }}>For labor the real constraint is not a quantity, it is a calendar. What matters is whether the open months are contiguous: a farm with a three-month winter opening can take on work a farm at constant &quot;moderate&quot; cannot.</p>
        <CommitmentCalendar calendar={cap.calendar} presetLabel={activePreset ? activePreset.label : null} onCycle={cycleMonth} onSet={setMonth} onPreset={applyPreset} onClear={()=>setCalendar(null)} window={human.window} flatOut={human.flatOut} />
        <div style={{ fontSize:11, fontWeight:700, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.08em", margin:"22px 0 8px" }}>Part B · Behavioral anchors</div>
        <p style={{ fontSize:12.5, color:T.fgM, lineHeight:1.55, marginTop:0, marginBottom:4 }}>Management judgment and relationships cannot be made objective, but they can be anchored to things that are countable.</p>
        <CountField label={BEHAVIOR_ITEMS[0].label} value={cap.behaviour.buyerCount ?? null} onChange={v=>setCap("behaviour","buyerCount",v)} />
        <ChoiceField label={BEHAVIOR_ITEMS[1].label} value={cap.behaviour.othersRunEnterprise ?? null} onChange={v=>setCap("behaviour","othersRunEnterprise",v)} options={[[true,"Yes"],[false,"No"]]} />
        <CountField label={BEHAVIOR_ITEMS[2].label} value={cap.behaviour.decisionMakers ?? null} onChange={v=>setCap("behaviour","decisionMakers",v)} />
        <ChoiceField label={BEHAVIOR_ITEMS[3].label} value={cap.behaviour.hiredRecently ?? null} onChange={v=>setCap("behaviour","hiredRecently",v)} options={[[true,"Yes"],[false,"No"]]} />
        <ChoiceField label={BEHAVIOR_ITEMS[4].label} value={cap.behaviour.successorInMgmt ?? null} onChange={v=>setCap("behaviour","successorInMgmt",v)} options={[["yes","Yes, in management"],["no","Involved, but labor only"],["none","No successor"]]} />
        <DerivationRows color={LEVER_META.trust.color} total={human.score} rows={[
          { id:"cal", label:"Commitment calendar (40%)", measure: human.calendarScore === null ? null : `Slack ${cap.calendar ? Math.round(cap.calendar.reduce((s,v)=>s+(3-v),0)/36*100) : 0}%, longest window ${human.window ? human.window.run : 0} mo`, score:human.calendarScore, check: activePreset ? `Unadjusted ${activePreset.label} starting pattern` : null },
          ...human.rows.map(r => ({ id:r.id, label:r.label.replace(/\?$/,""), measure: r.answered ? (typeof r.value === "boolean" ? (r.value ? "Yes" : "No") : r.id === "successorInMgmt" ? ({ yes:"In management", no:"Labor only", none:"No successor" })[r.value] : String(r.value)) : null, score:r.score })),
        ]} />
      </div>

      <div style={cardStyle({ borderTop:`4px solid ${T.blue}` })}>
        <div style={cardLblStyle()}>The right hands on the right work</div>
        <p style={{ fontSize:13, color:T.fgM, lineHeight:1.55, marginTop:0 }}>Farmers in the workshop emphasized that human capital is often the most leverageable asset. A new venture needs the right skills, motivation, personality, and decision style — not simply more labor.</p>
        {legRow("What strengths, experience, and competencies could this household leverage?", <textarea style={inputStyle({ minHeight:62 })} value={rd.data.humanStrengths||""} onChange={e=>setRData(s=>({ ...s, humanStrengths:e.target.value }))} placeholder="Record keeping, livestock, sales, mechanics, relationships, teaching, technology, etc." />)}
        {legRow("Who is best suited to lead the work, and what personality or working style matters?", <textarea style={inputStyle({ minHeight:62 })} value={rd.data.humanFit||""} onChange={e=>setRData(s=>({ ...s, humanFit:e.target.value }))} placeholder="Who likes uncertainty, selling, managing people, or building something new?" />)}
      </div>
      <CrewSkillsCard rd={rd} setRData={setRData} />
      {allWeak && anyMeasured && <Flag type="danger">All three levers score below 34 — only zero-capital, passive paths are appropriate until at least one lever is strengthened.</Flag>}
      {anyMeasured && (
        <div style={cardStyle({ borderTop:`4px solid ${T.green}` })}>
          <div style={cardLblStyle()}>Peer comparison measures</div>
          <p style={{ fontSize:12.5, color:T.fgM, lineHeight:1.55, marginTop:0, marginBottom:12 }}>The raw measures behind each lever, so a facilitator can compare your operation against a peer group on the same footing: &quot;your storage ratio is 1.1 against a group median of 1.3&quot; is a conversation a slider score can never support.</p>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(220px,1fr))", gap:14 }}>
            {[
              ["risk", financial.score, [["Current ratio", financial.raw.currentRatio===null?"—":`${financial.raw.currentRatio.toFixed(2)}x`],["Debt-to-asset", financial.raw.debtToAsset===null?"—":`${Math.round(financial.raw.debtToAsset)}%`],["WC to revenue", financial.raw.wcToRevenue===null?"—":`${Math.round(financial.raw.wcToRevenue)}%`],["Credit ratio", financial.raw.creditRatio===null?"—":financial.raw.creditRatio.toFixed(2)],["Revenue sources", String(financial.raw.sourceCount)]]],
              ["asset", assets.score, [["Storage ratio", assets.raw.storageRatio===null?"—":`${assets.raw.storageRatio.toFixed(2)}×`],["Equipment idle", assets.raw.equipmentIdleWeeks===null?"—":`${Math.round(assets.raw.equipmentIdleWeeks)} wk`],["Marginal acres", assets.raw.marginalAcreRatio===null?"—":`${Math.round(assets.raw.marginalAcreRatio*100)}%`],["Unused space", assets.raw.unusedSqFt===null?"—":`${Math.round(assets.raw.unusedSqFt).toLocaleString()} sq ft`],["Truck idle", assets.raw.truckIdleWeeks===null?"—":`${Math.round(assets.raw.truckIdleWeeks)} wk`]]],
              ["trust", human.score, [["Calendar score", human.raw.calendarScore===null?"—":String(human.raw.calendarScore)],["Longest free run", human.raw.longestFreeRun===null?"—":`${human.raw.longestFreeRun} mo`],["Buyers", human.raw.buyerCount===null?"—":String(human.raw.buyerCount)],["Decision makers", human.raw.decisionMakers===null?"—":String(human.raw.decisionMakers)]]],
            ].map(([cat, score, measures]) => {
              const meta = LEVER_META[cat];
              return (
                <div key={cat} style={{ border:`1px solid ${T.border}`, borderRadius:8, overflow:"hidden" }}>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"8px 12px", background:T.bgAlt }}><span style={{ fontSize:11, fontWeight:700, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.06em" }}>{meta.label}</span><span style={{ fontSize:12.5, fontWeight:800, color:Number.isFinite(score)?meta.color:T.fgS }}>{Number.isFinite(score) ? score : "—"}</span></div>
                  {measures.map(([k,v]) => <div key={k} style={{ display:"flex", justifyContent:"space-between", gap:8, padding:"6px 12px", borderTop:`1px solid ${T.border}`, fontSize:12 }}><span style={{ color:T.fgM }}>{k}</span><span style={{ fontWeight:700, color:T.navy }}>{v}</span></div>)}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────────────
// RD STAGE 4 — Opportunity mapping
// ───────────────────────────────────────────���─────────────────────────────────
const GROWTH_TIER_LABEL = { 1:"Tier 1 · Fastest structural growth", 2:"Tier 2 · Strong growth", 3:"Tier 3 · Steady & selective" };
const GROWTH_TIER_COLOR = { 1:T.dgreen, 2:T.blue, 3:T.tan };

function RD4({ rd, setRData, fa }) {
  const d = rd.data; const selected = d.selectedOpps || []; const b = d.baseline || {};
  const capacity = capacityReportOf(d, fa); const lev = capacity.scores;
  const [clusterFilter, setClusterFilter] = useState("all");
  const toggle = (id) => setRData(s => { const cur=s.selectedOpps||[]; return { ...s, selectedOpps: cur.includes(id)?cur.filter(x=>x!==id):[...cur,id] }; });
  const allOpps = scoredOpps(rd, fa);
  const opps = clusterFilter==="all" ? allOpps : allOpps.filter(o=>o.cluster===clusterFilter);
  const sizeBucket = sizeBucketFromTier(b.revTier);
  const faSignal = faFinancialSignal(fa.s3vals);
  return (
    <div>
      <Head eyebrow="Revenue Diversification · Stage 5" title="Opportunity mapping" sub="Ranked by fit with your three-lever profile, farm size, and goals. Select your top 2–3 to carry into the barrier and scenario stages." />
      {faSignal.distress && (
        <Flag type="warn">Your Financial Analysis shows financial strain (weak debt service coverage or negative net farm income) — this ranking now favors low-capital, low-effort, high-liquidity paths and pulls back higher-capital ones like processing or demolition. Stabilize the core operation before committing new capital.</Flag>
      )}
      {faSignal.strong && (
        <Flag type="ok">Your Financial Analysis shows solid debt service coverage and a healthy operating expense ratio — this ranking gives a modest boost to higher-capital, faster-growth paths, since your core operation has room to support them.</Flag>
      )}
      <div style={{ background:"#FAF6EC", border:`1px solid ${T.silver}`, borderRadius:10, padding:"14px 18px", marginBottom:16 }}>
        <div style={cardLblStyle()}>Your lever inputs</div>
        <div style={{ display:"flex", gap:26, flexWrap:"wrap" }}>
          {["asset","trust","risk"].map(k => (
            <div key={k} style={{ display:"flex", alignItems:"center", gap:9 }}>
              <div style={{ width:90, fontSize:12, fontWeight:600, color:T.fgM }}>{({asset:"Assets",trust:"Human",risk:"Financial"})[k]}</div>
              <div style={{ width:80, height:6, background:T.div, borderRadius:3, overflow:"hidden" }}><div style={{ height:"100%", width:`${leverPct(lev,k)}%`, background:leverColor(lev,k), borderRadius:3 }} /></div>
              <span style={{ fontSize:11.5, fontWeight:700, color:leverColor(lev,k) }}>{leverPct(lev,k)}%</span>
              {capacity.modes[k] !== "objective" && <span style={{ fontSize:10, color:T.fgS, fontStyle:"italic" }}>{LEVER_MODE_LABEL[capacity.modes[k]].toLowerCase()}</span>}
            </div>
          ))}
          {capacity.calendar && <div style={{ display:"flex", alignItems:"center", gap:7 }}><span style={{ fontSize:11.5, color:T.fgM }}>Open window:</span><span style={{ fontSize:11.5, fontWeight:700, color:T.navy }}>{capacity.human.window.run} month{capacity.human.window.run===1?"":"s"}</span></div>}
          {sizeBucket && <div style={{ display:"flex", alignItems:"center", gap:7, marginLeft:"auto" }}><span style={{ fontSize:11.5, color:T.fgM }}>Farm size:</span><span style={pillStyle("info")}>{sizeBucket} operation</span></div>}
        </div>
      </div>
      <div style={{ display:"flex", gap:6, flexWrap:"wrap", marginBottom:16 }}>
        <button onClick={()=>setClusterFilter("all")} style={{ padding:"6px 13px", borderRadius:999, border:`1.5px solid ${clusterFilter==="all"?T.blue:T.border}`, cursor:"pointer", fontSize:11.5, fontWeight:600, background:clusterFilter==="all"?T.blue:"#fff", color:clusterFilter==="all"?"#fff":T.fgM }}>All clusters ({allOpps.length})</button>
        {CLUSTERS.map(c => {
          const count = allOpps.filter(o=>o.cluster===c.id).length;
          const on = clusterFilter===c.id;
          return (<button key={c.id} onClick={()=>setClusterFilter(c.id)} title={c.note} style={{ padding:"6px 13px", borderRadius:999, border:`1.5px solid ${on?T.blue:T.border}`, cursor:"pointer", fontSize:11.5, fontWeight:600, background:on?T.blue:"#fff", color:on?"#fff":T.fgM }}>{c.id} ({count})</button>);
        })}
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>
        {opps.map(o => {
          const isSel = selected.includes(o.id); const fl = o.leverMatch>=60?"ready":o.leverMatch>=35?"caution":"foundation"; const fLabel = { ready:"Strong fit", caution:"Moderate fit", foundation:"Weak fit" }[fl];
          const dimmed = (o.entSpecific && !o.entMatch) || o.isExcluded;
          return (
            <div key={o.id} onClick={()=>toggle(o.id)} style={{ background:"#fff", border:isSel?`2px solid ${T.blue}`:`1px solid ${T.border}`, borderRadius:10, padding:18, cursor:"pointer", transition:"all .15s", opacity:dimmed?0.5:(o.capOk?1:0.75), boxShadow:isSel?"0 1px 3px rgba(14,28,57,.08)":"none" }}>
              <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", marginBottom:6, gap:8 }}>
                <div><div style={{ fontSize:16, fontWeight:700, color:isSel?T.blue:T.navy, lineHeight:1.15 }}>{o.label}</div><div style={{ fontSize:10, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.06em", marginTop:3, fontWeight:600 }}>{o.cluster}</div></div>
                <span style={pillStyle(fl)}>{fLabel}</span>
              </div>
              <div style={{ display:"flex", alignItems:"center", gap:6, marginBottom:10, flexWrap:"wrap" }}>
                <span style={{ fontSize:10, fontWeight:700, color:GROWTH_TIER_COLOR[o.growthTier] }}>● {GROWTH_TIER_LABEL[o.growthTier]}</span>
                {o.sizeFit && sizeBucket && o.sizeFit.includes(sizeBucket) && <span style={{ fontSize:10, fontWeight:700, color:T.dgreen }}>· Good fit for your farm size</span>}
                {dimmed && !o.isExcluded && <span style={{ fontSize:10, fontWeight:700, color:T.red }}>· Requires {o.entSpecific} enterprise</span>}
                {o.isExcluded && <span style={{ fontSize:10, fontWeight:700, color:T.red }}>· You already run this enterprise</span>}
                {o.isRelevant && <span style={{ fontSize:10, fontWeight:700, color:T.dgreen }}>· Complements your current enterprise</span>}
                {o.policyPrograms && <span style={{ fontSize:10, fontWeight:700, color:"#4338CA" }}>· Policy/grant program available</span>}
                {o.skillMatch && <span style={{ fontSize:10, fontWeight:700, color:T.dgreen }}>· Uses your crew&apos;s skills</span>}
                {o.employeeLed && <span style={{ fontSize:10, fontWeight:700, color:T.blue }}>· An employee can lead</span>}
                {o.offSeason && <span style={{ fontSize:10, fontWeight:700, color:T.blue }}>· Busiest when fields are quiet</span>}
                {o.seasonFit >= 1.1 && <span style={{ fontSize:10, fontWeight:700, color:T.dgreen }}>· Fits your open months</span>}
              </div>
                {o.seasonReason && <div style={{ fontSize:11.5, color:T.amberT, lineHeight:1.45, marginBottom:8, padding:"7px 10px", background:T.amberL, borderRadius:6 }}><span style={{ fontWeight:700 }}>Seasonal fit {o.seasonFit.toFixed(2)}×: </span>{o.seasonReason}</div>}
                {o.utilReason && <div style={{ fontSize:11.5, color:o.utilMult>1?T.dgreen:T.amberT, lineHeight:1.45, marginBottom:8, padding:"7px 10px", background:o.utilMult>1?T.greenL:T.amberL, borderRadius:6 }}><span style={{ fontWeight:700 }}>Asset utilization {o.utilMult.toFixed(2)}×: </span>{o.utilReason}</div>}
              <div style={{ fontSize:12.5, color:T.fgM, lineHeight:1.5, marginBottom:o.demand||o.watch?8:12 }}>{o.desc}</div>
              {o.demand && <div style={{ fontSize:11.5, color:T.navy, lineHeight:1.45, marginBottom:12 }}><span style={{ fontWeight:700 }}>Why demand is open: </span>{o.demand}</div>}
              {o.watch && <div style={{ fontSize:11.5, color:T.amberT, lineHeight:1.45, marginBottom:12 }}><span style={{ fontWeight:700 }}>Watch: </span>{o.watch}</div>}
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, marginBottom:10 }}><div style={{ fontSize:11.5, color:T.fgM }}><span style={{ fontWeight:600 }}>Time to revenue: </span>{o.time}</div><div style={{ fontSize:11.5, color:T.fgM }}><span style={{ fontWeight:600 }}>Capital: </span>{o.capital}</div></div>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, marginBottom:12 }}>
                <div style={{ fontSize:11.5, color:T.fgM, display:"flex", alignItems:"center", gap:5 }}><span style={{ fontWeight:600 }}>Regulatory load:</span>{[1,2,3,4,5].map(n=>(<span key={n} style={{ width:6, height:6, borderRadius:"50%", background:n<=o.reg?T.red:T.div, display:"inline-block" }}/>))}</div>
                <div style={{ fontSize:11.5, color:T.fgM, display:"flex", alignItems:"center", gap:5 }}><span style={{ fontWeight:600 }}>Season conflict:</span>{[1,2,3,4,5].map(n=>(<span key={n} style={{ width:6, height:6, borderRadius:"50%", background:n<=o.seasonal?T.amber:T.div, display:"inline-block" }}/>))}</div>
              </div>
              <div>
                <div style={{ fontSize:10.5, fontWeight:700, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:6 }}>Lever fit</div>
                {[["asset","Assets",T.dgreen],["trust","Human",T.tan],["risk","Financial",T.blue]].map(([k,label,color]) => {
                  const actual = Math.round(o.fit[k]/100*leverPct(lev,k));
                  return (
                    <div key={k} style={{ display:"flex", alignItems:"center", gap:8, marginBottom:4 }}>
                      <span style={{ fontSize:10.5, color:T.fgS, width:42 }}>{label}</span>
                      <div style={{ flex:1, height:5, background:T.div, borderRadius:3, position:"relative" }}><div style={{ position:"absolute", top:0, left:0, height:"100%", width:`${o.fit[k]}%`, background:color, opacity:0.22, borderRadius:3 }} /><div style={{ position:"absolute", top:0, left:0, height:"100%", width:`${actual}%`, background:color, borderRadius:3 }} /></div>
                      <span style={{ fontSize:10.5, color, fontWeight:700, width:30, textAlign:"right" }}>{actual}%</span>
                    </div>
                  );
                })}
              </div>
              {isSel && <div style={{ marginTop:10, fontSize:11.5, fontWeight:700, color:T.blue, display:"flex", alignItems:"center", justifyContent:"center", gap:5 }}><IconCheckSm color={T.blue} size={13} />Selected</div>}
            </div>
          );
        })}
      </div>
      {selected.length>0 && (<div style={{ marginTop:16 }}><Flag type="ok">{selected.length} path{selected.length>1?"s":""} selected: {selected.map(id=>{const o=OPPS.find(x=>x.id===id);return o&&o.label;}).filter(Boolean).join(", ")}.</Flag></div>)}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// RD STAGE 5 — Barrier identification
// ────────────────────────────────────────────────────────────────────────────
// Cross-cutting regulatory & compliance checklist — surfaces for any selected path with
// meaningful regulatory load (reg >= 3), independent of that path's specific barrier list.
const COMPLIANCE_ITEMS = {
  entity: "Confirm whether this venture needs its own legal entity (LLC) separate from the core farm, to contain liability.",
  insurance: "Review your farm liability policy — most diversification paths need an endorsement or a standalone policy, not just your existing coverage.",
  zoning: "Check local zoning and land-use rules before committing capital — some ventures (events, processing, demolition) need permits your county may not grant by default.",
  licensing: "Identify any state or federal licensing requirements (food safety, DOT authority, environmental permits) and their lead time.",
  insuranceGap: "Confirm whether standard crop insurance and farm safety-net programs still apply once you diversify — several programs have limited coverage for non-standard operations.",
};
function RD5({ rd, setRData }) {
  const d = rd.data; const selected = d.selectedOpps || []; const acked = d.barriersAcked || {}; const complianceAcked = d.complianceAcked || {};
  const ack = (id,i) => setRData(s => { const key=`${id}_${i}`; return { ...s, barriersAcked:{ ...(s.barriersAcked||{}), [key]:!(s.barriersAcked||{})[key] } }; });
  const ackCompliance = (key) => setRData(s => ({ ...s, complianceAcked:{ ...(s.complianceAcked||{}), [key]:!(s.complianceAcked||{})[key] } }));
  const sel = selected.map(id => OPPS.find(o=>o.id===id)).filter(Boolean);
  const maxReg = sel.length ? Math.max(...sel.map(o=>o.reg||1)) : 0;
  return (
    <div>
      <Head eyebrow="Revenue Diversification · Stage 6" title="Barrier & compliance review" sub="Known barriers and regulatory considerations for each selected path. Check each one to confirm you've reviewed it before proceeding." />
      {selected.length===0 && <Flag type="warn">No opportunities selected. Go back to Stage 5.</Flag>}
      <div style={cardStyle({ borderTop:`4px solid ${T.tan}` })}>
        <div style={cardLblStyle()}>Workshop questions to carry into every opportunity</div>
        <p style={{ fontSize:13, color:T.fgM, lineHeight:1.55, marginTop:0 }}>Use these prompts before treating a market idea as a strategy: separate a short-lived fad from a durable future, identify the legal and regulatory expertise you need, find an objective sounding board, and define how you would exit if the work no longer fits.</p>
        {legRow("What would make this opportunity durable rather than a fad, and what is the short-term test?", <textarea style={inputStyle({ minHeight:58 })} value={d.fadFuture||""} onChange={e=>setRData(s=>({ ...s, fadFuture:e.target.value }))} placeholder="Name the long-term customer, capability, or asset this test would build." />)}
        {legRow("Who will provide objective feedback and rural/ag-law guidance?", <textarea style={inputStyle({ minHeight:58 })} value={d.soundingBoard||""} onChange={e=>setRData(s=>({ ...s, soundingBoard:e.target.value }))} placeholder="A peer group, partner, attorney, accountant, extension advisor, or lender." />)}
        {legRow("What is the exit path if the opportunity does not work?", <textarea style={inputStyle({ minHeight:58 })} value={d.exitPlan||""} onChange={e=>setRData(s=>({ ...s, exitPlan:e.target.value }))} placeholder="Time limit, resale value, lease end, buyer, or stop-loss decision." />)}
      </div>
      {maxReg>=3 && (
        <div style={cardStyle({ borderTop:`4px solid ${T.amber}` })}>
          <div style={cardLblStyle()}><Apex color={T.amber} />Regulatory & compliance review — before you commit capital</div>
          <div style={{ fontSize:12.5, color:T.fgM, marginBottom:12, lineHeight:1.5 }}>At least one selected path carries meaningful regulatory load. Review these before signing contracts, leases, or making capital purchases.</div>
          {Object.entries(COMPLIANCE_ITEMS).map(([key,text]) => {
            const on = complianceAcked[key];
            return (
              <div key={key} onClick={()=>ackCompliance(key)} style={{ display:"flex", alignItems:"flex-start", gap:11, padding:"10px 0", borderBottom:`1px solid ${T.div}`, cursor:"pointer", opacity:on?0.6:1 }}>
                <div style={{ width:19, height:19, borderRadius:4, border:`1.5px solid ${on?T.amber:T.border}`, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0, marginTop:1, background:on?T.amber:"#fff", transition:"all .12s" }}>{on && <IconCheckSm />}</div>
                <span style={{ fontSize:12.5, color:on?T.fgS:T.navy, lineHeight:1.5, textDecoration:on?"line-through":"none" }}>{text}</span>
              </div>
            );
          })}
        </div>
      )}
      {sel.map(o => {
        const barriers = BARRIERS[o.id] || []; const allAck = barriers.every((_,i)=>acked[`${o.id}_${i}`]);
        return (
          <div key={o.id} style={cardStyle(allAck?{borderTop:`4px solid ${T.green}`}:{})}>
            <div style={{ display:"flex", alignItems:"center", gap:9, marginBottom:14 }}>
              <div style={{ fontSize:16, fontWeight:700 }}>{o.label}</div>
              {o.reg>=4 && <span style={pillStyle("vuln")}>High regulatory load</span>}
              {allAck && <span style={pillStyle("ready")}>All reviewed</span>}
            </div>
            {barriers.map((bar,i) => {
              const on = acked[`${o.id}_${i}`];
              return (
                <div key={i} onClick={()=>ack(o.id,i)} style={{ display:"flex", alignItems:"flex-start", gap:11, padding:"11px 0", borderBottom:i<barriers.length-1?`1px solid ${T.div}`:"none", cursor:"pointer", opacity:on?0.6:1 }}>
                  <div style={{ width:19, height:19, borderRadius:4, border:`1.5px solid ${on?T.dgreen:T.border}`, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0, marginTop:1, background:on?T.dgreen:"#fff", transition:"all .12s" }}>{on && <IconCheckSm />}</div>
                  <span style={{ fontSize:12.5, color:on?T.fgS:T.navy, lineHeight:1.5, textDecoration:on?"line-through":"none" }}>{bar}</span>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// RD STAGE 6 — Policy & grant enablers
// ─────────────────────────────────────────────────────────────────────────────
// Deliberately mirrors Barrier Identification's structure — same per-opportunity card
// layout, same checkbox-to-acknowledge pattern — but framed as tailwinds rather than
// obstacles: policy and grant programs that could actively support a selected path,
// not risks to plan around. Kept as its own stage rather than buried in the Action
// Plan, since knowing about a relevant program is a decision input, not an afterthought.
function RDPolicyEnablers({ rd, setRData }) {
  const d = rd.data; const selected = d.selectedOpps || []; const acked = d.policyAcked || {};
  const ack = (id,i) => setRData(s => { const key=`${id}_${i}`; return { ...s, policyAcked:{ ...(s.policyAcked||{}), [key]:!(s.policyAcked||{})[key] } }; });
  const sel = selected.map(id => OPPS.find(o=>o.id===id)).filter(Boolean);
  const selWithPrograms = sel.filter(o => o.policyPrograms && o.policyPrograms.length>0);
  return (
    <div>
      <Head eyebrow="Revenue Diversification · Stage 7" title="Policy & grant enablers" sub="Federal and state programs that could actively support your selected paths — grants, cost-share, and pending legislation worth tracking. Check each one to confirm you've reviewed it." />
      {selected.length===0 && <Flag type="warn">No opportunities selected. Go back to Stage 5.</Flag>}
      {selected.length>0 && selWithPrograms.length>0 && (
        <Flag type="warn">Program details reflect their status as of mid-2026 and are a starting point, not a guarantee — federal farm program funding, eligibility, and enrollment windows change often, and the current Farm Bill remains unresolved. Confirm current status with your local FSA/NRCS office, your Farm Credit advisor, or grants.gov before building a plan around any of them.</Flag>
      )}
      {selected.length>0 && selWithPrograms.length===0 && (
        <Flag type="info">No specific federal or state programs are currently mapped to your selected paths. That doesn't mean none exist — check with your local FSA/NRCS office or Farm Credit advisor, since program availability shifts by state and county.</Flag>
      )}
      {selWithPrograms.map(o => {
        const programs = o.policyPrograms || []; const allAck = programs.every((_,i)=>acked[`${o.id}_${i}`]);
        return (
          <div key={o.id} style={cardStyle(allAck?{borderTop:`4px solid ${T.green}`}:{ borderTop:`4px solid #4338CA` })}>
            <div style={{ display:"flex", alignItems:"center", gap:9, marginBottom:14 }}>
              <div style={{ fontSize:16, fontWeight:700 }}>{o.label}</div>
              {allAck && <span style={pillStyle("ready")}>All reviewed</span>}
            </div>
            {programs.map((p,i) => {
              const on = acked[`${o.id}_${i}`];
              return (
                <div key={i} onClick={()=>ack(o.id,i)} style={{ display:"flex", alignItems:"flex-start", gap:11, padding:"11px 0", borderBottom:i<programs.length-1?`1px solid ${T.div}`:"none", cursor:"pointer", opacity:on?0.6:1 }}>
                  <div style={{ width:19, height:19, borderRadius:4, border:`1.5px solid ${on?"#4338CA":T.border}`, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0, marginTop:1, background:on?"#4338CA":"#fff", transition:"all .12s" }}>{on && <IconCheckSm />}</div>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:12.5, fontWeight:700, color:on?T.fgS:"#3730A3", textDecoration:on?"line-through":"none", marginBottom:2 }}>{p.name}</div>
                    <div style={{ fontSize:11, color:T.fgS, marginBottom:3 }}>{p.agency}</div>
                    <span style={{ fontSize:12, color:on?T.fgS:T.navy, lineHeight:1.5 }}>{p.note}</span>
                  </div>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

// ────────────────────────���────────────────────────────────────────────────────
// RD STAGE 7 — Scenario comparison
// ──────────────����─────────────────────────────────────────────────────────────
const VALUES_ALIGNMENT_OPTS = [
  { id:"strong", label:"Strong fit", color:T.dgreen, bg:T.greenL },
  { id:"neutral", label:"Neutral", color:T.fgS, bg:T.div },
  { id:"tension", label:"Tension", color:T.red, bg:T.redL },
];
function RD6({ rd, setRData, profile }) {
  const d = rd.data; const selected = d.selectedOpps || []; const ranked = d.rankedOpps || []; const valuesAlignment = d.valuesAlignment || {};
  const setRank = (id,rank) => setRData(s => { const cur=(s.rankedOpps||[]).filter(x=>x.id!==id); return { ...s, rankedOpps:[...cur,{id,rank}] }; });
  const getRank = (id) => { const r=ranked.find(x=>x.id===id); return r?r.rank:0; };
  const setAlignment = (id,val) => setRData(s => ({ ...s, valuesAlignment:{ ...(s.valuesAlignment||{}), [id]:val } }));
  const sel = selected.map(id => OPPS.find(o=>o.id===id)).filter(Boolean);
  const hasValues = profile && (profile.values||profile.nearTerm||profile.longTerm||profile.advantage);
  if (selected.length===0) return (<div><Head eyebrow="Revenue Diversification · Stage 8" title="Scenario comparison" sub="Compare your selected paths side by side." /><Flag type="warn">No opportunities selected. Go back to Stage 5.</Flag><OpportunityCostLens financialSel={[]} physicalSel={[]} setRData={setRData} /></div>);
  const td = { padding:"11px 14px", fontSize:12.5, textAlign:"center", borderLeft:`1px solid ${T.div}` };
  const dotRow = (val,color) => (<div style={{ display:"flex", gap:3, justifyContent:"center" }}>{[1,2,3,4,5].map(n=>(<span key={n} style={{ width:6, height:6, borderRadius:"50%", background:n<=val?color:T.div, display:"inline-block" }}/>))}</div>);
  const rows = [{ label:"Time to revenue", vals:sel.map(o=>o.time) }, { label:"Capital required", vals:sel.map(o=>o.capital) }, { label:"Primary lever", vals:sel.map(o=>o.category) }];
  const financialSel = sel.filter(o=>o.cluster==="Financial Capital Deployment");
  const physicalSel = sel.filter(o=>o.cluster!=="Financial Capital Deployment");
  const tensionCount = sel.filter(o=>valuesAlignment[o.id]==="tension").length;
  return (
    <div>
      <Head eyebrow="Revenue Diversification · Stage 8" title="Scenario comparison" sub="Compare your selected paths side by side, then set your priority ranking." />
      <div style={cardStyle({ borderTop:`4px solid ${T.green}` })}>
        <div style={cardLblStyle()}>Your core values check</div>
        {hasValues ? (
          <>
            <div style={{ fontSize:12.5, color:T.fgM, marginBottom:12, lineHeight:1.5 }}>From your Farm Profile — worth holding next to each option below before you rank them.</div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:4 }}>
              {profile.values && <div style={{ background:T.bgAlt, borderRadius:8, padding:"10px 14px" }}><div style={{ fontSize:10.5, fontWeight:700, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:3 }}>Core values</div><div style={{ fontSize:12.5, color:T.navy }}>{profile.values}</div></div>}
              {profile.coreCompetency && <div style={{ background:T.bgAlt, borderRadius:8, padding:"10px 14px" }}><div style={{ fontSize:10.5, fontWeight:700, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:3 }}>Core competencies</div><div style={{ fontSize:12.5, color:T.navy }}>{profile.coreCompetency}</div></div>}
        {profile.advantage && <div style={{ background:T.bgAlt, borderRadius:8, padding:"10px 14px" }}><div style={{ fontSize:10.5, fontWeight:700, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:3 }}>Competitive advantage</div><div style={{ fontSize:12.5, color:T.navy }}>{profile.advantage}</div></div>}
              {profile.nearTerm && <div style={{ background:T.bgAlt, borderRadius:8, padding:"10px 14px" }}><div style={{ fontSize:10.5, fontWeight:700, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:3 }}>Near-term objectives</div><div style={{ fontSize:12.5, color:T.navy }}>{profile.nearTerm}</div></div>}
              {profile.longTerm && <div style={{ background:T.bgAlt, borderRadius:8, padding:"10px 14px" }}><div style={{ fontSize:10.5, fontWeight:700, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:3 }}>Long-term objectives</div><div style={{ fontSize:12.5, color:T.navy }}>{profile.longTerm}</div></div>}
            </div>
          </>
        ) : (
          <Flag type="info">Your Farm Profile doesn't have core values or objectives filled in yet — add them there and this check will pull them in automatically. In the meantime, rate alignment below from memory.</Flag>
        )}
      </div>
      <div style={{ overflowX:"auto" }}>
        <table style={{ width:"100%", borderCollapse:"collapse", background:"#fff", border:`1px solid ${T.border}`, borderRadius:10, overflow:"hidden" }}>
          <thead><tr style={{ background:T.navy }}>
            <td style={{ padding:"12px 14px", fontSize:11, fontWeight:700, color:"#fff", textTransform:"uppercase", letterSpacing:"0.06em" }}>Comparison</td>
            {sel.map(o => (<td key={o.id} style={{ padding:"12px 14px", textAlign:"center", borderLeft:"1px solid rgba(255,255,255,0.12)" }}><div style={{ fontSize:13.5, fontWeight:700, color:"#fff", lineHeight:1.2 }}>{o.label}</div></td>))}
          </tr></thead>
          <tbody>
            {rows.map((r,i) => (<tr key={i} style={{ background:i%2===0?T.bgAlt:"#fff" }}><td style={{ padding:"11px 14px", fontSize:12.5, fontWeight:600, color:T.fgM, borderRight:`1px solid ${T.border}` }}>{r.label}</td>{r.vals.map((v2,j)=>(<td key={j} style={td}>{v2}</td>))}</tr>))}
            <tr style={{ background:T.bgAlt }}>
              <td style={{ padding:"11px 14px", fontSize:12.5, fontWeight:600, color:T.fgM, borderRight:`1px solid ${T.border}` }}>Physical effort required</td>
              {sel.map(o => (<td key={o.id} style={td}>{dotRow(o.effort||3, T.tan)}</td>))}
            </tr>
            <tr style={{ background:"#fff" }}>
              <td style={{ padding:"11px 14px", fontSize:12.5, fontWeight:600, color:T.fgM, borderRight:`1px solid ${T.border}` }}>Liquidity of capital</td>
              {sel.map(o => (<td key={o.id} style={td}>{dotRow(o.liquidity||3, T.blue)}</td>))}
            </tr>
            <tr style={{ background:"#FAF6EC" }}>
              <td style={{ padding:"11px 14px", fontSize:12.5, fontWeight:600, color:T.fgM, borderRight:`1px solid ${T.border}` }}>12-month revenue ramp</td>
              {sel.map(o => (<td key={o.id} style={{ ...td, padding:"11px 8px" }}><div style={{ height:38, display:"flex", alignItems:"flex-end", gap:2, justifyContent:"center" }}>{(REV_RAMP[o.id]||[]).slice(0,12).map((v2,i)=>(<div key={i} style={{ width:7, height:`${v2*10}%`, minHeight:2, background:T.green, borderRadius:"1px 1px 0 0", opacity:0.55+(v2/80) }} />))}</div></td>))}
            </tr>
            <tr style={{ background:"#F3E8FF" }}>
              <td style={{ padding:"11px 14px", fontSize:12.5, fontWeight:600, color:T.fgM, borderRight:`1px solid ${T.border}` }}>Values alignment</td>
              {sel.map(o => (<td key={o.id} style={td}>
                <div style={{ display:"flex", justifyContent:"center", gap:4 }}>
                  {VALUES_ALIGNMENT_OPTS.map(opt => (<button key={opt.id} onClick={()=>setAlignment(o.id,opt.id)} title={opt.label} style={{ padding:"4px 8px", borderRadius:6, border:`1.5px solid ${valuesAlignment[o.id]===opt.id?opt.color:T.border}`, cursor:"pointer", fontSize:10, fontWeight:700, background:valuesAlignment[o.id]===opt.id?opt.bg:"#fff", color:valuesAlignment[o.id]===opt.id?opt.color:T.fgS }}>{opt.label}</button>))}
                </div>
              </td>))}
            </tr>
            <tr style={{ background:T.greenL }}>
              <td style={{ padding:"11px 14px", fontSize:12.5, fontWeight:700, color:"#2F6E28", borderRight:`1px solid ${T.border}` }}>Your priority rank</td>
              {sel.map(o => (<td key={o.id} style={td}><div style={{ display:"flex", justifyContent:"center", gap:5 }}>{sel.map((_,i) => (<button key={i} onClick={()=>setRank(o.id,i+1)} style={{ width:30, height:30, borderRadius:6, border:`1.5px solid ${getRank(o.id)===i+1?T.blue:T.border}`, cursor:"pointer", fontSize:13, fontWeight:700, background:getRank(o.id)===i+1?T.blue:"#fff", color:getRank(o.id)===i+1?"#fff":T.fgS }}>{i+1}</button>))}</div></td>))}
            </tr>
          </tbody>
        </table>
      </div>
      {tensionCount>0 && <div style={{ marginTop:16 }}><Flag type="warn">You flagged {tensionCount} selected path{tensionCount>1?"s":""} as in tension with your stated values or objectives. That doesn't mean rule it out — but it's worth naming the tradeoff explicitly before ranking it highly, and revisiting whether the near-term financial case is strong enough to justify it.</Flag></div>}
      <OpportunityCostLens financialSel={financialSel} physicalSel={physicalSel} setRData={setRData} />
    </div>
  );
}

// Opportunity-cost lens: always visible on Stage 7. When both a capital-only financial
// instrument and a sweat-equity venture are selected, it frames the real tradeoff — the
// same dollar of capital, deployed two different ways, with very different effort,
// liquidity, and correlation profiles. When no financial instrument is selected yet, it
// surfaces the five available instruments with a one-click way to add one to the comparison
// without leaving this stage.
const FINANCIAL_OPP_IDS = ["annuity","wholeLife","selfInsurance","retirementPlan","sellerFinancing"];
function OpportunityCostLens({ financialSel, physicalSel, setRData }) {
  const addToComparison = (id) => setRData(s => { const cur=s.selectedOpps||[]; return cur.includes(id) ? s : { ...s, selectedOpps:[...cur,id] }; });
  if (financialSel.length === 0) {
    const notSelected = OPPS.filter(o => FINANCIAL_OPP_IDS.includes(o.id));
    return (
      <div style={cardStyle({ borderTop:`4px solid ${T.blue}`, marginTop:16 })}>
        <div style={cardLblStyle()}><Apex color={T.blue} />Opportunity-cost lens — capital vs. sweat equity</div>
        <div style={{ fontSize:12.5, color:T.fgM, marginBottom:14, lineHeight:1.5 }}>None of your selected paths are financial instruments yet, so there's nothing to compare against your sweat-equity ventures. Add one below to see a side-by-side view — this won't remove anything you've already selected.</div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
          {notSelected.map(o => (
            <div key={o.id} style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:10, background:T.waterL, borderRadius:8, padding:"10px 14px" }}>
              <div><div style={{ fontSize:12.5, fontWeight:700, color:"#0A6E8C" }}>{o.label}</div><div style={{ fontSize:11, color:"#0A6E8C" }}>Effort {o.effort}/5 · Liquidity {o.liquidity}/5</div></div>
              <button onClick={()=>addToComparison(o.id)} style={{ ...btnStyle("outline","#0A6E8C"), fontSize:11, padding:"5px 11px", whiteSpace:"nowrap" }}>Add →</button>
            </div>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div style={cardStyle({ borderTop:`4px solid ${T.blue}`, marginTop:16 })}>
      <div style={cardLblStyle()}><Apex color={T.blue} />Opportunity-cost lens — capital vs. sweat equity</div>
      <div style={{ fontSize:12.5, color:T.fgM, marginBottom:14, lineHeight:1.5 }}>Financial instruments convert capital directly into future income or risk protection with minimal physical effort. Sweat-equity ventures require ongoing labor and management but can also build equity in a business you control. Neither is inherently better — the right mix depends on your time, capital, and risk tolerance.</div>
      {physicalSel.length > 0 ? (
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14, marginBottom:12 }}>
          <div style={{ background:T.waterL, borderRadius:8, padding:"14px 16px" }}>
            <div style={{ fontSize:13, fontWeight:700, color:"#0A6E8C", marginBottom:8 }}>Capital-only path{financialSel.length>1?"s":""}</div>
            {financialSel.map(o => (<div key={o.id} style={{ fontSize:12.5, color:"#0A6E8C", marginBottom:4 }}>• <b>{o.label}</b> — effort {o.effort||1}/5, liquidity {o.liquidity||1}/5</div>))}
          </div>
          <div style={{ background:T.wheatL||T.bgAlt, borderRadius:8, padding:"14px 16px" }}>
            <div style={{ fontSize:13, fontWeight:700, color:T.amberT, marginBottom:8 }}>Sweat-equity path{physicalSel.length>1?"s":""}</div>
            {physicalSel.map(o => (<div key={o.id} style={{ fontSize:12.5, color:T.amberT, marginBottom:4 }}>• <b>{o.label}</b> — effort {o.effort||3}/5, liquidity {o.liquidity||3}/5</div>))}
          </div>
        </div>
      ) : (
        <Flag type="info">All selected paths in this comparison are capital-only. Consider whether adding a sweat-equity venture from an earlier stage would give you a more diversified plan — or whether minimal-effort income is exactly what you're looking for at this stage of the operation.</Flag>
      )}
      <Flag type="warn">These are educational comparisons, not financial or insurance advice. Annuities, life insurance, self-insurance structures, and lending arrangements each carry contract terms, tax treatment, and suitability requirements that vary by individual situation — work with a licensed financial advisor, insurance professional, or your Farm Credit advisor before committing capital.</Flag>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// RD STAGE 7 — Financial reserves & sequencing
// ─────────────────────────────────────────────────────────────────────────────
// Distinct from Stage 5 (which opportunity to pursue): this stage is about capital
// placement and timing — where reserve money sits, and in what order to fund the
// equipment reserve, diversify income, and layer in longer-horizon investments.
function RD7({ rd, setRData, fa }) {
  const d = rd.data; const reserves = d.reserves || {};
  const setReserve = (patch) => setRData(s => ({ ...s, reserves:{ ...(s.reserves||{}), ...patch } }));
  const selected = d.selectedOpps || [];
  const selOpps = selected.map(id => OPPS.find(o=>o.id===id)).filter(Boolean);

  // Equipment replacement reserve gap calculator
  const usefulLife = parseFloat(reserves.usefulLife) || 0;
  const replacementCost = parseFloat(reserves.replacementCost) || 0;
  const currentContribution = parseFloat(reserves.currentContribution) || 0;
  const hasCalcData = usefulLife > 0 && replacementCost > 0;
  const requiredAnnual = hasCalcData ? replacementCost / usefulLife : null;
  const gap = hasCalcData ? requiredAnnual - currentContribution : null;
  const fundedPct = requiredAnnual ? Math.min(100, Math.round((currentContribution/requiredAnnual)*100)) : 0;
  const reserveFunded = hasCalcData && gap <= 0;

  // Sequencing status — derived from what the farmer has actually done elsewhere in the module
  const incomeOpps = selOpps.filter(o => o.cluster !== "Financial Capital Deployment");
  const longHorizonOpps = selOpps.filter(o => ["retirementPlan","agReit"].includes(o.id));
  const step1Done = hasCalcData && reserveFunded;
  const step2Done = incomeOpps.length > 0;
  const step3Done = longHorizonOpps.length > 0;

  const RESERVE_PRODUCTS = ["Dedicated equipment replacement savings account (separate from operating cash)","Money market accounts — liquid, modest yield, no lock-up","Laddered CDs — stagger maturities across 1–5 years so cash becomes available on a rolling basis as equipment ages","Farm Credit patronage/equity retention — some associations let members build equity through retained patronage dividends tied to their existing lending relationship"];
  const RISK_PRODUCTS = ["Whole Farm Revenue Protection","ARC/PLC elections","Cash-value life insurance — builds savings that can later be borrowed against for equipment, while also serving an estate-planning role"];

  return (
    <div>
      <Head eyebrow="Revenue Diversification · Stage 9" title="Beyond the balance sheet: building financial reserves for what's next" sub="Diversifying income is only half the equation. The other half is knowing where to put the money you've diversified — so it's there when a piece of equipment fails or a new opportunity shows up." />

      {/* Equipment reserve calculator */}
      <div style={cardStyle({ borderTop:`4px solid ${T.green}` })}>
        <div style={cardLblStyle()}>Equipment replacement reserve — funding gap calculator</div>
        <div style={{ fontSize:12.5, color:T.fgM, marginBottom:14, lineHeight:1.5 }}>Before chasing higher returns anywhere else, size a dedicated reserve to your equipment's expected useful life and replacement cost. This is the foundation everything else in this stage sits on top of.</div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:14, marginBottom:16 }}>
          <div><label style={labelStyle}>Expected useful life (years)</label><input type="number" style={inputStyle()} value={reserves.usefulLife||""} onChange={e=>setReserve({usefulLife:e.target.value})} placeholder="e.g., 10" /></div>
          <div><label style={labelStyle}>Estimated replacement cost</label><input type="number" style={inputStyle()} value={reserves.replacementCost||""} onChange={e=>setReserve({replacementCost:e.target.value})} placeholder="e.g., 350000" /></div>
          <div><label style={labelStyle}>Current annual reserve contribution</label><input type="number" style={inputStyle()} value={reserves.currentContribution||""} onChange={e=>setReserve({currentContribution:e.target.value})} placeholder="e.g., 20000" /></div>
        </div>
        {hasCalcData && (
          <>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:12, marginBottom:14 }}>
              <div style={{ background:T.bgAlt, borderRadius:8, padding:"12px 14px", textAlign:"center" }}>
                <div style={{ fontSize:10.5, fontWeight:700, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:4 }}>Required annual contribution</div>
                <div style={{ fontSize:20, fontWeight:800, color:T.navy }}>${Math.round(requiredAnnual).toLocaleString()}</div>
              </div>
              <div style={{ background:T.bgAlt, borderRadius:8, padding:"12px 14px", textAlign:"center" }}>
                <div style={{ fontSize:10.5, fontWeight:700, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:4 }}>Annual gap</div>
                <div style={{ fontSize:20, fontWeight:800, color:gap>0?T.red:T.dgreen }}>{gap>0?`$${Math.round(gap).toLocaleString()} short`:"Fully funded"}</div>
              </div>
              <div style={{ background:T.bgAlt, borderRadius:8, padding:"12px 14px", textAlign:"center" }}>
                <div style={{ fontSize:10.5, fontWeight:700, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:4 }}>% of target funded</div>
                <div style={{ fontSize:20, fontWeight:800, color:fundedPct>=100?T.dgreen:fundedPct>=60?T.amber:T.red }}>{fundedPct}%</div>
              </div>
            </div>
            <div style={{ height:8, background:T.div, borderRadius:4, overflow:"hidden", marginBottom:8 }}><div style={{ height:"100%", width:`${fundedPct}%`, background:fundedPct>=100?T.dgreen:fundedPct>=60?T.amber:T.red, borderRadius:4, transition:"width .3s" }} /></div>
            {gap>0 && <Flag type="warn">At your current contribution rate, you're ${Math.round(gap).toLocaleString()}/year short of fully funding this reserve by the time the equipment needs replacing.</Flag>}
            {reserveFunded && <Flag type="ok">Your reserve is on pace — consider whether the next dollar is better spent on income diversification or a longer-horizon investment.</Flag>}
          </>
        )}
        <div style={{ marginTop:14 }}>
          <div style={{ fontSize:11, fontWeight:700, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:8 }}>Where the reserve can sit</div>
          {RESERVE_PRODUCTS.map((p,i) => (<div key={i} style={{ fontSize:12.5, color:T.navy, padding:"6px 0", borderBottom:i<RESERVE_PRODUCTS.length-1?`1px solid ${T.div}`:"none" }}>• {p}</div>))}
        </div>
        <div style={{ marginTop:10 }}><Flag type="info">Pair your reserve timeline with Section 179 or bonus depreciation planning — coordinating when you buy with what's already saved maximizes the after-tax benefit.</Flag></div>
      </div>

      {/* Card 2 — Risk products */}
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Risk products that free up capital</div>
        <div style={{ fontSize:12.5, color:T.fgM, marginBottom:12, lineHeight:1.5 }}>Not every financial product is about growing money — some are about not needing as much of it sitting idle. Insurance and revenue protection tools reduce how large a cash cushion you need to hold against a bad year.</div>
        {RISK_PRODUCTS.map((p,i) => (<div key={i} style={{ fontSize:12.5, color:T.navy, padding:"6px 0", borderBottom:i<RISK_PRODUCTS.length-1?`1px solid ${T.div}`:"none" }}>• {p}</div>))}
      </div>

      {/* Card 3 — Income diversification vs your actual selections */}
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Income diversification before investment diversification</div>
        <div style={{ fontSize:12.5, color:T.fgM, marginBottom:12, lineHeight:1.5 }}>The highest-ROI move for most operations isn't a financial product at all — it's a new income line. Diversify how money comes in before diversifying where it sits once it's in.</div>
        {incomeOpps.length > 0 ? (
          <>
            <div style={{ fontSize:11.5, fontWeight:700, color:T.dgreen, marginBottom:8 }}>From your Stage 5 selections, these are income-diversification moves:</div>
            {incomeOpps.map(o => (<div key={o.id} style={{ fontSize:12.5, color:T.navy, padding:"5px 0" }}>✓ {o.label}</div>))}
          </>
        ) : (
          <Flag type="warn">None of your currently selected paths are income-diversification moves — everything selected so far is a financial instrument. Consider whether a land-based or value-added enterprise should come first.</Flag>
        )}
      </div>

      {/* Card 4 — Longer-horizon vehicles */}
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Longer-horizon investment vehicles</div>
        <div style={{ fontSize:12.5, color:T.fgM, marginBottom:12, lineHeight:1.5 }}>Once cash flow is stable and the reserve is funded, some operations layer in longer-horizon vehicles to build wealth outside the operation itself — a buffer that isn't tied to this year's yield or commodity price.</div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
          {OPPS.filter(o=>["agReit","retirementPlan"].includes(o.id)).map(o => {
            const isSel = selected.includes(o.id);
            return (<div key={o.id} style={{ background:isSel?T.greenL:T.bgAlt, border:`1px solid ${isSel?T.dgreen:T.border}`, borderRadius:8, padding:"12px 14px" }}>
              <div style={{ fontSize:12.5, fontWeight:700, color:T.navy, marginBottom:3 }}>{o.label}{isSel&&" ✓"}</div>
              <div style={{ fontSize:11.5, color:T.fgM, lineHeight:1.4 }}>{o.desc}</div>
            </div>);
          })}
        </div>
        <div style={{ fontSize:11.5, color:T.fgS, marginTop:10 }}>Ag-focused mutual funds and ETFs are another option here, though not modeled as a selectable path in Stage 5 since they're a standard brokerage product rather than an ag-specific opportunity.</div>
      </div>

      {/* Sequencing framework */}
      <div style={cardStyle({ background:T.navy, border:"none" })}>
        <div style={{ fontSize:11, fontWeight:700, letterSpacing:"0.1em", textTransform:"uppercase", color:T.green, marginBottom:12 }}>The order matters</div>
        {[
          { n:1, label:"Fund the reserve first", detail:"Laddered CDs or a money market account sized to your next equipment cycle.", done:step1Done },
          { n:2, label:"Diversify income before diversifying investments", detail:"New revenue lines reduce risk faster than a new asset class does.", done:step2Done },
          { n:3, label:"Layer in longer-horizon vehicles last", detail:"Once cash flow is stable and the reserve is no longer competing with this year's operating needs.", done:step3Done },
        ].map(s => (
          <div key={s.n} style={{ display:"flex", alignItems:"flex-start", gap:12, padding:"10px 0", borderBottom:s.n<3?"1px solid rgba(255,255,255,0.1)":"none" }}>
            <div style={{ width:24, height:24, borderRadius:"50%", background:s.done?T.green:"rgba(255,255,255,0.15)", color:s.done?T.navy:"rgba(255,255,255,0.5)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:12, fontWeight:800, flexShrink:0 }}>{s.done?"✓":s.n}</div>
            <div>
              <div style={{ fontSize:13, fontWeight:700, color:"#fff", marginBottom:2 }}>{s.label}</div>
              <div style={{ fontSize:12, color:"rgba(255,255,255,0.55)", lineHeight:1.4 }}>{s.detail}</div>
            </div>
          </div>
        ))}
      </div>
      <Flag type="warn">This is educational content, not financial advice. Coordinate reserve strategy, depreciation timing, and any investment vehicles with a licensed financial advisor, tax professional, or your Farm Credit advisor.</Flag>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// RD STAGE 8 — Action plan
// ─���───────────────────────────────────────────────────────────────────────────
function RD8({ rd, fa }) {
  const d = rd.data; const selected = d.selectedOpps || []; const ranked = d.rankedOpps || []; const b = d.baseline || {};
  const lev = leverScoresOf(rd, fa);
  const R = faRatiosOf(fa, d);
  const sel = selected.map(id => OPPS.find(o=>o.id===id)).filter(Boolean).sort((a,c) => { const ra=(ranked.find(r=>r.id===a.id)||{}).rank||99, rb=(ranked.find(r=>r.id===c.id)||{}).rank||99; return ra-rb; });
  const tierC = { r:{bg:T.redL,c:T.red}, a:{bg:T.amberL,c:T.amberT}, g:{bg:T.greenL,c:T.dgreen} };
  const rankColor = (i) => [T.blue,T.tan,T.dgreen][i] || T.fgS;
  const sc = faScoreOf(fa); const mfp = parseFloat(b.mfpScore) || sc;
  const summary = [["FA module","Complete"],["FA tier", faTierOf(fa)],["RD readiness", mfp>=3.5?"Ready":mfp>=2.5?"Caution":"Foundation first"],["Top RD path",(sel[0]&&sel[0].label)||"—"],["Assets",`${leverPct(lev,"asset")}% (${LEVER_BUCKET_LABEL[leverBucket(leverPct(lev,"asset"))]})`],["Human capital",`${leverPct(lev,"trust")}% (${LEVER_BUCKET_LABEL[leverBucket(leverPct(lev,"trust"))]})`],["Financial capital",`${leverPct(lev,"risk")}% (${LEVER_BUCKET_LABEL[leverBucket(leverPct(lev,"risk"))]})`]];
  const resources = [["Penn State","Advisory team assembly + insurance review"],["Purdue","Five-lever framework — price, production, cost, balance sheet, people"],["Ohio State","Whole-farm planning + succession"],["Iowa State","Equipment benchmarking for custom farming"],["UKY Center","Specialty crop diversification database"]];
  return (
    <div>
      <Head eyebrow="Revenue Diversification · Stage 10" title="Revenue Diversification action plan" sub="Your personalized diversification roadmap — ranked by the priority order you set in Stage 8." />
      <div style={{ background:T.navy, borderRadius:10, padding:"20px 24px", marginBottom:16 }}>
        <div style={{ fontSize:11, fontWeight:700, letterSpacing:"0.12em", textTransform:"uppercase", color:T.green, marginBottom:6, display:"flex", alignItems:"center", gap:7 }}>Both modules complete</div>
        <div style={{ fontSize:19, fontWeight:700, color:"#fff", marginBottom:5, lineHeight:1.2 }}>{sel.length>0 ? `${sel.length} diversification path${sel.length>1?"s":""} identified. ${sel[0].label} is your Priority 1.` : "No paths selected — revisit Stage 5."}</div>
        <div style={{ fontSize:12.5, color:"rgba(255,255,255,0.55)" }}>{(b.farmType||"Farm")}{b.revTier?` · ${b.revTier}`:""}</div>
      </div>
      {sel.map((o,idx) => {
        const acts = RD_ACTIONS[o.id] || [];
        return (
          <div key={o.id} style={cardStyle()}>
            <div style={{ display:"flex", alignItems:"center", gap:11, marginBottom:14, paddingBottom:12, borderBottom:`1px solid ${T.div}` }}>
              <div style={{ width:30, height:30, borderRadius:"50%", background:rankColor(idx), display:"flex", alignItems:"center", justifyContent:"center", fontSize:14, fontWeight:700, color:"#fff", flexShrink:0 }}>{idx+1}</div>
              <div><div style={{ fontSize:16, fontWeight:700 }}>{o.label}</div><div style={{ fontSize:11.5, color:T.fgS }}>{o.time} to first revenue · {o.capital}</div></div>
            </div>
            {acts.map((a,i) => {
              const tc = tierC[a.t];
              return (<div key={i} style={{ display:"flex", alignItems:"flex-start", gap:12, padding:"11px 0", borderBottom:i<acts.length-1?`1px solid ${T.div}`:"none" }}><div style={{ width:26, height:26, borderRadius:"50%", background:tc.bg, display:"flex", alignItems:"center", justifyContent:"center", fontSize:12, fontWeight:700, color:tc.c, flexShrink:0 }}>{i+1}</div><div><div style={{ fontSize:13, fontWeight:600, marginBottom:3 }}>{a.title}</div><div style={{ fontSize:12.5, color:T.fgM, lineHeight:1.5 }}>{a.d}</div></div></div>);
            })}
          </div>
        );
      })}
      <EfficiencyValueImpact sel={sel} lev={lev} ratios={R} />
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
        <div style={cardStyle({ marginBottom:0 })}>
          <div style={cardLblStyle()}>Land-grant advisory resources</div>
          {resources.map(([org,note],i) => (<div key={i} style={{ padding:"7px 0", borderBottom:i<resources.length-1?`1px solid ${T.div}`:"none" }}><span style={{ fontSize:12.5, fontWeight:700, color:T.blue }}>{org}: </span><span style={{ fontSize:12.5, color:T.fgM }}>{note}</span></div>))}
        </div>
        <div style={cardStyle({ marginBottom:0 })}>
          <div style={cardLblStyle()}>Module summary</div>
          {summary.map(([k,v2],i) => (<div key={i} style={{ display:"flex", justifyContent:"space-between", padding:"7px 0", borderBottom:i<summary.length-1?`1px solid ${T.div}`:"none" }}><span style={{ fontSize:11.5, color:T.fgM, fontWeight:600 }}>{k}</span><span style={{ fontSize:11.5, color:T.navy, fontWeight:600 }}>{v2}</span></div>))}
        </div>
      </div>
      <div style={{ background:T.navy, borderRadius:10, padding:14, textAlign:"center", marginTop:16 }}><div style={{ fontSize:11.5, color:"rgba(255,255,255,0.45)" }}>MFP Platform  /  Financial Analysis + Revenue Diversification  /  Idealyst Innovation  /  Farm Credit partnership</div></div>
    </div>
  );
}

// Step 8 of the diversification process: identify impact to efficiency & value —
// how the selected paths affect asset utilization, income-stream correlation, and
// whole-farm risk, not just the standalone economics of each opportunity.
// Which idle weeks and square feet the selected asset paths absorb, and the operating
// turnover that implies. Custom work rarely earns what the farm's own crop does per
// machine-week, so the added revenue is taken at half the farm's own rate and the
// result is labeled indicative.
const CUSTOM_WORK_RATE = 0.5;
const assetProjection = (sel, R) => {
  const raw = (R && R.assetUtilization && R.assetUtilization.capacity.raw) || {};
  const idle = raw.equipmentIdleWeeks ?? null, sqft = raw.unusedSqFt ?? null, storage = raw.storageRatio ?? null;
  const assetPaths = sel.filter(o => o.fit.asset >= ASSET_FIT_MIN);
  if (!assetPaths.length) return { assetPaths, idle, sqft, storage, weeksAbsorbed:null, sqftAbsorbed:null, usesStorage:false, turnoverNow:R ? R.opAssetTurnover : null, turnoverAfter:null };
  // Each path works the share of its demand months that its equipment fit implies.
  const demandWeeks = assetPaths.reduce((s,o) => s + (oppDemandMonths(o).length || 12) * 4.33 * (o.fit.asset/100), 0);
  const weeksAbsorbed = idle === null ? null : Math.min(idle, Math.round(demandWeeks));
  const usesBuildings = assetPaths.some(o => /rental|storage|facility|shop|event|meatproc|processing|agritour/i.test(o.id + " " + o.label));
  const sqftAbsorbed = sqft === null ? null : usesBuildings ? sqft : 0;
  const usesStorage = assetPaths.some(o => o.id === "storage");
  let turnoverAfter = null;
  if (weeksAbsorbed !== null && idle < 52 && R.opAssets > 0 && R.effGross > 0) {
    const revPerMachineWeek = R.effGross / (52 - idle);
    turnoverAfter = (R.effGross + revPerMachineWeek * weeksAbsorbed * CUSTOM_WORK_RATE) / R.opAssets * 100;
  }
  return { assetPaths, idle, sqft, storage, weeksAbsorbed, sqftAbsorbed, usesStorage, turnoverNow:R.opAssetTurnover, turnoverAfter };
};

function EfficiencyValueImpact({ sel, lev, ratios }) {
  if (sel.length === 0) return null;
  const proj = assetProjection(sel, ratios);
  const reading = ratios && ratios.assetUtilization ? ratios.assetUtilization.reading : null;
  const avgSeasonal = sel.reduce((s,o)=>s+(o.seasonal||3),0)/sel.length;
  const avgReg = sel.reduce((s,o)=>s+(o.reg||3),0)/sel.length;
  const usesAsset = sel.some(o=>o.fit.asset>=60);
  const usesTrust = sel.some(o=>o.fit.trust>=60);
  const usesRisk = sel.some(o=>o.fit.risk>=70);
  const leverCount = [usesAsset,usesTrust,usesRisk].filter(Boolean).length;
  const calendarFit = avgSeasonal<=2 ? { label:"Complements your calendar", tone:"ok", text:"These paths largely run outside your peak planting/harvest window — labor and equipment conflicts should be minimal." }
    : avgSeasonal>=4 ? { label:"Competes with fieldwork", tone:"warn", text:"These paths draw on the same labor and equipment windows as your core operation — plan capacity carefully before committing." }
    : { label:"Partial overlap", tone:"info", text:"Some seasonal overlap with core fieldwork exists — confirm labor and equipment availability during peak weeks." };
  const correlationNote = usesRisk
    ? "At least one selected path is intentionally counter-cyclical to commodity prices — this reduces whole-farm income correlation and should smooth cash flow across a full price cycle."
    : "Your selected paths lean toward asset or trust monetization rather than counter-cyclical income — they add revenue but may not reduce your exposure to a commodity price downturn.";
  return (
    <div style={cardStyle({ borderTop:`4px solid ${T.blue}` })}>
      <div style={cardLblStyle()}><Apex color={T.blue} />Efficiency & value impact</div>
      <div style={{ fontSize:12.5, color:T.fgM, marginBottom:14, lineHeight:1.5 }}>Beyond the standalone economics of each path, here's how this plan affects the efficiency and risk profile of the whole farm.</div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:12, marginBottom:14 }}>
        <div style={{ background:T.bgAlt, borderRadius:8, padding:"12px 14px" }}>
          <div style={{ fontSize:10.5, fontWeight:700, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:6 }}>Asset utilization</div>
          {!usesAsset && <div style={{ fontSize:12.5, color:T.navy, lineHeight:1.5 }}>This plan leans on relationships and expertise rather than the existing asset base, so idle weeks and space are unchanged.</div>}
          {usesAsset && proj.weeksAbsorbed === null && <div style={{ fontSize:12.5, color:T.navy, lineHeight:1.5 }}>{proj.assetPaths.length} selected path{proj.assetPaths.length===1?"":"s"} put existing equipment or facilities to work. Enter idle weeks in Financial Analysis to see how much of the idle year they absorb.</div>}
          {usesAsset && proj.weeksAbsorbed !== null && (
            <div style={{ fontSize:12.5, color:T.navy, lineHeight:1.5 }}>
              <div style={{ display:"flex", alignItems:"baseline", gap:6 }}><span style={{ fontSize:20, fontWeight:800 }}>{proj.weeksAbsorbed}</span><span>of {Math.round(proj.idle)} idle equipment weeks absorbed</span></div>
              {proj.sqftAbsorbed !== null && proj.sqftAbsorbed > 0 && <div>{Math.round(proj.sqftAbsorbed).toLocaleString()} sq ft of unused space put to use</div>}
              {proj.usesStorage && proj.storage !== null && <div>Storage at {proj.storage.toFixed(2)}× production opens to third-party grain</div>}
              {proj.turnoverAfter !== null && proj.turnoverNow !== null && <div style={{ marginTop:4, color:T.fgM }}>Operating asset turnover {Math.round(proj.turnoverNow)}% → about {Math.round(proj.turnoverAfter)}%, indicative at half your own revenue per machine-week.</div>}
              {reading && <div style={{ marginTop:4, fontSize:11.5, color:T.fgS, fontStyle:"italic" }}>Asset base reads &quot;{reading.label.toLowerCase()}&quot;.</div>}
            </div>
          )}
        </div>
        <div style={{ background:T.bgAlt, borderRadius:8, padding:"12px 14px" }}>
          <div style={{ fontSize:10.5, fontWeight:700, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:6 }}>Calendar fit</div>
          <div style={{ fontSize:12.5, color:T.navy, lineHeight:1.5 }}>{calendarFit.text}</div>
        </div>
        <div style={{ background:T.bgAlt, borderRadius:8, padding:"12px 14px" }}>
          <div style={{ fontSize:10.5, fontWeight:700, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:6 }}>Portfolio breadth</div>
          <div style={{ fontSize:12.5, color:T.navy, lineHeight:1.5 }}>{leverCount>=2 ? `Your selections draw on ${leverCount} of the 3 diversification levers — a genuinely diversified plan rather than one concentrated bet.` : "Your selections lean on a single lever — consider whether one more path from a different lever would strengthen the plan."}</div>
        </div>
      </div>
      <Flag type={calendarFit.tone}>{calendarFit.label}: {calendarFit.text}</Flag>
      <Flag type={usesRisk?"ok":"info"}>{correlationNote}</Flag>
      {avgReg>=3.5 && <Flag type="warn">Average regulatory load across your selected paths is high — budget extra time for entity setup, permitting, and insurance before revenue starts.</Flag>}
    </div>
  );
}

// ══════─═══════════════════════════════─══─═─═─═─════─═══════─═════─══════─═══
// FARM PROFILE — a single 360° farm view that fills in as the farmer completes
// onboarding and assessments, and feeds relevant fields back into FA, RD, and Risk
// so nothing has to be entered twice.
// ════════════��═════════════════════════════════════════════════���══════════════
const ENT_KEYWORDS = { grain:["corn","soy","soybean","wheat","grain","oats"], dairy:["dairy","milk"], beef:["cattle","beef","cow-calf","cow calf"], hogs:["hog","hogs","swine","pork"], perennials:["perennial","orchard","vineyard","agroforestry"], produce:["produce","vegetable","vegetables","market garden"], other:["other","mixed enterprise"] };
const matchEnterprisesFromText = (text) => {
  const t = (text||"").toLowerCase();
  return Object.entries(ENT_KEYWORDS).filter(([,kws]) => kws.some(k=>t.includes(k))).map(([id])=>id);
};
const revTierFromIncome = (income) => {
  const n = parseFloat(income);
  if (!n) return "";
  if (n < 500000) return "< $500K";
  if (n < 2000000) return "$500K – $2M";
  if (n < 5000000) return "$2M �� $5M";
  return "$5M+";
};

// Shared finding treatment: left accent rule, chip, heading, body, source line.
// Used by both the priority action findings and the Business at a glance sections
// so the two views read as one design language.
const FIND_COLOR = {
  s:   { b:T.moss,   bg:T.greenL,  c:T.dgreen },
  w:   { b:T.blue,   bg:T.blueL,   c:T.blue },
  o:   { b:"#4338CA",bg:"#EEF2FF", c:"#4338CA" },
  t:   { b:T.amber,  bg:T.amberL,  c:T.amberT },
  none:{ b:"#cfd5dd",bg:"#eceef2", c:T.fgS },
  neutral:{ b:T.silver, bg:"#eceef2", c:T.fgS },
};

const FindingBlock = ({ kind, tag, heading, source, children }) => {
  const fc = FIND_COLOR[kind] || FIND_COLOR.none;
  return (
    <div style={{ borderLeft:`2px solid ${fc.b}`, paddingLeft:14, marginBottom:15 }}>
      <span style={{ display:"inline-block", fontSize:9.5, letterSpacing:"0.12em", fontWeight:600, padding:"3px 8px", borderRadius:3, marginBottom:6, background:fc.bg, color:fc.c }}>{tag}</span>
      <h4 style={{ fontSize:14.5, marginBottom:4, color:T.fg }}>{heading}</h4>
      {children}
      {source && <p style={{ fontSize:12, color:T.fgS, margin:"5px 0 0" }}>{source}</p>}
    </div>
  );
};

// ═══════════════════─══─════════─═════════════════════════════════════════════
// ACTION PLAN — twelve business areas, ranked into three priorities
// ═════════════════════════════─══─═════════════════════════════════════─══════
// Areas map to one of the four MFP categories, and some map to a guided module.
// Ranking is weight-aware: a constraint area gates everything downstream, a value
// area produces the largest near-term lift, so neither is ranked on raw score alone.
const AP_CATS = {
  fundamentals: { label:"Business Fundamentals", score:44 },
  growth:       { label:"Sustainable Growth",    score:50 },
  production:   { label:"Production",            score:45 },
  legacy:       { label:"Legacy",                score:33 },
};

const AP_AREAS = [
  { n:1,  id:"vision",     label:"Strategic vision & planning",  cat:"fundamentals", score:2.7, weight:"standard",   module:null },
  { n:2,  id:"advantage",  label:"Competitive advantage",        cat:"fundamentals", score:3.2, weight:"standard",   module:null },
  { n:3,  id:"records",    label:"Records & data management",    cat:"fundamentals", score:3.0, weight:"standard",   module:"fa-records" },
  { n:4,  id:"workforce",  label:"Workforce planning",           cat:"fundamentals", score:1.3, weight:"standard",   module:"ts" },
  { n:5,  id:"finanalysis",label:"Financial analysis",           cat:"growth",       score:2.5, weight:"value",      module:"fa" },
  { n:6,  id:"market",     label:"Market analysis",              cat:"growth",       score:2.9, weight:"standard",   module:null },
  { n:7,  id:"incomediv",  label:"Income diversification",       cat:"growth",       score:2.2, weight:"value",      module:"rd" },
  { n:8,  id:"adoption",   label:"Adoption & efficiency",        cat:"production",   score:3.4, weight:"standard",   module:"ae" },
  { n:9,  id:"riskprot",   label:"Risk & protection",            cat:"production",   score:2.4, weight:"constraint", module:"risk" },
  { n:10, id:"ventures",   label:"Ventures beyond production",   cat:"production",   score:3.1, weight:"standard",   module:"rd" },
  { n:11, id:"knowledge",  label:"Knowledge management",         cat:"legacy",       score:1.3, weight:"constraint", module:"legacy" },
  { n:12, id:"succession", label:"Succession & transition",      cat:"legacy",       score:2.6, weight:"constraint", module:"legacy" },
];

// ═════════════════════════════════════════════════════════════════════════════
// METRIC OVERRIDES — question-level, against the MFP assessment profile
// ═════════════════════════════════════════════════════════════════════════════
// The instrument measures maturity; metrics measure outcome. Of 46 questions only
// two literally ask for a number (D1, R2) and take a full override. Nine more are
// bounded by a metric: lifted at most one band, dropped up to two, because a bad
// metric is stronger evidence than a good one. Everything else is the conversation's
// alone. The engine that applies these lives in mfp-profile.js; this registry is
// the part that knows this project's data shapes.
const band5 = (v, cuts) => { for (const [t,s] of cuts) if (v >= t) return s; return cuts[cuts.length-1][1]; };
const BOOK_SYSTEM_RECORDS = { paper:1, sheet:2, generic:3, farm:4, service:3 };
const TRACK_SCORE = { full:5.0, partial:3.5, revOnly:2.0, none:1.0 };

// Shared inputs for every override, computed once per run.
const mfpContext = (fa, rd, mfp) => ({ fa:fa||{}, rd:rd||{}, mfp:mfp||null, ratios:faRatiosOf(fa||{}, (rd||{}).data) });
const lowAccounting = (fa) => basisConfidence((fa||{}).accounting).level === "Low";

// D1 — the question asks the farmer to estimate a share that can be computed exactly.
const computeD1 = ({ fa, mfp }) => {
  const ops = (((fa||{}).ent||{}).list)||[];
  const entShares = ops.map(o=>parseFloat(o.revenue)).filter(v=>v>0);
  let shares, n, confidence, from;
  if (ops.length >= 2 && entShares.length >= 2) {
    shares = entShares; n = ops.length; from = "your enterprise revenue";
    confidence = entShares.length === ops.length ? "high" : "medium";
  } else {
    const alloc = Object.values((mfp && mfp.revenueAllocation) || {}).map(v=>parseFloat(v)).filter(v=>v>0);
    if (alloc.length < 2) return null;
    shares = alloc; n = alloc.length; from = "the revenue allocation recorded in the assessment"; confidence = "medium";
  }
  const h = revenueHHI(shares);
  if (!h) return null;
  const score = band5(h.effective, [[4.5,5.0],[3.5,4.3],[2.5,3.5],[1.8,2.5],[1.3,1.6],[0,1.0]]);
  return { score, raw:`${h.effective.toFixed(2)} effective streams from ${n} sources`,
    detail:`Measured from ${from}, not self-reported. HHI ${h.hhi.toFixed(2)}, largest share ${Math.round(h.dominant*100)}%.`, confidence };
};

// R2 — the anchors are the accounting profile already captured in Stage 1.
const computeR2 = ({ fa }) => {
  const ap = (fa||{}).accounting||{};
  if (!ap.system || !ap.basis) return null;
  let base = BOOK_SYSTEM_RECORDS[ap.system] || 1;
  if (convReady(ap)) base += 1;
  if (ap.basis === "accrual") base += 0.5;
  const sys = (BOOK_SYSTEM.find(s=>s[0]===ap.system)||[])[1] || ap.system;
  return { score:clamp5(base), raw:`${sys}${convReady(ap)?", two balance sheets available":""}`,
    detail:"Measured from what you actually keep and whether accrual conversion is possible, rather than from an impression of how organized the records are.", confidence:"high" };
};

// W1, W2 — labor against an enterprise-specific target. The common 11% figure is
// a row-crop number; against it a well-run orchard at 24.8% would score 1.0.
const computeW = ({ fa, ratios }) => {
  if (!ratios.hasData || ratios.laborEfficiency === null) return null;
  const { target, basis } = laborTargetFor(fa);
  const inv = target / (ratios.laborEfficiency/100);
  const score = band5(inv, [[1.25,4.6],[1.0,3.8],[0.77,2.8],[0.59,1.8],[0,1.0]]);
  return { score, raw:`Labor at ${ratios.laborEfficiency.toFixed(1)}% of revenue${ratios.laborProductivity?`, ${fmt$(ratios.laborProductivity)} per FTE`:""}`,
    detail:`${inv >= 1 ? "Within" : "Above"} the ${basis}.`,
    confidence: lowAccounting(fa) ? "low" : ratios.fte > 0 ? "high" : "medium" };
};

// R4 — the four conversion-readiness checks.
const computeR4 = ({ fa }) => {
  const conv = ((fa||{}).accounting||{}).conv || {};
  const answered = Object.values(conv).filter(v => v === "yes" || v === "no");
  if (!answered.length) return null;
  const yes = answered.filter(v=>v==="yes").length;
  return { score: yes === 4 ? 4.5 : yes >= 2 ? 3.0 : 2.0, raw:`${yes} of ${CONVERSION_CHECKS.length} conversion-readiness checks in place`,
    detail:"Balance sheets at both ends of the year, matched to the fiscal year, with receivable, payable, inventory and prepaid detail.", confidence:"high" };
};

// D3 — the worst tracking level, not the mean. A farm cannot claim it evaluates
// every stream when one is untracked.
const computeD3 = ({ fa }) => {
  const ops = (((fa||{}).ent||{}).list)||[];
  const levels = ops.map(o => o.tracking).filter(t => TRACK_SCORE[t] !== undefined);
  if (!levels.length) return null;
  const worst = levels.reduce((w,t) => TRACK_SCORE[t] < TRACK_SCORE[w] ? t : w, levels[0]);
  const label = ((FINANCIAL_TRACKING.find(x=>x[0]===worst)||[])[1] || worst).toLowerCase();
  return { score:TRACK_SCORE[worst], raw:`Weakest enterprise tracking: ${label}`,
    detail:`The lowest tracking level across ${ops.length} enterprise${ops.length===1?"":"s"} sets the score, not the average.`, confidence:"high" };
};

// A1–A4 — applied at block level; outcome evidence, so never above medium confidence.
// Adoption and efficiency decisions show up in the intensity family (what sits under
// each acre and what it costs to run), so only that family is scored. Turnover is
// shown as context: it is dominated by tenure and says little about management.
// Capacity feeds the Revenue Diversification Assets lever, not this block.
const peerScore5 = (row) => row && row.peer && row.peer.better != null ? band5(row.peer.better, [[85,4.6],[65,3.8],[40,3.0],[20,2.0],[0,1.2]]) : null;
const computeA = ({ fa, ratios }) => {
  const rows = ratios.assetUtilization ? ratios.assetUtilization.intensity : [];
  const scored = rows.map(r => ({ r, s: peerScore5(r) })).filter(x => x.s !== null);
  const mpa = ratios.machCostPerAcre;
  if (!scored.length) {
    // No peer class yet: fall back to the general machinery cost bands.
    if (mpa == null) return null;
    const machScore = mpa <= 120 ? 4.5 : mpa <= 160 ? 3.5 : mpa <= 220 ? 2.5 : 1.5;
    return { score:machScore, raw:`Machinery cost ${fmt$(mpa)} per acre against a general row-crop band`,
      detail:"Scored on intensity alone. Enter owned land value and machinery value and add enterprises so the figure is read against a peer class.",
      confidence: lowAccounting(fa) ? "low" : "medium" };
  }
  const score = scored.reduce((s,x) => s + x.s, 0) / scored.length;
  const parts = scored.map(x => `${x.r.label.toLowerCase()} ${x.r.val} (better than ${x.r.peer.better}% of peers)`);
  const at = ratios.opAssetTurnover !== null ? `operating asset turnover ${Math.round(ratios.opAssetTurnover)}%` : ratios.assetTurnover !== null ? `asset turnover ${Math.round(ratios.assetTurnover)}%` : null;
  return { score, raw:parts.join("; ") + (at ? `; context: ${at}` : ""),
    detail:`Intensity read against the ${ratios.peerClass.label} class${ratios.peerClass.known ? "" : " (assumed)"}. Turnover is shown for context only, and idle capacity feeds the Revenue Diversification Assets lever rather than this block.`,
    confidence: lowAccounting(fa) ? "low" : ratios.peerClass.known ? "medium" : "low" };
};

// F2 — what the farmer said their ratios were, against what the books compute.
// Not knowing a ratio is itself the data point.
const statedValue = (fh, keys) => { for (const k of keys) { const v = fh[k]; if (v !== undefined && v !== null && v !== "") return v; } return undefined; };
const computeF2 = ({ mfp, ratios }) => {
  const fh = (mfp && mfp.financialHealth) || {};
  const pairs = [
    { label:"current ratio", stated:statedValue(fh, ["currentRatio","current_ratio"]), computed:ratios.currentRatio, norm:v=>v, fmt:v=>v.toFixed(2) },
    { label:"debt-to-asset", stated:statedValue(fh, ["debtToAsset","debt_to_asset","debtToAssetRatio"]), computed:ratios.debtToAsset, norm:v=>v<=1?v*100:v, fmt:v=>`${v.toFixed(0)}%` },
  ].filter(p => p.stated !== undefined);
  if (!pairs.length) return null;
  const scores = [], parts = [];
  for (const p of pairs) {
    if (p.stated === "not-tracked") { scores.push(1.0); parts.push(`${p.label} not tracked`); continue; }
    const s = parseFloat(p.stated);
    if (!Number.isFinite(s) || !(Math.abs(p.computed) > 0)) continue;
    const v = p.norm(s), err = Math.abs(v - p.computed)/Math.abs(p.computed);
    scores.push(err <= 0.15 ? 4.5 : err <= 0.35 ? 3.0 : 1.5);
    parts.push(`${p.label} stated ${p.fmt(v)} vs ${p.fmt(p.computed)} computed, ${Math.round(err*100)}% off`);
  }
  if (!scores.length) return null;
  return { score:scores.reduce((a,b)=>a+b,0)/scores.length, raw:parts.join("; "),
    detail:"Stated during the assessment, compared with the value computed from your financial data. Within 15% counts as known, because farmers round.", confidence:"high" };
};

const MFP_QUESTION_OVERRIDES = [
  { questionId:"D1", type:"full",    source:"effectiveRevenueStreams",     label:"Revenue concentration", compute:computeD1 },
  { questionId:"R2", type:"full",    source:"accountingProfile",           label:"Financial records", compute:computeR2 },
  { questionId:"W1", type:"partial", source:"laborEfficiency",             group:"workforce", groupLabel:"Workforce planning", compute:computeW },
  { questionId:"W2", type:"partial", source:"laborEfficiency",             group:"workforce", groupLabel:"Workforce planning", compute:computeW },
  { questionId:"R4", type:"partial", source:"conversionReadiness",         label:"Timeliness and accuracy of financials", compute:computeR4 },
  { questionId:"D3", type:"partial", source:"enterpriseTracking",          label:"Performance evaluation per stream", compute:computeD3 },
  { questionId:"A1", type:"partial", source:"assetIntensityPeerClass",     group:"adoption", groupLabel:"Adoption, efficiency and decision analytics", compute:computeA },
  { questionId:"A2", type:"partial", source:"assetIntensityPeerClass",     group:"adoption", groupLabel:"Adoption, efficiency and decision analytics", compute:computeA },
  { questionId:"A3", type:"partial", source:"assetIntensityPeerClass",     group:"adoption", groupLabel:"Adoption, efficiency and decision analytics", compute:computeA },
  { questionId:"A4", type:"partial", source:"assetIntensityPeerClass",     group:"adoption", groupLabel:"Adoption, efficiency and decision analytics", compute:computeA },
  { questionId:"F2", type:"partial", source:"statedVsComputedRatios",      label:"Monitoring key ratios", compute:computeF2 },
];
const MFP_COVERAGE = coverageOf(MFP_QUESTION_OVERRIDES);

// With a profile loaded, the twelve assessment blocks are the twelve action areas.
// Block 1 has no counterpart in the sample areas and gets its own id.
const BLOCK_AREA = { 2:"workforce", 3:"records", 4:"market", 5:"incomediv", 6:"adoption", 7:"succession", 8:"knowledge", 9:"riskprot", 10:"vision", 11:"finanalysis", 12:"advantage" };
const BLOCK_CAT = { 1:"fundamentals", 2:"fundamentals", 3:"fundamentals", 4:"growth", 5:"growth", 6:"production", 7:"legacy", 8:"legacy", 9:"production", 10:"fundamentals", 11:"growth", 12:"fundamentals" };
const apAreasFromProfile = (scored) => MFP_BLOCKS.map(b => {
  const mapped = AP_AREAS.find(a => a.id === BLOCK_AREA[b.n]);
  const bs = scored.blocks[String(b.n)];
  const score = bs.mean5 == null ? 1 : bs.mean5;
  return { n:b.n, block:b.n, id:mapped ? mapped.id : "orgstructure", label:b.short, cat:BLOCK_CAT[b.n], weight:mapped ? mapped.weight : "standard", module:mapped ? mapped.module : null,
    score, assessed:bs.assessedMean5 == null ? score : bs.assessedMean5, measured:bs.overridden, badge:bs.badge };
});
const apCatsFromAreas = (areas) => Object.fromEntries(Object.entries(AP_CATS).map(([cid,c]) => {
  const rs = areas.filter(a => a.cat === cid);
  return [cid, { ...c, score: rs.length ? to100(rs.reduce((s,a)=>s+a.score,0)/rs.length) : c.score }];
}));
const apAreasSample = () => AP_AREAS.map(a => ({ ...a, assessed:a.score, measured:false, badge:null }));

// Reads a Maximum Farm Potential profile file. A v1 assessment profile is validated
// whole and rejected whole; anything else falls back to the loose field mapping.
const readMFPProfileFile = (parsed) => {
  if (isMFPProfile(parsed)) {
    const { profile, error } = importProfile(parsed);
    if (error) return { fields:null, error:`That assessment profile was rejected: ${error}` };
    return { fields:{ ...(profileFromMFPExport(parsed) || {}), mfpProfile:profile }, error:null };
  }
  const fields = profileFromMFPExport(parsed);
  return fields ? { fields, error:null } : { fields:null, error:"No recognizable farm profile fields were found in that file." };
};
const downloadJson = (obj, name) => {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type:"application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(()=>URL.revokeObjectURL(url), 1000);
};

const AP_WEIGHT_LABEL = { constraint:"constraint-weighted", value:"value-weighted", standard:"" };
const AP_WEIGHT_BOOST = { constraint:1.6, value:1.8, standard:1.0 };

// Priority score: how far the area is from 5, amplified by its weight.
const apPriorityScore = (a) => (5 - a.score) * AP_WEIGHT_BOOST[a.weight];
const apRanked = (areas) => [...(areas||AP_AREAS)].sort((x,y) => apPriorityScore(y) - apPriorityScore(x));
const apOverall = 44;

// Narrative content per area. Only the ranked-in areas need full detail; the rest
// fall back to a generic shape so the page never renders an empty card.
const AP_DETAIL = {
  knowledge: {
    vm:"Protect decades of work and know-how so the farm can keep creating value after you.",
    why:"this is a constraint area. A weakness here caps the return on everything else you improve, so it moves ahead of areas with a similar score.",
    finds:[
      ["s","STRENGTH","A records habit to build from","You already keep more than many operations at this scale. Written procedures build on that habit rather than starting from nothing.","From your assessment · Records & data (03) scored 3.0 / 5"],
      ["w","WEAKNESS","Know-how is undocumented","Decades of operating knowledge live largely with one person and are not captured for anyone who comes next.","From your assessment · Knowledge management (11) scored 1.3 / 5, high confidence"],
      ["t","THREAT","Expanding while transfer is undefined","Adding assets and ventures while the transfer plan is absent concentrates risk in one person. The most common gap in family operations, not a personal shortcoming.","From EagleEye market intelligence · high confidence, current"],
    ],
    synth:"Succession is the deeper issue here, and capturing what you know is the step that makes a succession plan executable.",
    steps:[["List the 5 to 10 decisions that only you can make today.","Start with the venture only you fully understand."],["Write a one-page checklist or procedure for the top two.",""],["Have a successor shadow you on those, then gradually let them lead.",""]],
    lender:"can review your first list and flag which decisions matter most to the credit relationship.",
    tools:[],
    toolcount:"No partner tools in this area yet",
  },
  finanalysis: {
    vm:"Know exactly which acres, enterprises, or products are making you money, and which are burning equity.",
    why:"this is a value area. Financial visibility creates more near-term economic lift than most areas, so it outranks several lower scores.",
    finds:[
      ["s","STRENGTH","A records habit to build from","Modest in absolute terms, but one of your stronger areas. The raw material for this work already exists.","From your assessment · Records & data (03) scored 3.0 / 5"],
      ["w","WEAKNESS","Enterprise-level financial visibility is thin","With several ventures, blended numbers can hide both your best performer and a quiet drain on equity. Today it is difficult to tell which is which.","From your assessment · Financial analysis (05) scored 2.5 / 5, high confidence"],
      ["t","THREAT","Margin squeeze while input costs hold","Input costs and capital constraints keep pressuring farm margins. An industry-wide condition, not a management failure, but harder to absorb without knowing where the pressure lands.","From EagleEye market intelligence · medium confidence, near term"],
    ],
    synth:"The gap is real, the market is applying pressure to it now, and you already hold what it takes to close it.",
    steps:[["Calculate per-enterprise profitability and compare to benchmarks.","Start with the two ventures carrying the most row-crop exposure."],["Build a simple cash flow forecast for the next 12 to 18 months.",""],["Set 2 to 3 financial targets with annual check-ins.",""]],
    lender:"can benchmark the output against peer operations.",
    tools:[["Cropzilla","step 1","Per-enterprise and per-acre cost modeling.","Matched because you run several ventures on shared equipment, where cost allocation is the hard part."],["AgWorld","steps 2 and 3","Ongoing cash flow and target tracking.","Matched because your records habit means there is already data to load."]],
    toolcount:"2 of 5 available in this area",
  },
  succession: {
    vm:"Make sure the business outlives the operator, on terms the family has actually agreed to.",
    why:"this is a constraint area. Without a transfer plan, improvements elsewhere accrue to an operation whose future ownership is undefined.",
    finds:[
      ["w","WEAKNESS","No documented transition plan","Ownership, management, and timing have not been written down or agreed across the family.","From your assessment · Succession & transition (12) scored 1.6 / 5"],
      ["t","THREAT","Transition risk concentrates with age","The share of farm assets held by operators over 65 continues to rise, and unplanned transitions are the most common way a viable business ends.","From EagleEye market intelligence · high confidence, structural"],
    ],
    synth:"Nothing here is urgent this season, which is exactly why it keeps getting deferred.",
    steps:[["Name who is intended to take over management, and who is intended to own.","These are two different questions and often two different answers."],["Get a preliminary valuation so the conversation has real numbers.",""],["Set a target date for a written agreement and work backward from it.",""]],
    lender:"can outline the financing structures that make a transfer workable.",
    tools:[],
    toolcount:"No partner tools in this area yet",
  },
  riskprot: {
    vm:"Understand where the operation is exposed, and whether the coverage you carry actually closes the gap.",
    why:"this is a constraint area. An uninsured or underinsured loss can undo several years of progress everywhere else.",
    finds:[
      ["w","WEAKNESS","Coverage has not been sized against cost of production","Policies are in place, but the gap between what they pay and what production actually costs has not been calculated.","From your assessment · Risk & protection (09) scored 2.4 / 5"],
      ["t","THREAT","Cost of production above expected price","At trend yield, breakeven sits above the expected season-average price, which means a normal year does not cover full cost.","From EagleEye market intelligence · high confidence, current"],
    ],
    synth:"Coverage is a floor, not a profit guarantee. The useful question is how far the floor sits below full cost.",
    steps:[["Calculate breakeven per unit against your current coverage level.","The Farm Risk module sizes this gap directly."],["Rank your threats by probability and severity.",""],["Decide which threats to transfer, mitigate, accept, or avoid.",""]],
    lender:"can review whether current coverage protects the credit position.",
    tools:[],
    toolcount:"No partner tools in this area yet",
  },
  incomediv: {
    vm:"Find the income streams your assets, people, and balance sheet can actually support.",
    why:"this is a value area. New revenue reduces concentration risk faster than most improvements, so it outranks several lower scores.",
    finds:[
      ["s","STRENGTH","Underused capacity already exists","Equipment, storage, and labor are not fully utilized across the season, which is the raw material for a second income line.","From your assessment · Ventures beyond production (10) scored 3.1 / 5"],
      ["w","WEAKNESS","Income remains concentrated","Most revenue traces to a small number of buyers and a single production system.","From your assessment · Income diversification (07) scored 2.2 / 5"],
    ],
    synth:"The capacity is there. What is missing is a ranked, farm-specific view of which path to take first.",
    steps:[["Rate your human capital, assets, and financial capacity honestly.",""],["Map two or three opportunities against that profile, not twelve.",""],["Screen each for barriers before committing capital.",""]],
    lender:"can talk through how comparable operations financed a similar move.",
    tools:[],
    toolcount:"No partner tools in this area yet",
  },
};

const AP_FALLBACK = {
  vm:"Improve this area to lift what the rest of the operation can achieve.",
  why:"a meaningful gap, but a standard-weighted area. It neither gates other progress nor produces the largest near-term lift.",
  finds:[["none","NO FINDING YET","Your assessment conversation did not cover this area","This ranked on score and gap alone. Nothing from the conversation explains it, and no market signal points here, so treat it as a question to open rather than a conclusion.","Worth raising directly in the review, or revisit at the next assessment"]],
  synth:"Ranked by the numbers, unsupported by the conversation. The most useful thing here is a question, not a plan.",
  steps:[["Open this area in your next advisor conversation.",""],["Decide whether the score reflects reality or a gap in the assessment.",""]],
  lender:"can talk through how comparable operations have handled this.",
  tools:[], toolcount:"No partner tools in this area yet",
};

const AP_MODULE_LABEL = { fa:"Financial Analysis", "fa-records":"Financial Analysis", rd:"Revenue Diversification", risk:"Risk Ready", legacy:"Legacy" };

// Compact carry-forward of the four financial health categories, shown inside the
// modules so the numbers travel with the farmer rather than living only on one page.
const FinancialHealthStrip = ({ fa }) => {
  const { hasData, categories } = faRatiosOf(fa);
  if (!hasData) return null;
  return (
    <div style={{ background:T.bgAlt, border:`1px solid ${T.border}`, borderRadius:8, padding:"11px 14px", marginBottom:16 }}>
      <div style={{ fontSize:10.5, fontWeight:600, letterSpacing:"0.13em", textTransform:"uppercase", color:T.fgS, marginBottom:9 }}>Financial health carried forward</div>
      <div style={{ display:"flex", gap:10, flexWrap:"wrap" }}>
        {categories.map(c => (
          <div key={c.id} style={{ display:"flex", alignItems:"center", gap:7 }}>
            <span style={{ fontSize:12, color:T.fgM }}>{c.label}</span>
            <span style={pillStyle(c.status)}>{c.status==="blank"?"not scored":c.status}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

// Provenance badge per question. Every displayed score carries one.
const BADGE_PILL = { assessed:"blank", measured:"info", adjusted:"watch", "metric blocked":"blank", "not scored":"blank" };
const BADGE_HELP = {
  assessed:"From the conversation only",
  measured:"Full override; the conversation score was not used",
  adjusted:"Partial override; the assessment moved by the metric",
  "metric blocked":"A metric exists but confidence was too low to apply",
  "not scored":"No profile, and no full override available",
};
const ProvenanceBadge = ({ badge }) => <span title={BADGE_HELP[badge]} style={{ ...pillStyle(BADGE_PILL[badge] || "blank"), flexShrink:0 }}>{badge}</span>;

// Upload control shared by both assessment states. Validation is whole-file: a
// profile with a missing block or a 0 score is refused, never partially imported.
const ProfileFileButton = ({ label, onFields, onError, variant="primary" }) => {
  const ref = useRef(null);
  const handle = (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      let parsed;
      try { parsed = JSON.parse(reader.result); } catch { onError("That file could not be read as JSON."); return; }
      const { fields, error } = readMFPProfileFile(parsed);
      if (error) { onError(error); return; }
      onFields(fields);
    };
    reader.onerror = () => onError("That file could not be read.");
    reader.readAsText(f);
  };
  return (<>
    <button type="button" onClick={() => ref.current && ref.current.click()} style={{ ...btnStyle(variant), fontSize:13, padding:"8px 16px", minHeight:38 }}>{label}</button>
    <input ref={ref} type="file" accept=".json,application/json" onChange={handle} style={{ display:"none" }} aria-label={label} />
  </>);
};

// No profile uploaded: the modules still generate metrics, and this is what the
// farmer sees. Full overrides score; partials show the raw metric and nothing else;
// the rest is listed as needing the assessment. No base score is ever invented.
function NoProfileView({ summary, onFields, onError }) {
  const { scored, indicated, uncovered, coverage } = summary;
  return (<>
    <div style={cardStyle({ borderTop:`4px solid ${T.navy}` })}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:12, flexWrap:"wrap", marginBottom:12 }}>
        <div style={cardLblStyle({ marginBottom:0 })}>No assessment profile loaded</div>
        <ProfileFileButton label="Upload MFP assessment profile" onFields={onFields} onError={onError} />
      </div>
      <p style={{ fontSize:13.5, color:T.fgM, margin:0, lineHeight:1.6 }}>
        The MFP Conversational Assessment Guide scores {coverage.total} questions across {coverage.blocksTotal} business blocks on a 1–5 maturity scale. Until that profile is uploaded, the only scores on this page are the ones your module data can produce on its own. Nothing below is assumed or defaulted.
      </p>
    </div>

    <div style={cardStyle()}>
      <div style={cardLblStyle()}>What your numbers can score</div>
      {scored.length ? scored.map(s => (
        <div key={s.questionId} style={{ padding:"12px 0", borderBottom:`1px solid ${T.div}` }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline", gap:12, flexWrap:"wrap", marginBottom:4 }}>
            <span style={{ fontSize:14.5, fontWeight:600, color:T.navy }}>{s.label} <span style={{ fontSize:11.5, fontWeight:400, color:T.fgS }}>· {s.questionId} · Block {s.block.n}</span></span>
            <span style={{ display:"flex", alignItems:"baseline", gap:10 }}>
              <span style={{ fontSize:18, fontWeight:600, color:T.navy }}>{s.score100}<span style={{ fontSize:11.5, fontWeight:400, color:T.fgS }}> / 100</span></span>
              <ProvenanceBadge badge="measured" />
            </span>
          </div>
          <div style={{ fontSize:12.5, color:T.fg, marginBottom:3 }}>{s.raw}</div>
          <div style={{ fontSize:11.5, color:T.fgS, lineHeight:1.5 }}>{s.detail}</div>
        </div>
      )) : <div style={{ fontSize:13.5, fontStyle:"italic", color:T.fgS }}>Nothing yet. Revenue concentration scores once two or more enterprises have revenue in Financial Analysis Stage 3; financial records score once the accounting basis and system are set in Stage 2.</div>}
    </div>

    <div style={cardStyle()}>
      <div style={cardLblStyle()}>What your numbers indicate but cannot score</div>
      {indicated.length ? indicated.map(s => (
        <div key={s.group} style={{ padding:"12px 0", borderBottom:`1px solid ${T.div}` }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline", gap:12, flexWrap:"wrap", marginBottom:4 }}>
            <span style={{ fontSize:14.5, fontWeight:600, color:T.navy }}>{s.label} <span style={{ fontSize:11.5, fontWeight:400, color:T.fgS }}>· Block {s.block.n}</span></span>
            <ProvenanceBadge badge="not scored" />
          </div>
          <div style={{ fontSize:12.5, color:T.fg, marginBottom:3 }}>{s.raw}</div>
          <div style={{ fontSize:11.5, color:T.fgS, lineHeight:1.5 }}>{s.detail} This would adjust an assessment score. Without one, it stands as an observation rather than a rating.</div>
        </div>
      )) : <div style={{ fontSize:13.5, fontStyle:"italic", color:T.fgS }}>Nothing yet. Labor, enterprise tracking, conversion readiness and asset turnover indicators appear as the Financial Analysis module fills in.</div>}
    </div>

    <div style={cardStyle()}>
      <div style={cardLblStyle()}>What the assessment would add</div>
      <p style={{ fontSize:12.5, color:T.fgM, margin:"0 0 12px", lineHeight:1.55 }}>No financial metric bears on these blocks. Each one also feeds a module, which is the context for judging whether the assessment is worth the time.</p>
      <div style={{ overflowX:"auto" }}>
        <table style={{ width:"100%", borderCollapse:"collapse", fontSize:12.5 }}>
          <thead><tr>{["Block","Covers","What depends on it"].map(h => <th key={h} style={{ textAlign:"left", padding:"8px 10px", background:T.bgAlt, color:T.fgM, fontSize:11, letterSpacing:"0.08em", textTransform:"uppercase", whiteSpace:"nowrap" }}>{h}</th>)}</tr></thead>
          <tbody>{uncovered.map(u => {
            const b = MFP_BLOCKS.find(x => x.n === u.n);
            return <tr key={u.n}>
              <td style={{ padding:"9px 10px", borderTop:`1px solid ${T.div}`, whiteSpace:"nowrap", fontWeight:600, color:T.navy }}>{u.n} · {b.short}</td>
              <td style={{ padding:"9px 10px", borderTop:`1px solid ${T.div}`, color:T.fgM }}>{u.covers}</td>
              <td style={{ padding:"9px 10px", borderTop:`1px solid ${T.div}`, color:T.fgM }}>{u.dependsOn}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>
    </div>

    <Flag type="info">
      Your module data can score {coverage.full} of {coverage.total} questions directly and indicate another {coverage.partial}. The remaining {coverage.none} need the conversational assessment, which covers {coverage.blocksUncovered} of the {coverage.blocksTotal} business blocks entirely on its own.
    </Flag>
  </>);
}

// Profile loaded: twelve blocks from effective scores, every question carrying its
// provenance, assessed and measured side by side with the gap visible.
function AssessmentProfileView({ mfp, scored, coverage, onFields, onError, onExport, onRemove }) {
  const [openBlock, setOpenBlock] = useState(null);
  const overrides = Object.entries(mfp.overrides || {});
  const applied = overrides.filter(([,o]) => typeof o.applied === "number");
  const blocked = overrides.filter(([,o]) => o.blocked);
  const bigGaps = applied.filter(([,o]) => typeof o.assessed === "number" && Math.abs(o.applied - o.assessed) >= 1.0);
  const when = mfp.assessment && mfp.assessment.date ? new Date(mfp.assessment.date).toLocaleDateString() : "date not recorded";
  const method = { "officer-interview":"officer interview", "ai-guided":"AI-guided", "self-serve":"self-serve" }[(mfp.assessment||{}).method] || (mfp.assessment||{}).method || "method not recorded";
  const st5 = (s) => s>=3.5?"strong":s>=2.5?"watch":"vuln";
  return (<>
    <div style={cardStyle({ borderTop:`4px solid ${T.navy}` })}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:12, flexWrap:"wrap", marginBottom:14 }}>
        <div>
          <div style={cardLblStyle({ marginBottom:6 })}>Assessment profile</div>
          <div style={{ fontSize:16, fontWeight:600, color:T.navy }}>{(mfp.farm && mfp.farm.name) || "Unnamed farm"}</div>
          <div style={{ fontSize:12, color:T.fgS, marginTop:2 }}>Assessed {when} · {method}{mfp.assessment && mfp.assessment.interviewer ? ` · ${mfp.assessment.interviewer}` : ""}{mfp.lastMetricUpdate ? ` · metrics applied ${relTime(mfp.lastMetricUpdate)}` : ""}</div>
        </div>
        <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
          <button type="button" onClick={onExport} style={{ ...btnStyle("outline"), fontSize:13, padding:"8px 16px", minHeight:38 }}>Export profile</button>
          <ProfileFileButton label="Replace profile" variant="outline" onFields={onFields} onError={onError} />
          <button type="button" onClick={onRemove} style={{ ...btnStyle("ghost"), fontSize:13, padding:"8px 14px", minHeight:38 }}>Remove</button>
        </div>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))", gap:12 }}>
        {[
          ["Overall", scored.overall == null ? "—" : scored.overall, "/ 100", "mean of twelve block scores"],
          ["Measured", overrides.filter(([,o]) => o.type==="full" && typeof o.applied==="number").length, `of ${coverage.full}`, "full overrides applied"],
          ["Adjusted", overrides.filter(([,o]) => o.type==="partial" && typeof o.applied==="number").length, `of ${coverage.partial}`, "partial overrides applied"],
          ["Assessed only", coverage.total - applied.length, `of ${coverage.total}`, "questions from the conversation alone"],
        ].map(([l,v,u,n]) => (
          <div key={l} style={{ background:T.bgAlt, borderRadius:8, padding:"12px 14px" }}>
            <div style={{ fontSize:10.5, fontWeight:600, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:4 }}>{l}</div>
            <div style={{ fontSize:22, fontWeight:600, color:T.navy }}>{v}<span style={{ fontSize:11.5, fontWeight:400, color:T.fgS }}> {u}</span></div>
            <div style={{ fontSize:11, color:T.fgS, marginTop:2 }}>{n}</div>
          </div>
        ))}
      </div>
    </div>

    <div style={cardStyle()}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:12, flexWrap:"wrap", marginBottom:6 }}>
        <div style={cardLblStyle({ marginBottom:0 })}>Twelve blocks</div>
        <span style={{ fontSize:11.5, color:T.fgS }}>Block score is the mean of its effective question scores. Dark ticks show the assessed mean where a metric moved it; hollow ticks show the survey mean ({SURVEY.n} farms).</span>
      </div>
      {MFP_BLOCKS.map(b => {
        const bs = scored.blocks[String(b.n)];
        const open = openBlock === b.n;
        const st = bs.mean5 == null ? "blank" : st5(bs.mean5);
        const sm = surveyBlockMean(b.n);
        return (
          <div key={b.n} style={{ borderBottom:`1px solid ${T.div}` }}>
            <button type="button" onClick={() => setOpenBlock(open ? null : b.n)} aria-expanded={open} style={{ display:"flex", alignItems:"center", gap:12, width:"100%", padding:"10px 0", background:"none", border:"none", cursor:"pointer", font:"inherit", textAlign:"left" }}>
              <span style={{ width:26, fontSize:11, color:T.fgS, flexShrink:0 }}>{String(b.n).padStart(2,"0")}</span>
              <span style={{ width:210, fontSize:13, color:T.fg, fontWeight:500, flexShrink:0 }}>{b.short}</span>
              <div style={{ flex:1, height:6, background:"#dde1e8", borderRadius:3, overflow:"visible", position:"relative" }}>
                <div style={{ width:`${((bs.mean5||1)-1)/4*100}%`, height:"100%", background:scColor(st), borderRadius:3 }} />
                {bs.overridden && bs.assessedMean5 != null && <div title={`Assessed ${bs.assessedMean5.toFixed(1)} / 5`} style={{ position:"absolute", top:-3, bottom:-3, left:`calc(${(bs.assessedMean5-1)/4*100}% - 1px)`, width:2, background:T.navy }} />}
                {sm != null && <div title={`Survey mean ${sm.toFixed(2)} / 5 (${SURVEY.n} farms)`} style={{ position:"absolute", top:-3, bottom:-3, left:`calc(${(sm-1)/4*100}% - 2px)`, width:2, border:`1px solid ${T.fgM}`, background:T.bg, boxSizing:"content-box" }} />}
              </div>
              <span style={{ width:56, textAlign:"right", fontSize:13, fontWeight:600, color:scColor(st), flexShrink:0 }}>{bs.mean5 == null ? "—" : bs.mean5.toFixed(1)}<span style={{ fontSize:10.5, fontWeight:400, color:T.fgS }}> /5</span></span>
              <span style={{ width:64, textAlign:"right", fontSize:11, color:T.fgS, flexShrink:0 }} title="Survey mean">{sm == null ? "" : `survey ${sm.toFixed(1)}`}</span>
              <span style={{ width:60, textAlign:"right", fontSize:12, color:T.fgM, flexShrink:0 }}>{bs.score100 == null ? "—" : bs.score100}<span style={{ fontSize:10.5, color:T.fgS }}> /100</span></span>
              <span style={{ width:84, display:"flex", justifyContent:"flex-end", flexShrink:0 }}>{bs.badge ? <ProvenanceBadge badge={bs.badge} /> : <span style={{ fontSize:11, color:T.fgS }}>{open ? "hide" : "show"}</span>}</span>
            </button>
            {open && (
              <div style={{ padding:"4px 0 12px 38px" }}>
                <div style={{ fontSize:11.5, color:T.fgS, marginBottom:8 }}>{b.label}</div>
                {bs.questions.map(q => (
                  <div key={q.id} style={{ padding:"8px 0", borderTop:`1px dashed ${T.border}` }}>
                    <div style={{ display:"flex", alignItems:"baseline", gap:12, flexWrap:"wrap" }}>
                      <span style={{ width:28, fontSize:11, color:T.fgS, flexShrink:0 }}>{q.id}</span>
                      <span style={{ flex:1, minWidth:160, fontSize:13, color:T.fgM }}>{q.label}</span>
                      <span style={{ fontSize:13, color:T.fgM, whiteSpace:"nowrap" }}>
                        {q.override && typeof q.override.applied === "number" ? (<>
                          assessed <b style={{ color:T.fgS }}>{q.assessed == null ? "—" : q.assessed.toFixed(1)}</b>
                          <span style={{ color:T.fgS }}> → </span>
                          {q.badge === "measured" ? "measured" : "applied"} <b style={{ color: q.assessed == null ? T.navy : q.applied < q.assessed ? T.red : q.applied > q.assessed ? T.dgreen : T.navy }}>{q.applied.toFixed(1)}</b>
                          {q.assessed != null && q.applied !== q.assessed && <span style={{ color:T.fgS }}> ({q.applied > q.assessed ? "+" : ""}{(q.applied - q.assessed).toFixed(1)})</span>}
                          {q.badge === "adjusted" && q.override.metric !== q.applied && <span style={{ color:T.fgS, fontSize:11.5 }}> · metric {q.override.metric.toFixed(1)}</span>}
                        </>) : (<b style={{ color:T.navy }}>{q.applied == null ? "—" : q.applied.toFixed(1)}</b>)}
                        <span style={{ fontSize:10.5, color:T.fgS }}> /5</span>
                      </span>
                      <ProvenanceBadge badge={q.badge} />
                    </div>
                    {q.override && (
                      <div style={{ marginTop:4, paddingLeft:40 }}>
                        <div style={{ fontSize:12.5, color:T.fg }}>{q.override.raw}</div>
                        <div style={{ fontSize:11.5, color:T.fgS, lineHeight:1.5 }}>{q.override.detail}{q.override.blocked ? ` Not applied: ${q.override.blocked}; the assessed score stands.` : ` Confidence ${q.override.confidence}.`}</div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
      <div style={{ display:"flex", gap:14, flexWrap:"wrap", marginTop:12 }}>
        {Object.keys(BADGE_HELP).filter(k => k !== "not scored").map(k => <span key={k} style={{ display:"flex", alignItems:"center", gap:6, fontSize:11.5, color:T.fgS }}><ProvenanceBadge badge={k} /> {BADGE_HELP[k]}</span>)}
      </div>
    </div>

    {bigGaps.length > 0 && (
      <Flag type="warn">
        {bigGaps.length === 1 ? "One question sits" : `${bigGaps.length} questions sit`} a full point or more from how {bigGaps.length === 1 ? "it was" : "they were"} assessed: {bigGaps.map(([q,o]) => `${q} (${o.assessed.toFixed(1)} → ${o.applied.toFixed(1)})`).join(", ")}. That gap is worth a conversation. It usually means the question was read differently than intended, or the operation changed since the assessment.
      </Flag>
    )}
    {blocked.length > 0 && (
      <Flag type="info">
        {blocked.map(([q]) => q).join(", ")}: a metric exists but the accounting confidence is too low to let it move the score. The assessed score stands until Financial Analysis Stage 2 records balance sheets or fewer tax-timing distortions.
      </Flag>
    )}
    <Flag type="info">
      Metrics cover {coverage.full + coverage.partial} of {coverage.total} questions in {coverage.blocksCovered} of {coverage.blocksTotal} blocks: {coverage.full} measured outright, {coverage.partial} bounded. The other {coverage.none} are the conversation's alone, and the assessed scores above are never overwritten. Export writes the audit trail back into the same file so it re-imports and recomputes cleanly.
    </Flag>
  </>);
}

function FarmProfilePage({ profile, setProfile, fa, rd, goFA, goRD, goRisk, goLegacy, goTeam, goAdoption, goRecords }) {
  const set = (field) => (e) => setProfile(s => ({ ...s, [field]: e.target.value }));
  const [pri, setPri] = useState(0);
  const [view, setView] = useState("glance");
  const [profileErr, setProfileErr] = useState("");
  const { hasData: faHasData, categories: faCategories } = faRatiosOf(fa, rd?.data);
  const lenderOpps = lenderOpportunities(fa, rd?.data);

  // The uploaded assessment profile, with this run's metric overrides applied on
  // top. `blocks` is never mutated; the effective score is overrides[q].applied
  // when present, otherwise the assessed value.
  const mfpRaw = isMFPProfile(profile.mfpProfile) ? profile.mfpProfile : null;
  const ctx = mfpContext(fa, rd, mfpRaw);
  const mfp = mfpRaw ? applyProfileOverrides(mfpRaw, MFP_QUESTION_OVERRIDES, ctx) : null;
  const scored = mfp ? computeBlockScores(mfp) : null;
  const noProfile = mfp ? null : noProfileSummary(MFP_QUESTION_OVERRIDES, ctx);
  const onProfileFields = (fields) => { setProfileErr(""); setProfile(s => ({ ...s, ...fields })); setView("assessment"); };
  const onProfileRemove = () => { if (window.confirm("Remove the uploaded assessment profile? Module data and the rest of the farm profile stay intact.")) setProfile(s => { const rest = { ...s }; delete rest.mfpProfile; return rest; }); };
  const onProfileExport = () => {
    const out = exportProfile(mfpRaw, MFP_QUESTION_OVERRIDES, ctx);
    const safe = String((mfpRaw.farm && mfpRaw.farm.name) || "farm").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,40) || "farm";
    downloadJson(out, `mfp-profile-${safe}-${new Date().toISOString().slice(0,10)}.json`);
  };

  // With a profile, the twelve blocks are the twelve areas and category and overall
  // scores follow from them. Without one, the sample areas stand in for the demo.
  const AREAS = scored ? apAreasFromProfile(scored) : apAreasSample();
  const CATS = scored ? apCatsFromAreas(AREAS) : AP_CATS;
  const overall = scored && scored.overall != null ? scored.overall : apOverall;
  const ranked = apRanked(AREAS);
  const top3 = ranked.slice(0,3);
  const area = top3[pri] || top3[0];
  const d = AP_DETAIL[area.id] || AP_FALLBACK;
  const cat = CATS[area.cat];
  const byScore = [...AREAS].sort((a,b) => a.score - b.score);
  const entHHI = enterpriseRevenueHHI(fa);
  const posIdx = byScore.findIndex(a => a.id === area.id);
  const ordinal = ["1st","2nd","3rd","4th","5th","6th","7th","8th","9th","10th","11th","12th"][posIdx];
  const startModule = () => { if (area.module==="fa") goFA(1); else if (area.module==="fa-records" && goRecords) goRecords(); else if (area.module==="rd") goRD(1); else if (area.module==="risk") goRisk(1); else if (area.module==="legacy") goLegacy(1); else if (area.module==="ts" && goTeam) goTeam(1); else if (area.module==="ae" && goAdoption) goAdoption(1); };

  const findColor = FIND_COLOR;

  const tierRow = (label, note, value, unit, hl) => (
    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline", gap:14, padding:hl?"9px 18px":"8px 0", borderBottom:hl?"none":`1px dashed ${T.border}`, background:hl?"#e8edf4":"transparent", margin:hl?"0 -18px":0, borderRadius:hl?4:0 }}>
      <span style={{ fontSize:13, color:T.fgM }}><b style={{ color:T.fg, fontWeight:600 }}>{label}</b> <span style={{ color:T.fgS, fontSize:12 }}>{note}</span></span>
      <span style={{ fontSize:17, fontWeight:600, whiteSpace:"nowrap" }}>{value}<span style={{ fontSize:11.5, fontWeight:400, color:T.fgS }}> {unit}</span></span>
    </div>
  );

  const snapField = (label, field, placeholder) => (
    <div style={{ background:T.bgAlt, border:`1px solid ${T.border}`, borderRadius:10, padding:"14px 16px" }}>
      <div style={{ fontSize:10.5, fontWeight:600, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:8 }}>{label}</div>
      <textarea style={inputStyle({ minHeight:44, border:"none", background:"transparent", padding:0, fontSize:14, fontWeight:600, color:T.navy, resize:"vertical" })} value={profile[field]||""} onChange={set(field)} placeholder={placeholder} />
    </div>
  );

  const sourceCount = (fa.enterprises||[]).length + (rd.data?.selectedOpps||[]).length;
  const divLabel = sourceCount===0 ? null : sourceCount<=1 ? "Highly concentrated" : sourceCount<=3 ? "Moderately concentrated" : "Well diversified";

  return (
    <div>
      <Head eyebrow="Farm business profile" title={view==="actions" ? "Three priorities, drawn from twelve areas" : view==="assessment" ? (mfp ? "Assessed and measured, side by side" : "What your numbers can and cannot score") : "Business at a glance"} sub={view==="actions" ? "Each card shows how the area scored, what your assessment and the market found there, and what to do first. Work them in order, the first one unlocks the others." : view==="assessment" ? (mfp ? "The 46-question conversational assessment, with a hard number applied wherever one exists for the same thing. Your assessed scores are kept; the gap between them and the measurement is the finding." : "The modules generate metrics on their own. A few questions in the assessment can be scored from them outright; more can only be bounded; most need the conversation.") : "The operating picture behind the priorities: what the farm is, what it is trying to become, and where its financial health currently sits."} />

      {/* view tabs */}
      <div style={{ display:"flex", gap:8, borderBottom:`1px solid ${T.border}`, marginBottom:20 }}>
        {[["glance","Business at a glance"],["actions","Priority actions"],["assessment", mfp ? "Assessment" : "Assessment · none loaded"]].map(([k,lab]) => {
          const on = view===k;
          return (
            <button key={k} onClick={()=>setView(k)} style={{ background:"none", border:"none", borderBottom:`2px solid ${on?T.navy:"transparent"}`, padding:"9px 4px", marginBottom:-1, cursor:"pointer", font:"inherit", fontSize:14, fontWeight:on?600:500, color:on?T.navy:T.fgS, marginRight:14 }}>{lab}</button>
          );
        })}
      </div>

      {profileErr && <Flag type="danger">{profileErr}</Flag>}

      {view==="assessment" && (mfp
        ? <AssessmentProfileView mfp={mfp} scored={scored} coverage={MFP_COVERAGE} onFields={onProfileFields} onError={setProfileErr} onExport={onProfileExport} onRemove={onProfileRemove} />
        : <NoProfileView summary={noProfile} onFields={onProfileFields} onError={setProfileErr} />)}

      {view==="actions" && (<>

      {/* priority tabs */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:10, marginBottom:8 }}>
        {top3.map((a,j) => {
          const on = j===pri;
          return (
            <button key={a.id} onClick={()=>setPri(j)} style={{ background:"#fff", border:`1px solid ${T.border}`, borderTop:`3px solid ${on?T.navy:"#d8dce3"}`, borderRadius:"0 0 8px 8px", padding:"13px 15px", cursor:"pointer", textAlign:"left", font:"inherit", transition:"border-color .15s" }}>
              <div style={{ fontSize:10, letterSpacing:"0.12em", fontWeight:600, color:on?T.navy:T.fgS }}>PRIORITY {j+1}</div>
              <div style={{ fontSize:14, fontWeight:600, margin:"4px 0 3px", color:T.fg }}>{a.label}</div>
              <div style={{ fontSize:11.5, color:T.fgS }}>{a.score.toFixed(1)} / 5 · {CATS[a.cat].label}</div>
              {a.module && <span style={{ ...pillStyle("strong"), marginTop:5 }}>module</span>}
            </button>
          );
        })}
      </div>
      <p style={{ fontSize:11.5, color:T.fgS, margin:"0 0 20px", textAlign:"right" }}>Showing priority {pri+1} of 3</p>

      {/* priority card */}
      <div style={cardStyle()}>
        <div style={{ display:"flex", alignItems:"center", gap:10, flexWrap:"wrap", marginBottom:5 }}>
          <span style={{ background:T.navy, color:"#fff", fontSize:11, letterSpacing:"0.08em", fontWeight:600, padding:"3px 10px", borderRadius:4 }}>PRIORITY {pri+1}</span>
          <span style={{ fontSize:12, color:T.fgS }}>Area {String(area.n).padStart(2,"0")} · {cat.label}{AP_WEIGHT_LABEL[area.weight] ? " · "+AP_WEIGHT_LABEL[area.weight] : ""}</span>
        </div>
        <h2 style={{ fontSize:21, letterSpacing:"-0.01em", marginBottom:3, color:T.fg }}>{area.label}</h2>
        <p style={{ fontSize:14.5, color:T.blue, fontStyle:"italic", margin:"0 0 18px" }}>{d.vm}</p>

        {/* scores */}
        <div style={{ background:T.bgAlt, borderRadius:8, padding:"16px 18px", marginBottom:20 }}>
          <div style={{ fontSize:10.5, letterSpacing:"0.13em", color:T.fgS, marginBottom:13, textTransform:"uppercase" }}>How this area scored</div>
          {tierRow("Your whole farm business", mfp ? "— overall MFP score, from your assessment profile" : "— overall MFP score (sample until a profile is loaded)", overall, "/ 100", false)}
          {tierRow(cat.label, "— the category this area belongs to, 1 of 4", cat.score, "/ 100", false)}
          {tierRow(area.label, area.measured ? `— this action area, 1 of 12 · ${area.badge === "measured" ? "measured" : "adjusted"} by a metric` : "— this action area, 1 of 12", area.score.toFixed(1), "/ 5", true)}
          {area.measured && area.assessed !== area.score && tierRow("As you assessed it", "— your own rating, kept for comparison", area.assessed.toFixed(1), "/ 5", false)}
          {tierRow("Room to improve", "— distance from this score to 5", (5-area.score).toFixed(1), "pts", false)}

          <div style={{ marginTop:15, borderTop:`1px solid ${T.border}`, paddingTop:14 }}>
            <p style={{ fontSize:12, color:T.fgM, margin:"0 0 9px" }}>All twelve areas of your business, weakest to strongest. This one is highlighted, {ordinal} lowest of 12 areas by score.</p>
            <div style={{ display:"flex", gap:4, alignItems:"flex-end", height:32 }}>
              {byScore.map(a => (
                <span key={a.id} style={{ flex:1, background:a.id===area.id?T.blue:"#d3d8e0", borderRadius:"2px 2px 0 0", display:"block", height:`${Math.max(8,(a.score/5)*100)}%` }} />
              ))}
            </div>
            <div style={{ display:"flex", justifyContent:"space-between", fontSize:10.5, color:T.fgS, marginTop:5 }}><span>weakest</span><span>strongest</span></div>
            <p style={{ fontSize:12.5, color:T.fgM, margin:"10px 0 0", background:"#fff", borderRadius:5, padding:"9px 12px" }}>
              <b style={{ color:T.navy }}>Why it ranks {["first","second","third"][pri]}:</b> {d.why}
            </p>
          </div>
        </div>

        {/* findings */}
        <div style={{ fontSize:11, letterSpacing:"0.13em", color:T.fgS, margin:"0 0 12px", textTransform:"uppercase" }}>What your assessment and the market found here</div>
        {d.finds.map((f,i) => {
          const fc = findColor[f[0]];
          return (
            <div key={i} style={{ borderLeft:`2px solid ${fc.b}`, paddingLeft:14, marginBottom:13 }}>
              <span style={{ display:"inline-block", fontSize:9.5, letterSpacing:"0.12em", fontWeight:600, padding:"3px 8px", borderRadius:3, marginBottom:6, background:fc.bg, color:fc.c }}>{f[1]}</span>
              <h4 style={{ fontSize:14.5, marginBottom:4, color:T.fg }}>{f[2]}</h4>
              <p style={{ fontSize:13.5, color:T.fgM, margin:"0 0 5px" }}>{f[3]}</p>
              <p style={{ fontSize:12, color:T.fgS, margin:0 }}>{f[4]}</p>
            </div>
          );
        })}
        <p style={{ fontSize:13.5, color:T.fgM, fontStyle:"italic", margin:"0 0 20px" }}>{d.synth}</p>

        {/* steps */}
        <ol style={{ margin:"0 0 19px", paddingLeft:21, fontSize:14.5 }}>
          {d.steps.map((s,i) => (
            <li key={i} style={{ marginBottom:8 }}>{s[0]}
              {s[1] && <div style={{ background:T.greenL, borderLeft:`2px solid ${T.moss}`, borderRadius:"0 4px 4px 0", padding:"8px 12px", marginTop:6, fontSize:12.5, color:T.dgreen }}>{s[1]}</div>}
            </li>
          ))}
        </ol>

        {/* module CTA */}
        {area.module && (
          <div style={{ background:T.greenL, border:"1px solid #dde7cd", borderRadius:9, padding:"15px 18px", display:"flex", justifyContent:"space-between", alignItems:"center", gap:16, flexWrap:"wrap", marginBottom:16 }}>
            <div>
              <p style={{ fontSize:14.5, fontWeight:600, color:T.dgreen, margin:0 }}>Work through this together in MFP</p>
              <p style={{ fontSize:13, color:T.fgM, margin:"3px 0 0", maxWidth:460 }}>The guided {AP_MODULE_LABEL[area.module]} module walks this with you and writes the numbers back into the plan.</p>
            </div>
            <button onClick={startModule} style={btnStyle("primary")}>Start module</button>
          </div>
        )}

        <p style={{ fontSize:13.5, color:T.fgM, margin:"0 0 18px" }}><b style={{ color:T.navy, fontWeight:600 }}>Your relationship manager</b> {d.lender}</p>

        {/* tools */}
        <div style={{ borderTop:`1px solid ${T.border}`, paddingTop:17 }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline", gap:12, flexWrap:"wrap", marginBottom:12 }}>
            <span style={{ fontSize:11, letterSpacing:"0.13em", color:T.fgS, textTransform:"uppercase" }}>Tools matched to this action</span>
            <span style={{ fontSize:11.5, color:T.fgS }}>{d.toolcount}</span>
          </div>
          {d.tools.length ? (
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(240px,1fr))", gap:12 }}>
              {d.tools.map((t,i) => (
                <div key={i} style={{ background:T.bgAlt, borderRadius:8, padding:"14px 16px" }}>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline", gap:8 }}>
                    <p style={{ fontSize:14.5, fontWeight:600, margin:0, color:T.fg }}>{t[0]}</p>
                    <p style={{ fontSize:11, color:T.fgS, margin:0, whiteSpace:"nowrap" }}>{t[1]}</p>
                  </div>
                  <p style={{ fontSize:12.5, color:T.fgM, margin:"4px 0 8px" }}>{t[2]}</p>
                  <p style={{ fontSize:12, color:T.green, margin:0 }}>→ {t[3]}</p>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ fontSize:12.5, color:T.fgS, margin:0 }}>No partner tools are matched to this area. The steps above and a conversation with your lender are the path here.</p>
          )}
        </div>
      </div>

      {/* pager */}
      <div style={{ display:"flex", justifyContent:"space-between", gap:12, marginBottom:26 }}>
        <button onClick={()=>setPri(p=>Math.max(0,p-1))} disabled={pri===0} style={{ ...btnStyle("outline"), opacity:pri===0?0.45:1, cursor:pri===0?"default":"pointer" }}>← Previous priority</button>
        <button onClick={()=>setPri(p=>Math.min(2,p+1))} disabled={pri===2} style={{ ...btnStyle("outline"), opacity:pri===2?0.45:1, cursor:pri===2?"default":"pointer" }}>Next priority →</button>
      </div>
      </>)}

      {view==="glance" && (<>
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Farm snapshot</div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:12, marginBottom:12 }}>
          {snapField("Location (state/county)", "location", "e.g., Minnehaha, SD")}
          {snapField("Size", "size", "e.g., 2,000 acres")}
          {snapField("Production mix", "productionMix", "e.g., Corn, soy, oats, cow-calf")}
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:12 }}>
          {snapField("Business ventures beyond production", "ventures", "e.g., diesel repair shop, seed dealership, custom planting/harvest services")}
          {snapField("Gross farm income", "grossIncome", "e.g., 400000")}
          <div style={{ background:T.bgAlt, border:`1px solid ${T.border}`, borderRadius:10, padding:"14px 16px" }}>
            <div style={{ display:"flex", alignItems:"center", gap:5, marginBottom:8 }}>
              <span style={{ fontSize:10.5, fontWeight:700, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.05em" }}>Diversification concentration</span>
              <span title={entHHI ? "Effective revenue streams (inverse Herfindahl-Hirschman Index) from the revenue entered against each enterprise in Financial Analysis Stage 3. Scale-free, so it compares across any size of operation." : "A source count until revenue is entered against each enterprise in Financial Analysis Stage 3. A count cannot see concentration."} style={{ fontSize:11, color:T.fgS, cursor:"help" }}>ⓘ</span>
            </div>
            {entHHI && entHHI.count >= 2 ? (<>
              <span style={pillStyle(entHHI.effective>=3.5?"strong":entHHI.effective>=1.8?"watch":"vuln")}>{entHHI.effective.toFixed(2)} effective streams</span>
              <div style={{ fontSize:11, color:T.fgS, marginTop:6 }}>From {entHHI.count} sources with revenue · largest share {Math.round(entHHI.dominant*100)}%</div>
            </>) : divLabel ? (<>
              <span style={pillStyle(sourceCount<=1?"vuln":sourceCount<=3?"watch":"strong")}>{divLabel}</span>
              <div style={{ fontSize:11, color:T.fgS, marginTop:6 }}>{sourceCount} income source{sourceCount!==1?"s":""} counted · enter revenue by enterprise to measure concentration</div>
            </>) : (<div style={{ fontSize:13.5, fontStyle:"italic", color:T.fgS }}>Not scored yet</div>)}
          </div>
        </div>
      </div>

      <div style={cardStyle()}>
        <div style={cardLblStyle()}>SWOT analysis</div>
        <div style={{ fontSize:12.5, color:T.fgM, marginBottom:16, lineHeight:1.55 }}>Strengths and weaknesses are internal, what is already true about the operation. Opportunities and threats are external, what is happening around it. Every line below is editable and meant to be replaced with this operation's own read.</div>
        {[
          { kind:"s", tag:"STRENGTH", heading:"What the operation already does well", field:"swotStrengths", source:"Internal · from your assessment and farm profile" },
          { kind:"w", tag:"WEAKNESS", heading:"Where the operation is currently limited", field:"swotWeaknesses", source:"Internal · from your assessment and farm profile" },
          { kind:"o", tag:"OPPORTUNITY", heading:"What the operation could move toward", field:"swotOpportunities", source:"External · from EagleEye market intelligence" },
          { kind:"t", tag:"THREAT", heading:"What could disrupt the operation", field:"swotThreats", source:"External · from EagleEye market intelligence" },
        ].map(q => (
          <FindingBlock key={q.field} kind={q.kind} tag={q.tag} heading={q.heading} source={q.source}>
            <textarea style={inputStyle({ minHeight:56, border:"none", background:"transparent", padding:0, fontSize:13.5, color:T.fgM, resize:"vertical", lineHeight:1.6 })} value={profile[q.field]||""} onChange={set(q.field)} placeholder="Add what is true for this operation" />
          </FindingBlock>
        ))}
      </div>

      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Strategy & values</div>
        <div style={{ fontSize:12.5, color:T.fgM, marginBottom:16, lineHeight:1.55 }}>What the operation is trying to become, and what it will not trade away to get there. These four answers set the filter every diversification and risk decision gets tested against.</div>
        {[
          { kind:"w", tag:"NEAR TERM", heading:"Objectives for the next one to three years", field:"nearTerm", source:"From your farm profile · revisit each year" },
          { kind:"o", tag:"LONG TERM", heading:"Where the operation is headed beyond that", field:"longTerm", source:"From your farm profile · revisit each year" },
          { kind:"s", tag:"ADVANTAGE", heading:"What this operation does better than its peers", field:"advantage", source:"From your farm profile · tested against benchmarking" },
          { kind:"neutral", tag:"CORE VALUES", heading:"What the operation will not trade away", field:"values", source:"From your farm profile · applied in the values check" },
        ].map(q => (
          <FindingBlock key={q.field} kind={q.kind} tag={q.tag} heading={q.heading} source={q.source}>
            <textarea style={inputStyle({ minHeight:52, border:"none", background:"transparent", padding:0, fontSize:13.5, color:T.fgM, resize:"vertical", lineHeight:1.6 })} value={profile[q.field]||""} onChange={set(q.field)} placeholder="Add what is true for this operation" />
          </FindingBlock>
        ))}
      </div>

      <div style={cardStyle({ borderTop:`4px solid ${T.green}` })}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14 }}>
          <div style={cardLblStyle({ marginBottom:0 })}>Whole-farm financial health</div>
          {!faHasData && <button onClick={()=>goFA(4)} style={{ ...btnStyle("outline"), fontSize:11.5, padding:"6px 14px" }}>Go to Financial Analysis →</button>}
        </div>
        {faHasData ? (
          <>
            <div style={{ fontSize:12.5, color:T.fgM, marginBottom:16, lineHeight:1.55 }}>Four categories, pulled live from the financial data in Financial Analysis. Each category takes the weakest of its ratios, so one soft number is never hidden behind two strong ones.</div>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(2,1fr)", gap:12 }}>
              {faCategories.map(c => (
                <div key={c.id} style={{ background:T.bgAlt, borderRadius:8, padding:"14px 16px" }}>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:4 }}>
                    <span style={{ fontSize:14, fontWeight:600, color:T.navy }}>{c.label}</span>
                    <span style={pillStyle(c.status)}>{c.status==="blank"?"not scored":c.status}</span>
                  </div>
                  <div style={{ fontSize:11.5, color:T.fgS, marginBottom:10, lineHeight:1.45 }}>{c.desc}</div>
                  {c.ratios.map((r,i) => (
                    <div key={r.key} style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline", gap:10, padding:"6px 0", borderBottom:i<c.ratios.length-1?`1px dashed ${T.border}`:"none" }}>
                      <span style={{ fontSize:12, color:T.fgM }}>{r.label}</span>
                      <span style={{ fontSize:13.5, fontWeight:600, color:scColor(r.status), whiteSpace:"nowrap" }}>{r.val}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </>
        ) : (
          <div style={{ fontSize:13.5, fontStyle:"italic", color:T.fgS }}>Not scored yet. Complete the financial data in Financial Analysis to see liquidity, solvency, sustainable growth and efficiency here.</div>
        )}
      </div>

      <div style={cardStyle({ borderTop:`4px solid ${T.blue}` })}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12, gap:12, flexWrap:"wrap" }}>
          <div style={cardLblStyle({ marginBottom:0 })}>Opportunities for your lender</div>
          <span style={{ fontSize:11.5, color:T.fgS }}>{lenderOpps.length ? `${lenderOpps.length} surfaced from Financial Analysis` : "Nothing surfaced yet"}</span>
        </div>
        {faHasData ? (
          lenderOpps.length ? (
            <>
              <div style={{ fontSize:12.5, color:T.fgM, marginBottom:16, lineHeight:1.55 }}>Read straight off the financial analysis, not a product list. Each one names the ratio that triggered it, so the conversation starts from this operation's own numbers.</div>
              {lenderOpps.map((o,i) => (
                <FindingBlock key={i} kind={o.kind} tag={o.tag} heading={o.title} source={o.signal}>
                  <p style={{ fontSize:13.5, color:T.fgM, margin:0, lineHeight:1.6 }}>{o.body}</p>
                </FindingBlock>
              ))}
              <Flag type="info">These are conversation starters drawn from ratio thresholds, not credit decisions or product recommendations. Which ones are actually appropriate depends on the full credit picture.</Flag>
            </>
          ) : (
            <div style={{ fontSize:13.5, fontStyle:"italic", color:T.fgS }}>No thresholds tripped. On the numbers entered, this operation is not showing a financial condition that points to a specific lender action.</div>
          )
        ) : (
          <div style={{ fontSize:13.5, fontStyle:"italic", color:T.fgS }}>Not available yet. Complete the financial data in Financial Analysis and any lender-relevant conditions will surface here.</div>
        )}
      </div>

      {mfp ? (() => {
        const applied = Object.entries(mfp.overrides || {}).filter(([,o]) => typeof o.applied === "number");
        const bigGaps = applied.filter(([,o]) => typeof o.assessed === "number" && Math.abs(o.applied - o.assessed) >= 1.0);
        return (
          <div style={cardStyle({ borderTop:`4px solid ${T.blue}` })}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12, gap:12, flexWrap:"wrap" }}>
              <div style={cardLblStyle({ marginBottom:0 })}>Measured, not assessed</div>
              <button type="button" onClick={()=>setView("assessment")} style={{ ...btnStyle("outline"), fontSize:11.5, padding:"6px 14px", minHeight:32 }}>Open the assessment →</button>
            </div>
            <div style={{ fontSize:12.5, color:T.fgM, marginBottom:applied.length?12:0, lineHeight:1.55 }}>
              {applied.length
                ? `${applied.length} of ${MFP_COVERAGE.total} questions carry a metric from your module data. Where the question literally asks for a number the metric replaces the rating; elsewhere it can lift the rating by one band or drop it by two. Your assessed scores are kept throughout.`
                : "A profile is loaded but no module data yet touches a question. Metrics appear as Financial Analysis fills in: enterprise revenue, the accounting profile, labor, tracking and the balance sheet."}
            </div>
            {applied.map(([q,o]) => (
              <div key={q} style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline", gap:12, flexWrap:"wrap", padding:"8px 0", borderBottom:`1px solid ${T.div}` }}>
                <span style={{ fontSize:13.5, color:T.navy }}><b style={{ fontWeight:600 }}>{q}</b> <span style={{ color:T.fgM }}>{o.raw}</span></span>
                <span style={{ fontSize:13, color:T.fgM, display:"flex", alignItems:"baseline", gap:10 }}>
                  <span>{o.assessed == null ? "—" : o.assessed.toFixed(1)} <span style={{ color:T.fgS }}>→</span> <b style={{ color: o.assessed == null ? T.navy : o.applied < o.assessed ? T.red : o.applied > o.assessed ? T.dgreen : T.navy }}>{o.applied.toFixed(1)}</b></span>
                  <ProvenanceBadge badge={o.type === "full" ? "measured" : "adjusted"} />
                </span>
              </div>
            ))}
            {bigGaps.length > 0 && (
              <div style={{ marginTop:14 }}>
                <Flag type="warn">
                  {bigGaps.length === 1 ? "One question sits" : `${bigGaps.length} questions sit`} a full point or more from how {bigGaps.length === 1 ? "it was" : "they were"} assessed: {bigGaps.map(([q]) => q).join(", ")}. That gap is worth a conversation.
                </Flag>
              </div>
            )}
          </div>
        );
      })() : (
        <div style={cardStyle({ borderTop:`4px solid ${T.blue}` })}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10, gap:12, flexWrap:"wrap" }}>
            <div style={cardLblStyle({ marginBottom:0 })}>No assessment profile loaded</div>
            <button type="button" onClick={()=>setView("assessment")} style={{ ...btnStyle("outline"), fontSize:11.5, padding:"6px 14px", minHeight:32 }}>See what your numbers can score →</button>
          </div>
          <div style={{ fontSize:12.5, color:T.fgM, lineHeight:1.55 }}>
            The scores below are sample figures. Upload the MFP assessment profile to replace them with your own {MFP_COVERAGE.total}-question assessment, with module metrics applied where they bear on a question{noProfile && noProfile.scored.length ? ` — ${noProfile.scored.length} question${noProfile.scored.length===1?"":"s"} can already be scored from your data` : ""}.
          </div>
        </div>
      )}

      <div style={cardStyle({ borderTop:`4px solid ${T.navy}` })}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14, gap:12, flexWrap:"wrap" }}>
          <div style={cardLblStyle({ marginBottom:0 })}>MFP assessment scores</div>
          <span style={{ fontSize:11.5, color:T.fgS }}>{mfp ? "Four categories, twelve blocks · metrics applied where available" : "Four categories, twelve dimensions · sample until a profile is loaded"}</span>
        </div>

        {/* overall */}
        <div style={{ display:"flex", alignItems:"baseline", justifyContent:"space-between", gap:14, background:T.bgAlt, borderRadius:8, padding:"14px 18px", marginBottom:16 }}>
          <span style={{ fontSize:13.5, color:T.fgM }}><b style={{ color:T.fg, fontWeight:600 }}>Your whole farm business</b> <span style={{ color:T.fgS, fontSize:12 }}>— overall MFP score{mfp ? ", mean of twelve block scores" : ""}</span></span>
          <span style={{ fontSize:28, fontWeight:600, color:T.navy, whiteSpace:"nowrap" }}>{overall}<span style={{ fontSize:13, fontWeight:400, color:T.fgS }}> / 100</span></span>
        </div>

        {/* four categories */}
        <div style={{ fontSize:11, letterSpacing:"0.13em", color:T.fgS, textTransform:"uppercase", marginBottom:10 }}>Category scores</div>
        <div style={{ marginBottom:20 }}>
          {Object.entries(CATS).map(([cid,c]) => {
            const st = c.score>=67?"strong":c.score>=34?"watch":"vuln";
            return (
              <div key={cid} style={{ display:"flex", alignItems:"center", gap:14, padding:"9px 0", borderBottom:`1px dashed ${T.border}` }}>
                <span style={{ width:170, fontSize:13.5, fontWeight:600, color:T.fg, flexShrink:0 }}>{c.label}</span>
                <div style={{ flex:1, height:8, background:"#dde1e8", borderRadius:4, overflow:"hidden" }}>
                  <div style={{ width:`${c.score}%`, height:"100%", background:scColor(st), borderRadius:4 }} />
                </div>
                <span style={{ width:62, textAlign:"right", fontSize:15, fontWeight:600, color:scColor(st), flexShrink:0 }}>{c.score}<span style={{ fontSize:11, fontWeight:400, color:T.fgS }}> /100</span></span>
              </div>
            );
          })}
        </div>

        {/* twelve dimensions, grouped by category */}
        <div style={{ fontSize:11, letterSpacing:"0.13em", color:T.fgS, textTransform:"uppercase", marginBottom:10 }}>{mfp ? "Block scores" : "Dimension index scores"}</div>
        {Object.entries(CATS).map(([cid,c]) => (
          <div key={cid} style={{ marginBottom:14 }}>
            <div style={{ fontSize:11.5, fontWeight:600, color:T.blue, marginBottom:5 }}>{c.label}</div>
            {AREAS.filter(a => a.cat===cid).map(a => {
              const st = a.score>=3.5?"strong":a.score>=2.5?"watch":"vuln";
              return (
                <div key={a.id} style={{ display:"flex", alignItems:"center", gap:12, padding:"6px 0 6px 12px", borderLeft:`2px solid ${T.div}` }}>
                  <span style={{ width:26, fontSize:11, color:T.fgS, flexShrink:0 }}>{String(a.n).padStart(2,"0")}</span>
                  <span style={{ width:200, fontSize:12.5, color:T.fgM, flexShrink:0 }}>{a.label}</span>
                  <div style={{ flex:1, height:6, background:"#dde1e8", borderRadius:3, overflow:"hidden", position:"relative" }}>
                    <div style={{ width:`${(a.score/5)*100}%`, height:"100%", background:scColor(st), borderRadius:3 }} />
                    {a.measured && a.assessed !== a.score && <div title={`Assessed ${a.assessed.toFixed(1)} / 5`} style={{ position:"absolute", top:-2, bottom:-2, left:`calc(${(a.assessed/5)*100}% - 1px)`, width:2, background:T.navy }} />}
                  </div>
                  <span style={{ width:50, textAlign:"right", fontSize:13, fontWeight:600, color:scColor(st), flexShrink:0 }}>{a.score.toFixed(1)}<span style={{ fontSize:10.5, fontWeight:400, color:T.fgS }}> /5</span></span>
                  {a.measured ? <span title={`Assessed ${a.assessed.toFixed(1)} / 5`}><ProvenanceBadge badge={a.badge || "adjusted"} /></span> : mfp ? <ProvenanceBadge badge="assessed" /> : a.module ? <span style={{ ...pillStyle("strong"), flexShrink:0 }}>module</span> : null}
                </div>
              );
            })}
          </div>
        ))}
        <Flag type="info">The three lowest-scoring dimensions, weighted for whether they gate other progress or drive near-term lift, become the priorities on the Priority actions tab.</Flag>
      </div>

      <Flag type="info">This profile is shared across all three modules. Financial Analysis and Revenue Diversification each offer a one-click way to pull matching fields from here instead of re-entering them.</Flag>
      </>)}
    </div>
  );
}


// ══════════════════════─══════════════════════════════════════════════════════
// LEGACY — Transition readiness
// ════════─════─═════════════════════════════════════─═════════════════════════
// Deliberately does NOT open with assets. Operational transition is about who runs
// the business; succession is about who owns it. This module tests the operating
// question so the ownership question can be answered honestly, and hands off to
// Legacy Acres for the inventory only once the family is actually ready for it.
//
// Three rules this module holds to: the three transfers stay separated everywhere,
// nothing here scores the family, and the tool is willing to say "not yet".

const LEG_NORMALIZE = [
  { tag:"THE TIMING", head:"Almost nobody starts this early", body:"Most families begin when something forces it. A health scare, a bad year, a conversation that went badly, or a neighbor's transfer that fell apart. Arriving late is the normal way to arrive." },
  { tag:"THE SILENCE", head:"The conversation has probably been avoided for years", body:"Both generations are usually waiting for the other to raise it. The senior generation does not want to look like they are leaving. The successor does not want to look like they are asking." },
  { tag:"THE IDENTITY", head:"Stepping back can feel like being erased", body:"For many operators the farm is not what they do, it is who they are. That is why plans stall on something that looks financial and is not." },
  { tag:"THE RESENTMENT", head:"There is often something nobody has said", body:"Years of below-market wages, a promise heard differently, or a sibling who left and still expects a share can sit underneath the financial questions." },
  { tag:"THE MONEY", head:"The operation often cannot support two households", body:"This is common and it is not a verdict on the farm. It is a number the plan has to solve rather than a reason to stop." },
];

const LEG_STAGES = [
  { n:1,  label:"Before you start" },
  { n:2,  label:"The people" },
  { n:3,  label:"The successor question" },
  { n:4,  label:"What exists on paper" },
  { n:5,  label:"The three transfers" },
  { n:6,  label:"The next chapter" },
  { n:7,  label:"Two households" },
  { n:8,  label:"Successor readiness" },
  { n:9,  label:"Who knows what" },
  { n:10, label:"Fair is not equal" },
  { n:11, label:"Triggers & contingencies" },
  { n:12, label:"Rented ground & relationships" },
  { n:13, label:"Parcels and land valuation" },
  { n:14, label:"Where this leaves you" },
];

const TRANSFERS = [
  { id:"labor",      label:"Labor",      desc:"Who does the physical work" },
  { id:"management", label:"Management", desc:"Who makes the decisions" },
  { id:"ownership",  label:"Ownership",  desc:"Whose name is on the asset" },
];
const HORIZONS = [
  { id:"now",  label:"Today" },
  { id:"y3",   label:"In 3 years" },
  { id:"y5",   label:"In 5 years" },
  { id:"y10",  label:"In 10 years" },
];

// Exposure, not competence. Each unchecked item is a specific decision to hand over.
const SUCCESSOR_EXPOSURE = [
  { id:"lease",     label:"Negotiated a lease on their own" },
  { id:"loan",      label:"Sat a loan meeting without you in the room" },
  { id:"marketing", label:"Made a grain or livestock marketing decision alone" },
  { id:"hire",      label:"Hired or let go of someone" },
  { id:"capital",   label:"Chosen a capital purchase and lived with it" },
  { id:"landlord",  label:"Handled a landlord conversation start to finish" },
  { id:"budget",    label:"Built and managed a full crop or enterprise budget" },
];

const KNOWS_WHAT = [
  { id:"successor",   label:"The successor" },
  { id:"seniorSpouse",label:"Senior generation spouse" },
  { id:"succSpouse",  label:"Successor's spouse or partner" },
  { id:"offFarm",     label:"Off-farm children" },
  { id:"advisors",    label:"Attorney, accountant, lender" },
];
const KNOWS_LEVEL = ["Not discussed", "Assumed but never said", "Talked about it", "In writing"];

const FAIR_APPROACHES = [
  { id:"insurance", label:"Life insurance funds the non-farm heirs", body:"Land stays whole and stays farmed. The off-farm heirs are made whole in cash rather than in acres." },
  { id:"splitOwn",  label:"Separate ownership from operating rights", body:"Off-farm heirs hold land; the on-farm heir holds a long-term lease with a right of first refusal. Everyone owns something, one person farms it." },
  { id:"buysell",   label:"Buy-sell agreement with an agreed formula", body:"The valuation method is settled now, in calm conditions, rather than argued later at the worst possible moment." },
  { id:"sweat",     label:"Explicit credit for sweat equity", body:"The on-farm heir's years of below-market wages are written down as a number rather than left as an unspoken debt." },
];

const CONTINGENCIES = [
  { id:"death",       label:"Death", note:"The one most plans are built around." },
  { id:"disability",  label:"Disability", note:"More likely than death during the transition window and harder on the business. It consumes cash and attention at the same time while triggering none of the estate mechanisms.", weight:true },
  { id:"divorce",     label:"Divorce", note:"Either generation. Can put farm assets in front of a court." },
  { id:"disagreement",label:"Disagreement", note:"The two generations stop being able to work together." },
  { id:"disinterest", label:"Disinterest", note:"The successor decides in five years that they do not want it after all." },
];

const READINESS_TIERS = {
  conversation: { label:"Conversation stage", pill:"vuln",
    signal:"Assumptions have not been voiced, successor clarity is missing, or the identity question is unanswered.",
    rec:"Have the structured family conversation first. An asset inventory right now would be premature, and filling one out will not move anything." },
  operational: { label:"Operational stage", pill:"watch",
    signal:"A successor is identified, but management transfer has not started or is incomplete.",
    rec:"Work the management handover list from the successor readiness stage. You can begin the asset inventory alongside it." },
  structural: { label:"Structural stage", pill:"watch",
    signal:"Management is genuinely transferring, the two-household math is done, and the family is broadly aligned.",
    rec:"Full asset inventory and valuation in Legacy Acres, then take it to your advisors." },
  execution: { label:"Execution stage", pill:"strong",
    signal:"The decisions are made. What is missing is the paperwork.",
    rec:"Take the output to your attorney, accountant, and lender. This module has done its job." },
};

// Tier is derived from process state, never from a judgment about the family.
const legacyTier = (leg) => {
  const d = leg.data || {};
  const t = d.transfers || {};
  const mgmtNow = Number((t.management||{}).now || 0);
  const hasSuccessor = d.successorStatus === "identified" || d.successorStatus === "working";
  const noSuccessorPath = d.successorStatus === "none" && !!d.noSuccessorPath;
  const identityAnswered = !!(d.nextChapterWeek && d.nextChapterRole);
  const householdsDone = !!d.householdModeled;
  const toldKey = ["successor","seniorSpouse","offFarm"].every(k => { const v=(d.knows||{})[k]; return v === 2 || v === 3; });
  const fairWritten = (d.fairParagraph||"").trim().length > 40;
  const contingenciesDone = CONTINGENCIES.filter(c => ((d.contingency||{})[c.id]||"").trim().length > 3).length >= 3;

  if (!(hasSuccessor || noSuccessorPath) || !identityAnswered || !toldKey) return "conversation";
  if (mgmtNow < 30) return "operational";
  if (!householdsDone || !fairWritten) return "structural";
  if (contingenciesDone) return "execution";
  return "structural";
};

function LegacyVoiceField({ children }) {
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(true);
  const [interim, setInterim] = useState("");
  const [voiceError, setVoiceError] = useState("");
  const recognitionRef = useRef(null);
  const wantListeningRef = useRef(false);
  const childrenRef = useRef(children);

  useEffect(() => { childrenRef.current = children; });

  useEffect(() => {
    if (!(window.SpeechRecognition || window.webkitSpeechRecognition)) setSupported(false);
    return () => { wantListeningRef.current = false; recognitionRef.current?.abort?.(); recognitionRef.current = null; };
  }, []);

  const startRecognition = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";
    recognition.onresult = (event) => {
      let finalText = "";
      let interimText = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0]?.transcript || "";
        if (event.results[i].isFinal) finalText += piece; else interimText += piece;
      }
      setInterim(interimText.trim());
      const spoken = finalText.trim();
      const onChange = childrenRef.current?.props?.onChange;
      if (!spoken || !onChange) return;
      const current = childrenRef.current.props.value || "";
      onChange({ target: { value: `${current}${current && !/\s$/.test(current) ? " " : ""}${spoken}` } });
    };
    recognition.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        wantListeningRef.current = false;
        setVoiceError("Microphone access is blocked. Allow it in your browser settings and try again.");
      }
    };
    recognition.onend = () => {
      setInterim("");
      if (wantListeningRef.current) {
        // Browsers end a session after a pause or a time cap; restart until the farmer presses Stop.
        setTimeout(() => {
          if (!wantListeningRef.current) return;
          try { startRecognition(); } catch { wantListeningRef.current = false; setListening(false); }
        }, 150);
      } else {
        setListening(false);
      }
    };
    recognitionRef.current = recognition;
    recognition.start();
  };

  const toggleListening = () => {
    if (!supported) return;
    if (listening) {
      wantListeningRef.current = false;
      recognitionRef.current?.stop();
      setListening(false);
      setInterim("");
      return;
    }
    setVoiceError("");
    wantListeningRef.current = true;
    try { startRecognition(); setListening(true); } catch { wantListeningRef.current = false; }
  };

  return (
    <div>
      <div style={{ display:"flex", alignItems:"flex-start", gap:8 }}>
        <div style={{ flex:1 }}>{children}</div>
        <button type="button" onClick={toggleListening} disabled={!supported} aria-label={listening ? "Stop voice input" : "Answer by voice"} aria-pressed={listening} style={{ ...btnStyle(listening ? "primary" : "outline", T.blue), fontSize:11.5, padding:"7px 10px", whiteSpace:"nowrap", opacity:supported?1:.5 }}>
          {listening ? "Stop" : "Speak"}
        </button>
      </div>
      {listening && <div role="status" style={{ marginTop:5, fontSize:11.5, color:T.blue }}>Listening… keep talking as long as you like, then press Stop.{interim ? ` ${interim}` : ""}</div>}
      {voiceError && <div role="alert" style={{ marginTop:4, fontSize:11, color:T.fgS }}>{voiceError}</div>}
      {!supported && <div style={{ marginTop:4, fontSize:11, color:T.fgS }}>Voice input is unavailable in this browser.</div>}
    </div>
  );
}

const legRow = (label, children, sub) => {
  const isVoiceAnswer = children?.type === "textarea" || (children?.type === "input" && [undefined, "text"].includes(children?.props?.type));
  return (
    <div style={{ marginBottom:16 }}>
      <label style={labelStyle}>{label}</label>
      {sub && <div style={{ fontSize:11.5, color:T.fgS, marginBottom:6, fontStyle:"italic" }}>{sub}</div>}
      {isVoiceAnswer ? <LegacyVoiceField>{children}</LegacyVoiceField> : children}
    </div>
  );
};

// ══════���════════════════════════════════════─══════════════─══════════════════
// LAND VALUATION ─ Phase 1 engine
// ═════════════════════════════════════════════════════════════════════════════
// Land class routes to a method rather than one model with adjustments bolted on.
// Two independent methods run on income-producing classes and their divergence
// sets confidence, so the tier is derived rather than asserted. Refer-out classes
// return no number at all, which is the point: a tool that knows what it does not
// know is worth more than one that returns a number for everything.
//
// WHAT IS NOT HERE: live USDA SDA soil queries and live NASS ingestion. The spec
// is explicit that both belong in a scheduled batch job writing to our own table,
// which needs a backend this app does not have yet. Benchmarks below are labeled
// placeholders and every one is user-overridable. Provenance records which is which,
// so a placeholder can never be mistaken for a USDA figure.

const LAND_CLASSES = [
  { id:"dryland",   label:"Dryland row crop",       methods:"both",   series:"cropland",   conf:"High",   note:"Soil-driven. The method works best here." },
  { id:"irrigated", label:"Irrigated row crop",     methods:"both",   series:"irrigated",  conf:"Medium", note:"Water right is flagged separately and is not valued here." },
  { id:"pasture",   label:"Pasture / rangeland",    methods:"both",   series:"pasture",    conf:"Medium", note:"Carrying capacity matters more than soil index in the West." },
  { id:"crp",       label:"CRP / conservation",     methods:"incomeOnly", series:"cropland", conf:"Medium", note:"Valued off the contract payment, not a rental market." },
  { id:"nontillable",label:"Non-tillable",          methods:"discount", series:"cropland",  conf:"Low",    note:"Woods, waste, wetland, roads. Discounted against the parcel's class." },
  { id:"timber",    label:"Timberland",             methods:"refer",  series:null,         conf:"Refer",  note:"Value is standing volume and stumpage market. Not derivable from soil and a county average." },
  { id:"permanent", label:"Permanent crops",        methods:"refer",  series:null,         conf:"Refer",  note:"Orchard, vineyard, grove. Value is in the trees, their age and variety, and the water." },
  { id:"farmstead", label:"Farmstead / building site", methods:"refer", series:null,       conf:"Refer",  note:"Improvements dominate. Handled as a separate asset class." },
];

// PLACEHOLDER benchmarks. Approximate, round, and not USDA figures. They exist so
// the engine runs and the maths is inspectable before the ingestion job is built.
// Every one is editable per parcel and provenance marks the source as placeholder.
const BENCH_PLACEHOLDER = {
  IA:{cropland:11500,irrigated:12500,pasture:3900,rentCropland:280,rentIrrigated:300,rentPasture:60,nccpiMean:0.72},
  IL:{cropland:9800, irrigated:10500,pasture:3400,rentCropland:265,rentIrrigated:285,rentPasture:55,nccpiMean:0.70},
  IN:{cropland:8600, irrigated:9200, pasture:3100,rentCropland:245,rentIrrigated:265,rentPasture:52,nccpiMean:0.66},
  MN:{cropland:8100, irrigated:8800, pasture:2600,rentCropland:225,rentIrrigated:245,rentPasture:45,nccpiMean:0.63},
  NE:{cropland:6400, irrigated:9100, pasture:1300,rentCropland:175,rentIrrigated:275,rentPasture:32,nccpiMean:0.55},
  OH:{cropland:7900, irrigated:8300, pasture:2900,rentCropland:215,rentIrrigated:230,rentPasture:48,nccpiMean:0.64},
  SD:{cropland:4200, irrigated:5600, pasture:1500,rentCropland:145,rentIrrigated:190,rentPasture:35,nccpiMean:0.50},
  ND:{cropland:3100, irrigated:4200, pasture:1000,rentCropland:110,rentIrrigated:150,rentPasture:25,nccpiMean:0.47},
  KS:{cropland:3300, irrigated:5200, pasture:1600,rentCropland:105,rentIrrigated:180,rentPasture:28,nccpiMean:0.46},
  MO:{cropland:5600, irrigated:6400, pasture:3000,rentCropland:165,rentIrrigated:195,rentPasture:45,nccpiMean:0.54},
  WI:{cropland:6100, irrigated:6700, pasture:2700,rentCropland:160,rentIrrigated:180,rentPasture:48,nccpiMean:0.58},
  KY:{cropland:5400, irrigated:5900, pasture:3600,rentCropland:160,rentIrrigated:175,rentPasture:42,nccpiMean:0.52},
  TX:{cropland:2600, irrigated:4400, pasture:2200,rentCropland:45, rentIrrigated:130,rentPasture:8, nccpiMean:0.38},
  MT:{cropland:1400, irrigated:3200, pasture:900, rentCropland:38, rentIrrigated:110,rentPasture:9, nccpiMean:0.34},
  CO:{cropland:2400, irrigated:5100, pasture:900, rentCropland:55, rentIrrigated:160,rentPasture:10,nccpiMean:0.40},
};
const BENCH_STATES = Object.keys(BENCH_PLACEHOLDER);
const NONTILLABLE_RATE = 0.35; // fraction of the parcel class rate applied to non-tillable acres

const lcOf = (id) => LAND_CLASSES.find(c => c.id === id) || LAND_CLASSES[0];

// Runs the routed valuation for one parcel and returns the numbers plus the
// provenance needed to reproduce it later, which is the whole point of the design.
const valueParcel = (p) => {
  const cls = lcOf(p.landClass);
  const bench = BENCH_PLACEHOLDER[p.state] || null;
  const deeded = parseFloat(p.deededAcres) || 0;
  const tillable = parseFloat(p.tillableAcres) || 0;
  const nonTillable = Math.max(0, deeded - tillable);

  const base = { cls, requiresAppraisal:false, methodA:null, methodB:null, divergence:null,
                 confidence:cls.conf, low:null, mid:null, high:null, provenance:{} };

  if (cls.methods === "refer") {
    return { ...base, requiresAppraisal:true,
      why:`${cls.label} is outside the model. ${cls.note}`,
      provenance:{ landClass:cls.id, routed:"refer-out", reason:cls.note } };
  }
  if (!bench) {
    return { ...base, requiresAppraisal:true,
      why:"No benchmark is loaded for this state yet. Enter a value per acre manually, or wait for the benchmark ingestion job.",
      provenance:{ landClass:cls.id, routed:"no-benchmark", state:p.state || "not set" } };
  }

  const seriesKey = cls.series === "irrigated" ? "irrigated" : cls.series === "pasture" ? "pasture" : "cropland";
  const rentKey   = seriesKey === "irrigated" ? "rentIrrigated" : seriesKey === "pasture" ? "rentPasture" : "rentCropland";
  const benchVal  = parseFloat(p.benchOverride) || bench[seriesKey];
  const cashRent  = parseFloat(p.rentOverride)  || bench[rentKey];
  const meanNccpi = bench.nccpiMean;
  const parcelNccpi = parseFloat(p.nccpi) || meanNccpi;      // falls back to the state mean
  const usedRegionalSoil = !p.nccpi;
  const prodMult  = meanNccpi > 0 ? parcelNccpi / meanNccpi : 1;

  // Method A — sales comparison proxy, productivity indexed
  const methodA = benchVal * prodMult * tillable + nonTillable * (benchVal * NONTILLABLE_RATE);

  // Cap rate is derived from the STATE table baseline, never from a parcel override.
  // Deriving it from the overridden benchmark would make Method B track Method A
  // algebraically (B reduces to benchmark x acres), and the convergence check would
  // read zero on exactly the parcels it exists to catch. Anchoring the rate to the
  // state baseline is what lets an override on one method contradict the other.
  const baselineBench = bench[seriesKey];
  const baselineRent  = bench[rentKey];
  const derivedCap = baselineBench > 0 ? baselineRent / baselineBench : 0;
  const capRate = parseFloat(p.capOverride) ? parseFloat(p.capOverride)/100 : derivedCap;
  const capDerivation = parseFloat(p.capOverride) ? "user_supplied" : "derived_from_state_baseline";

  // Method B — income capitalization. CRP uses the contract payment as the stream.
  let methodB = null;
  if (cls.methods === "both" && capRate > 0) methodB = (cashRent * tillable) / capRate;
  if (cls.methods === "incomeOnly" && capRate > 0) {
    const crpRate = parseFloat(p.crpPayment) || 0;
    methodB = crpRate > 0 ? (crpRate * tillable) / capRate : null;
  }
  if (cls.methods === "discount") methodB = null;

  let divergence = null, confidence = cls.conf, requiresAppraisal = false, why = null;
  if (methodA && methodB) {
    divergence = Math.abs(methodA - methodB) / ((methodA + methodB) / 2);
    if (divergence < 0.15) confidence = "High";
    else if (divergence <= 0.35) confidence = "Medium";
    else { confidence = "Low"; requiresAppraisal = true;
      why = "Comparable-sales methods value this ground well above what its rental income supports, which often indicates non-agricultural development value. This parcel is a good candidate for a professional appraisal."; }
  }

  const vals = [methodA, methodB].filter(v => v && v > 0);
  const mid = vals.length ? vals.reduce((a,b)=>a+b,0) / vals.length : null;
  const low = vals.length ? Math.min(...vals) : null;
  const high = vals.length ? Math.max(...vals) : null;

  return {
    cls, methodA, methodB, divergence, confidence, requiresAppraisal, why,
    low, mid, high,
    provenance: {
      landClass: cls.id,
      benchmark: benchVal, benchmarkSource: p.benchOverride ? "user_supplied" : "placeholder_table",
      benchmarkVintage: p.benchOverride ? "entered by user" : "placeholder, pending NASS ingestion",
      series: seriesKey, cashRent, cashRentSource: p.rentOverride ? "user_supplied" : "placeholder_table",
      nccpi: parcelNccpi, nccpiSource: usedRegionalSoil ? "state mean, no boundary supplied" : "user_supplied",
      stateMeanNccpi: meanNccpi, productivityMultiplier: prodMult,
      capRate, capRateDerivation: capDerivation,
      capRateCaveat: capDerivation === "derived_from_state_baseline" ? "Derived from the same benchmark series as Method A, so the two methods are only partially independent at state-average productivity. A published regional cap rate would separate them properly." : null,
      tillableAcres: tillable, nonTillableAcres: nonTillable, nonTillableRate: NONTILLABLE_RATE,
      methodVersion: "phase1-v1",
    },
  };
};


// ══════════════════════════════════════════════════════════════─══════════════
// BLIND COMPARE — the same questions, answered independently
// ─════─═════════════════════════════════════════─══════════════════─════════
// One array drives both sides and the comparison, so the two generations are
// provably answering the same question rather than two similar ones.
//
// Three rules this holds to. Neither side sees the other's answer until both have
// finished AND both have consented, because a comparison one party can read early
// becomes a negotiating advantage. Gaps are presented as conversation material and
// never as one side being right. And nothing here is scored, because the moment a
// family can lose at this, they stop telling it the truth.

const MIRROR = [
  { id:"labor", kind:"pct", topic:"Labor",
    senior:"What share of the physical work does the successor do today?",
    succ:"What share of the physical work do you do today?",
    gapNote:"Labor almost always transfers first, so agreement here is common and not very informative." },
  { id:"management", kind:"pct", topic:"Management",
    senior:"What share of the decisions does the successor make today?",
    succ:"What share of the decisions do you actually make today?",
    gapNote:"This is the gap that matters most. Senior generations consistently read management as further transferred than the successor experiences it." },
  { id:"ownership", kind:"pct", topic:"Ownership",
    senior:"What share of the assets does the successor own today?",
    succ:"What share of the assets do you own today?",
    gapNote:"Usually the smallest number on both sides. Disagreement here often means an informal promise was heard as a commitment." },
  { id:"mgmtDate", kind:"text", topic:"Management timeline",
    senior:"When should management transfer be complete?",
    succ:"When do you expect to be running this business?",
    gapNote:"A difference of a few years here is the difference between a successor who waits and one who leaves." },
  { id:"ownDate", kind:"text", topic:"Ownership timeline",
    senior:"When should ownership transfer begin?",
    succ:"When do you expect to start owning part of this?",
    gapNote:"" },
  { id:"seniorRole", kind:"text", topic:"The senior's ongoing role",
    senior:"After transition, what are you still responsible for?",
    succ:"After transition, what do you think they want to stay responsible for?",
    gapNote:"The successor guessing this wrong is extremely common, and it is the cheapest misunderstanding on this list to fix." },
  { id:"discussed", kind:"select", topic:"How much has been said",
    options:["Barely at all","Assumed but never said plainly","Talked about it","Written down and agreed"],
    senior:"How much of this has actually been discussed with the successor?",
    succ:"How much of this has actually been discussed with you?",
    gapNote:"Someone who has assumed for twenty years will often report it as discussed. This is the question self-reporting cannot answer alone." },
  { id:"viable", kind:"select", topic:"Is the business viable",
    options:["No, not as it stands","Only with significant change","Yes, with normal management","Yes, clearly"],
    senior:"Is this business viable for another generation?",
    succ:"Is this business viable for you to build a life on?",
    gapNote:"If the successor is less confident than the senior generation, that is worth knowing before ownership moves." },
  { id:"exposure", kind:"checklist", topic:"What the successor has actually done",
    senior:"Which of these has the successor done independently?",
    succ:"Which of these have you actually done on your own?",
    gapNote:"Sitting in on a decision and making it are different things, and the two sides routinely score this differently." },
];

const GAP_BANDS = { aligned:{ label:"Aligned", pill:"strong" }, notable:{ label:"Worth a conversation", pill:"watch" }, wide:{ label:"Wide gap", pill:"vuln" } };

const mirrorSeniorVal = (leg, m) => {
  const d = leg.data || {};
  if (m.kind === "pct") return (d.transfers||{})[m.id] ? (d.transfers[m.id].now ?? "") : "";
  if (m.id === "mgmtDate") return d.dateManagement || "";
  if (m.id === "ownDate") return d.dateOwnership || "";
  if (m.id === "seniorRole") return d.nextChapterRole || "";
  if (m.id === "discussed") return d.mirrorDiscussed ?? "";
  if (m.id === "viable") return d.mirrorViable ?? "";
  if (m.id === "exposure") return d.exposure || {};
  return "";
};
const mirrorSuccVal = (leg, m) => {
  const s = leg.succ || {};
  if (m.kind === "pct") return (s.transfers||{})[m.id] ?? "";
  if (m.id === "exposure") return s.exposure || {};
  return s[m.id] ?? "";
};

const hasVal = (m, v) => {
  if (m.kind === "checklist") return Object.keys(v||{}).length > 0;
  return v !== "" && v !== null && v !== undefined;
};

// Gap classification per question kind. Percentages band on distance, text and
// select on whether they match, checklist on how many items disagree.
const mirrorGap = (m, a, b) => {
  if (!hasVal(m,a) || !hasVal(m,b)) return { band:null, detail:"One side has not answered this yet." };
  if (m.kind === "pct") {
    const diff = Math.abs(Number(a) - Number(b));
    const band = diff < 15 ? "aligned" : diff <= 34 ? "notable" : "wide";
    return { band, diff, detail:`${diff} points apart` };
  }
  if (m.kind === "select") {
    const diff = Math.abs(Number(a) - Number(b));
    const band = diff === 0 ? "aligned" : diff === 1 ? "notable" : "wide";
    return { band, diff, detail: diff === 0 ? "Same answer" : `${diff} step${diff>1?"s":""} apart` };
  }
  if (m.kind === "checklist") {
    const disagree = SUCCESSOR_EXPOSURE.filter(x => !!a[x.id] !== !!b[x.id]);
    const band = disagree.length === 0 ? "aligned" : disagree.length <= 2 ? "notable" : "wide";
    return { band, diff:disagree.length, items:disagree, detail: disagree.length === 0 ? "Same reading on all seven" : `${disagree.length} of 7 read differently` };
  }
  const norm = (x) => String(x).trim().toLowerCase().replace(/[^a-z0-9 ]/g,"");
  const same = norm(a) === norm(b);
  return { band: same ? "aligned" : "notable", detail: same ? "Effectively the same" : "Different answers" };
};

const mirrorProgress = (leg) => {
  let sen = 0, suc = 0;
  MIRROR.forEach(m => {
    if (hasVal(m, mirrorSeniorVal(leg,m))) sen++;
    if (hasVal(m, mirrorSuccVal(leg,m))) suc++;
  });
  return { sen, suc, total: MIRROR.length };
};

// Ordered by gap size, so the comparison doubles as the conversation agenda.
const compareRows = (leg) => {
  const order = { wide:0, notable:1, aligned:2 };
  return MIRROR.map(m => {
    const a = mirrorSeniorVal(leg,m), b = mirrorSuccVal(leg,m);
    return { m, a, b, gap: mirrorGap(m,a,b) };
  }).sort((x,y) => {
    const xo = x.gap.band ? order[x.gap.band] : 3, yo = y.gap.band ? order[y.gap.band] : 3;
    if (xo !== yo) return xo - yo;
    return (y.gap.diff||0) - (x.gap.diff||0);
  });
};

const compareUnlocked = (leg) => {
  const p = mirrorProgress(leg);
  return p.sen >= 6 && p.suc >= 6 && !!(leg.data||{}).consentCompare && !!(leg.succ||{}).consentCompare;
};

const SUCC_STAGES = [
  { n:1, label:"Your read on the transfers" },
  { n:2, label:"What you would build" },
  { n:3, label:"What you have actually done" },
  { n:4, label:"Sweat equity" },
  { n:5, label:"What you think they want" },
  { n:6, label:"What you need to commit" },
];

// ── Stage 1 — Before you start ────────────────────────────────────────────────
function LEG0({ leg, setLegData }) {
  const d = leg.data || {};
  const set = (key) => (event) => setLegData({ [key]: event.target.value });
  return <div><Head eyebrow="Legacy · Stage 1" title="Before you start" sub="If this feels late, awkward, or harder than it should, that is normal. Most families arrive here because something made the conversation impossible to keep avoiding." /><div style={cardStyle()}><div style={cardLblStyle()}>What families recognize themselves in</div>{LEG_NORMALIZE.map((item) => <div key={item.tag} style={{ borderTop:`1px solid ${T.div}`, padding:"14px 0" }}><div style={{ color:T.fgS, fontSize:10.5, fontWeight:700, letterSpacing:".12em" }}>{item.tag}</div><h3 style={{ color:T.navy, fontSize:17, margin:"5px 0 4px" }}>{item.head}</h3><p style={{ color:T.fgM, fontSize:13.5, lineHeight:1.6, margin:0 }}>{item.body}</p></div>)}</div><div style={cardStyle()}><div style={cardLblStyle()}>Optional, private starting point</div>{legRow("What made you open this today?", <textarea style={inputStyle({ minHeight:70 })} value={d.startedWhy || ""} onChange={set("startedWhy")} placeholder="A change, a worry, a conversation, or simply that it is time." />)}{legRow("What would make this feel useful rather than intrusive?", <textarea style={inputStyle({ minHeight:70 })} value={d.usefulNotIntrusive || ""} onChange={set("usefulNotIntrusive")} placeholder="Optional. This stays private and is not included in any output." />)}</div></div>;
}

// ── Stage 2 — The people ───────────────────────────────────────────────────────
function LEG1({ leg, setLegData }) {
  const d = leg.data || {};
  const v = (k) => d[k] || "";
  const set = (k) => (e) => setLegData({ [k]: e.target.value });
  return <div><Head eyebrow="Legacy · Stage 2" title="The people" sub="Start with the people who make the operation work today and the family members whose interests may shape what comes next." /><div style={cardStyle()}><div style={cardLblStyle()}>The people</div>{legRow("Who is involved in the operation today, and what does each person do?", <textarea style={inputStyle({ minHeight:100 })} value={v("people")} onChange={set("people")} placeholder="Names, roles, rough ages. Include anyone whose absence would be felt." />)}{legRow("Who is off the farm but still part of the family picture?", <textarea style={inputStyle({ minHeight:80 })} value={v("offFarmPeople")} onChange={set("offFarmPeople")} placeholder="Off-farm children, siblings with an interest in the ground, anyone with an expectation." />, "These are the people most often left out and the most common source of trouble later.")}</div></div>;
}

// ── Stage 2 — The successor question ─────────────────────────────────────────
function LEG2({ leg, setLegData }) {
  const d = leg.data || {};
  const v = (k) => d[k] || "";
  const set = (k) => (e) => setLegData({ [k]: e.target.value });
  return <div><Head eyebrow="Legacy · Stage 3" title="The successor question" sub="There may be a clear successor, several possibilities, or no successor at all. Naming the reality is the useful first step." /><div style={cardStyle()}><div style={cardLblStyle()}>The successor question</div>{legRow("Is there an identified successor?", <select style={inputStyle()} value={v("successorStatus")} onChange={set("successorStatus")}><option value="">Select</option><option value="working">Yes, and they are already working in the business</option><option value="identified">Yes, identified but not yet involved day to day</option><option value="maybe">Maybe, more than one candidate or nobody has said it out loud</option><option value="none">No, there is no successor</option></select>)}{d.successorStatus === "none" && <><Flag type="info">No successor is a legitimate path, not a failure. It deserves the same rigour as a family transition.</Flag>{legRow("Which direction makes most sense to explore?", <select style={inputStyle()} value={v("noSuccessorPath")} onChange={set("noSuccessorPath")}><option value="">Select</option><option value="sale">Orderly sale of the operation</option><option value="lease">Lease the ground to a neighboring operation</option><option value="employee">Transition to a non-family employee</option><option value="winddown">Planned wind-down over a set number of years</option><option value="unsure">Genuinely unsure, that is the question</option></select>)}</>}{d.successorStatus === "maybe" && <Flag type="warn">More than one candidate, or nobody having said it out loud, is a common starting point. Naming it is the work of the next few stages.</Flag>}</div></div>;
}

// ── Stage 3 — What exists on paper ───���────────────────────────────────────
function LEG3({ leg, setLegData }) {
  const d = leg.data || {};
  const v = (k) => d[k] || "";
  const set = (k) => (e) => setLegData({ [k]: e.target.value });
  return <div><Head eyebrow="Legacy · Stage 4" title="What exists on paper" sub="A quick inventory of what is written down shows whether the next conversation starts with documents, assumptions, or a blank page." /><div style={cardStyle()}><div style={cardLblStyle()}>What exists on paper</div>{legRow("What is in writing today?", <textarea style={inputStyle({ minHeight:100 })} value={v("inWriting")} onChange={set("inWriting")} placeholder="Wills, trusts, operating agreements, buy-sell, leases, anything. If the answer is nothing, that is a common and useful answer." />)}{legRow("If you had to hand the whole thing over Monday morning, what would break first?", <textarea style={inputStyle({ minHeight:100 })} value={v("breakFirst")} onChange={set("breakFirst")} placeholder="Name the first decision, relationship, or process that would be exposed." />, "This question usually locates the real gap faster than anything else in the module.")}</div></div>;
}

// ── Legacy compatibility: the original combined page is retained below for saved records. ──
function LEG1_COMBINED({ leg, setLegData }) {
  const d = leg.data || {};
  const v = (k) => d[k] || "";
  const set = (k) => (e) => setLegData({ [k]: e.target.value });
  return (
    <div>
      <Head eyebrow="Legacy · Stage 1" title="Where you are today" sub="Before anything hard, just the situation. Who is involved, who is on the farm, who is not, and whether anything is written down." />
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>The people</div>
        {legRow("Who is involved in the operation today, and what does each person do?",
          <textarea style={inputStyle({ minHeight:78 })} value={v("people")} onChange={set("people")} placeholder="Names, roles, rough ages. Include anyone whose absence would be felt." />)}
        {legRow("Who is off the farm but still part of the family picture?",
          <textarea style={inputStyle({ minHeight:60 })} value={v("offFarmPeople")} onChange={set("offFarmPeople")} placeholder="Off-farm children, siblings with an interest in the ground, anyone with an expectation." />,
          "These are the people most often left out and the most common source of trouble later.")}
      </div>
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>The successor question</div>
        {legRow("Is there an identified successor?",
          <select style={inputStyle()} value={v("successorStatus")} onChange={set("successorStatus")}>
            <option value="">Select</option>
            <option value="working">Yes, and they are already working in the business</option>
            <option value="identified">Yes, identified but not yet involved day to day</option>
            <option value="maybe">Maybe, more than one candidate or nobody has said it out loud</option>
            <option value="none">No, there is no successor</option>
          </select>)}
        {d.successorStatus === "none" && (
          <>
            <Flag type="info">No successor is a legitimate path, not a failure. Families in this position are the worst served by most succession tools and often the most stuck. It has its own track and it deserves the same rigour.</Flag>
            {legRow("Which direction makes most sense to explore?",
              <select style={inputStyle()} value={v("noSuccessorPath")} onChange={set("noSuccessorPath")}>
                <option value="">Select</option>
                <option value="sale">Orderly sale of the operation</option>
                <option value="lease">Lease the ground to a neighboring operation</option>
                <option value="employee">Transition to a non-family employee</option>
                <option value="winddown">Planned wind-down over a set number of years</option>
                <option value="unsure">Genuinely unsure, that is the question</option>
              </select>)}
          </>
        )}
        {d.successorStatus === "maybe" && (
          <Flag type="warn">More than one candidate, or nobody having said it out loud, is the most common starting point. Naming it is the work of the next few stages rather than something to resolve here.</Flag>
        )}
      </div>
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>What exists on paper</div>
        {legRow("What is in writing today?",
          <textarea style={inputStyle({ minHeight:64 })} value={v("inWriting")} onChange={set("inWriting")} placeholder="Wills, trusts, operating agreements, buy-sell, leases, anything. If the answer is nothing, that is a common and useful answer." />)}
        {legRow("If you had to hand the whole thing over Monday morning, what would break first?",
          <textarea style={inputStyle({ minHeight:64 })} value={v("breakFirst")} onChange={set("breakFirst")} placeholder="" />,
          "This one question usually locates the real gap faster than anything else in the module.")}
      </div>
    </div>
  );
}

// ── Stage 2 — The three transfers ────────────────────────────────────────────
function LEG4({ leg, setLegData }) {
  const d = leg.data || {};
  const t = d.transfers || {};
  const setT = (tid, hid, val) => setLegData({ transfers:{ ...t, [tid]:{ ...(t[tid]||{}), [hid]:val } } });
  const gap = (tid) => {
    const now = Number((t[tid]||{}).now || 0), y10 = Number((t[tid]||{}).y10 || 0);
    return y10 - now;
  };
  return (
    <div>
      <Head eyebrow="Legacy · Stage 5" title="The three transfers" sub="Labor, management, and ownership move independently. Farmers experience transition as one event, which is what creates the standoff. Separating them is most of the work." />
      <Flag type="info">Zero means entirely senior generation. One hundred means entirely successor. Set where each one sits today, then where it should sit at each horizon.</Flag>
      {TRANSFERS.map(tr => (
        <div key={tr.id} style={cardStyle()}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline", gap:12, flexWrap:"wrap", marginBottom:4 }}>
            <div>
              <div style={{ fontSize:16, fontWeight:600, color:T.navy }}>{tr.label}</div>
              <div style={{ fontSize:12.5, color:T.fgS }}>{tr.desc}</div>
            </div>
            {gap(tr.id) !== 0 && <span style={pillStyle(gap(tr.id) > 0 ? "info" : "watch")}>{gap(tr.id) > 0 ? `+${gap(tr.id)} points over ten years` : "moving backward"}</span>}
          </div>
          {HORIZONS.map(h => {
            const val = Number((t[tr.id]||{})[h.id] || 0);
            return (
              <div key={h.id} style={{ display:"flex", alignItems:"center", gap:12, padding:"7px 0" }}>
                <span style={{ width:82, fontSize:12.5, color:T.fgM, flexShrink:0 }}>{h.label}</span>
                <input type="range" min="0" max="100" step="20" value={val} onChange={e=>setT(tr.id, h.id, e.target.value)} style={{ flex:1 }} aria-label={`${tr.label} — ${h.label}`} />
                <span style={{ width:74, textAlign:"right", fontSize:12.5, color:T.fgM, flexShrink:0 }}>{val}% successor</span>
              </div>
            );
          })}
        </div>
      ))}
      <div style={cardStyle({ borderTop:`4px solid ${T.navy}` })}>
        <div style={cardLblStyle()}>What this looks like on a timeline</div>
        <div style={{ display:"flex", gap:2, alignItems:"flex-end", height:120, padding:"0 4px", marginBottom:8 }}>
          {HORIZONS.map(h => (
            <div key={h.id} style={{ flex:1, display:"flex", flexDirection:"column", alignItems:"center", gap:4 }}>
              <div style={{ display:"flex", gap:3, alignItems:"flex-end", height:96 }}>
                {TRANSFERS.map((tr,k) => {
                  const val = Number((t[tr.id]||{})[h.id] || 0);
                  const col = [T.moss, T.blue, T.navy][k];
                  return <div key={tr.id} title={`${tr.label} ${val}%`} style={{ width:16, height:`${Math.max(2,val)}%`, background:col, borderRadius:"2px 2px 0 0" }} />;
                })}
              </div>
              <span style={{ fontSize:11, color:T.fgS }}>{h.label}</span>
            </div>
          ))}
        </div>
        <div style={{ display:"flex", gap:14, flexWrap:"wrap" }}>
          {TRANSFERS.map((tr,k) => (
            <span key={tr.id} style={{ display:"flex", alignItems:"center", gap:6, fontSize:12, color:T.fgM }}>
              <span style={{ width:10, height:10, borderRadius:2, background:[T.moss,T.blue,T.navy][k] }} />{tr.label}
            </span>
          ))}
        </div>
        {Number((t.labor||{}).now||0) - Number((t.management||{}).now||0) >= 30 && (
          <div style={{ marginTop:14 }}>
            <Flag type="warn">Labor has transferred considerably further than management. This is the single most common pattern in stalled transitions: the successor has been doing the work for years without ever making the calls. It is also the most fixable, and the successor readiness stage turns it into a specific list.</Flag>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Stage 3 — The next chapter ─────────���─────────────────────────────────────
function LEG5({ leg, setLegData }) {
  const d = leg.data || {};
  const v = (k) => d[k] || "";
  const set = (k) => (e) => setLegData({ [k]: e.target.value });
  return (
    <div>
      <Head eyebrow="Legacy · Stage 6" title="The next chapter" sub="Asked before anything financial, because this is where most plans actually stall. For many operators the farm is not what they do, it is who they are, and transition can read as erasure." />
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>For the senior generation</div>
        {legRow("What does your week look like in the first year after transition?",
          <textarea style={inputStyle({ minHeight:74 })} value={v("nextChapterWeek")} onChange={set("nextChapterWeek")} placeholder="Not what you will stop doing. What you will actually be doing." />)}
        {legRow("What are you still responsible for?",
          <textarea style={inputStyle({ minHeight:64 })} value={v("nextChapterRole")} onChange={set("nextChapterRole")} placeholder="Something real and specific. Marketing, the cattle, the landlord relationships, the books." />,
          "A defined ongoing role, written down, is the artifact that unlocks conversations that otherwise never happen. Even a modest one.")}
        {legRow("What would you miss most?",
          <textarea style={inputStyle({ minHeight:60 })} value={v("missMost")} onChange={set("missMost")} placeholder="" />)}
        {legRow("Have you told anyone what you just wrote here?",
          <select style={inputStyle()} value={v("toldNextChapter")} onChange={set("toldNextChapter")}>
            <option value="">Select</option>
            <option value="no">No, this is the first time it has been said</option>
            <option value="spouse">My spouse knows</option>
            <option value="successor">The successor and I have discussed it</option>
            <option value="family">The whole family has discussed it</option>
          </select>)}
      </div>
      {v("nextChapterRole") && (
        <div style={cardStyle({ borderTop:`4px solid ${T.moss}` })}>
          <div style={cardLblStyle()}>Your ongoing role, in writing</div>
          <div style={{ borderLeft:`2px solid ${T.moss}`, background:T.greenL, borderRadius:"0 5px 5px 0", padding:"13px 16px", fontSize:14, color:T.fg, lineHeight:1.6 }}>{v("nextChapterRole")}</div>
          <p style={{ fontSize:12.5, color:T.fgM, marginTop:10, marginBottom:0 }}>This is a deliverable, not a note. It travels into the plan and it is worth reading out loud to the successor.</p>
        </div>
      )}
    </div>
  );
}

// ── Stage 4 — Two households ─────────────────────────────────────────────────
function LEG6({ leg, setLegData, fa }) {
  const d = leg.data || {};
  const v = (k) => d[k] || "";
  const set = (k) => (e) => setLegData({ [k]: e.target.value });
  const n = (k) => parseFloat(d[k]) || 0;
  const { hasData, nfifo } = computeFARatios(fa.s3vals);
  const draws = n("seniorDraw") + n("succDraw");
  const covered = hasData && nfifo !== null ? nfifo - draws : null;
  const independent = n("seniorNonFarmIncome");
  return (
    <div>
      <Head eyebrow="Legacy · Stage 7" title="Can the operation support two households?" sub="The financial question that governs everything else, and the honest answer is often no. Better to know that now than to discover it after the paperwork is signed." />
      <FinancialHealthStrip fa={fa} />
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>What each household needs</div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
          {legRow("Senior generation annual draw", <input type="number" style={inputStyle()} value={v("seniorDraw")} onChange={set("seniorDraw")} placeholder="$" />)}
          {legRow("Successor household annual draw", <input type="number" style={inputStyle()} value={v("succDraw")} onChange={set("succDraw")} placeholder="$" />)}
          {legRow("Senior non-farm income", <input type="number" style={inputStyle()} value={v("seniorNonFarmIncome")} onChange={set("seniorNonFarmIncome")} placeholder="$" />, "Off-farm work, social security, pension, investment income.")}
          {legRow("Senior non-farm assets", <input type="number" style={inputStyle()} value={v("seniorNonFarmAssets")} onChange={set("seniorNonFarmAssets")} placeholder="$" />, "Anything not tied up in the operation.")}
        </div>
      </div>
      {hasData && draws > 0 && (
        <div style={cardStyle({ borderTop:`4px solid ${covered >= 0 ? T.moss : T.red}` })}>
          <div style={cardLblStyle()}>Against what the operation actually earns</div>
          <div style={{ display:"flex", gap:24, flexWrap:"wrap", marginBottom:12 }}>
            {[["Net farm income from operations", fmt$(nfifo)],["Both households drawing", fmt$(draws)],["Left over", fmt$(covered)]].map(([lab,val],k)=>(
              <div key={k}>
                <div style={{ fontSize:11, color:T.fgS, marginBottom:3 }}>{lab}</div>
                <div style={{ fontSize:20, fontWeight:600, color:k===2 ? (covered>=0?T.dgreen:T.red) : T.navy }}>{val}</div>
              </div>
            ))}
          </div>
          {covered < 0
            ? <Flag type="danger">On these numbers the operation does not cover both households. That is not a reason to stop, it is the number the rest of the plan has to solve. The structures below exist precisely for this.</Flag>
            : <Flag type="ok">On these numbers the operation covers both households with {fmt$(covered)} left over. Worth stress-testing against a bad year before treating it as settled.</Flag>}
        </div>
      )}
      <div style={cardStyle({ borderTop:`4px solid ${T.amber}` })}>
        <div style={cardLblStyle()}>Who has actually seen this</div>
        <p style={{ fontSize:14.5, color:T.fgM, marginTop:0, lineHeight:1.65 }}>Knowing the number is half of it. The other half is whether the people affected by it can see how the business cash flows and pays its bills.</p>
        {legRow("Who has seen the actual cash flow of this operation?", <select style={inputStyle()} value={d.cashflowSeen||""} onChange={e=>setLegData({ cashflowSeen:e.target.value })}><option value="">Select</option><option value="meOnly">Only me</option><option value="meSpouse">Me and my spouse</option><option value="successor">The successor has seen it</option><option value="all">Everyone with a stake has seen it</option></select>)}
        {(d.cashflowSeen === "meOnly" || d.cashflowSeen === "meSpouse") && <Flag type="warn">The successor has not seen how the business actually cash flows. Asking someone to commit their working life to an operation whose finances they have never been shown is a common reason a successor quietly disengages.</Flag>}
        {legRow("Could the successor explain how this business pays its bills?", <select style={inputStyle()} value={d.cashflowUnderstood||""} onChange={e=>setLegData({ cashflowUnderstood:e.target.value })}><option value="">Select</option><option value="no">No</option><option value="roughly">Roughly</option><option value="yes">Yes, in detail</option></select>, "Seeing the numbers and understanding them are different things.")}
        {legRow("What is not transparent today that should be?", <textarea style={inputStyle({ minHeight:64 })} value={d.notTransparent||""} onChange={e=>setLegData({ notTransparent:e.target.value })} placeholder="Debt, draws, land payments, what the operation actually clears." />)}
      </div>
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>The two failure modes, named</div>
        <FindingBlock kind="t" tag="FAILURE MODE ONE" heading="The senior generation has no income independent of the operation" source={independent > 0 ? `You have recorded ${fmt$(independent)} of non-farm income` : "You have not recorded any non-farm income"}>
          <p style={{ fontSize:13.5, color:T.fgM, margin:0, lineHeight:1.6 }}>The business gets bled to fund a retirement it was never sized for, and the successor inherits something hollowed out. The more the retirement depends on the farm, the more urgent the structures below become.</p>
        </FindingBlock>
        <FindingBlock kind="t" tag="FAILURE MODE TWO" heading="The senior generation retains everything to be safe" source="The mirror image, and just as common">
          <p style={{ fontSize:13.5, color:T.fgM, margin:0, lineHeight:1.6 }}>The successor never builds equity, works fifteen years for wages on an asset they do not own, and eventually leaves. Retaining control feels like the cautious choice and is often the one that loses the operation.</p>
        </FindingBlock>
      </div>
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Structures worth considering</div>
        <div style={{ fontSize:12.5, color:T.fgM, marginBottom:14 }}>Options, not prescriptions. Which of these fits is a conversation for your accountant and attorney, not something this tool should decide.</div>
        {[["Land retained, cash-rented to the operating entity","The rent becomes the pension while the land stays in the family and stays farmed. This needs a defensible rent figure, which is exactly what county cash rent data provides."],
          ["Machinery sold to the entity on terms","Converts equipment value into a predictable income stream without a lump-sum tax event."],
          ["Off-farm income, deferred compensation, and life insurance","Fills the gap between what the operation can pay and what retirement actually costs."]].map(([h,b],k)=>(
          <FindingBlock key={k} kind="o" tag={`OPTION ${k+1}`} heading={h}>
            <p style={{ fontSize:13.5, color:T.fgM, margin:0, lineHeight:1.6 }}>{b}</p>
          </FindingBlock>
        ))}
        {legRow("Which of these is worth exploring, and what is your reaction to the rest?",
          <textarea style={inputStyle({ minHeight:70 })} value={v("structureNotes")} onChange={set("structureNotes")} placeholder="" />)}
        <label style={{ display:"flex", alignItems:"center", gap:9, marginTop:6, cursor:"pointer", fontSize:13.5, color:T.fgM }}>
          <input type="checkbox" checked={!!d.householdModeled} onChange={e=>setLegData({ householdModeled: e.target.checked })} />
          We have actually run these numbers, not just estimated them
        </label>
      </div>
    </div>
  );
}

// ── Stage 5 — Successor readiness ────────────────────────────────────────────
function LEG7({ leg, setLegData }) {
  const d = leg.data || {};
  const ex = d.exposure || {};
  const toggle = (id) => setLegData({ exposure:{ ...ex, [id]: !ex[id] } });
  const gaps = SUCCESSOR_EXPOSURE.filter(s => !ex[s.id]);
  const done = SUCCESSOR_EXPOSURE.length - gaps.length;
  return (
    <div>
      <Head eyebrow="Legacy · Stage 8" title="Successor readiness" sub="An exposure checklist, not a competence judgment. The question is only whether they have done a thing yet, and every unchecked box is a specific decision to hand over this year." />
      <Flag type="info">This is a curriculum, not a report card. The senior generation is being asked to hand over specific decisions, which is a much easier ask than handing over "management".</Flag>
      <div style={cardStyle()}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12, gap:12, flexWrap:"wrap" }}>
          <div style={cardLblStyle({ marginBottom:0 })}>Has the successor independently</div>
          <span style={{ fontSize:11.5, color:T.fgS }}>{done} of {SUCCESSOR_EXPOSURE.length} done</span>
        </div>
        {SUCCESSOR_EXPOSURE.map(s => {
          const on = !!ex[s.id];
          return (
            <label key={s.id} style={{ display:"flex", alignItems:"center", gap:11, padding:"10px 0", borderBottom:`1px solid ${T.div}`, cursor:"pointer" }}>
              <input type="checkbox" checked={on} onChange={()=>toggle(s.id)} />
              <span style={{ fontSize:14, color:on?T.fgS:T.fg, textDecoration:on?"line-through":"none" }}>{s.label}</span>
              {!on && <span style={{ ...pillStyle("watch"), marginLeft:"auto" }}>hand over</span>}
            </label>
          );
        })}
      </div>
      {gaps.length > 0 && (
        <div style={cardStyle({ borderTop:`4px solid ${T.blue}` })}>
          <div style={cardLblStyle()}>The management handover list</div>
          <div style={{ fontSize:12.5, color:T.fgM, marginBottom:12 }}>{gaps.length === 1 ? "One item" : `${gaps.length} items`} to work through. Pick the top two for this year rather than trying to move all of them.</div>
          <ol style={{ margin:0, paddingLeft:20, fontSize:14, color:T.fgM, lineHeight:1.8 }}>
            {gaps.map(g => <li key={g.id}>{g.label.replace(/^/, "This year: ")}</li>)}
          </ol>
        </div>
      )}
      {gaps.length === 0 && done > 0 && (
        <Flag type="ok">The successor has independent exposure across all seven. Management transfer is real rather than nominal, which puts the ownership conversation genuinely within reach.</Flag>
      )}
      <div style={cardStyle()}>
        {legRow("What is the last significant decision the successor made that you disagreed with, and what happened?",
          <textarea style={inputStyle({ minHeight:74 })} value={d.disagreement || ""} onChange={e=>setLegData({ disagreement:e.target.value })} placeholder="" />,
          "How this went tells you more about readiness than any checklist.")}
        {legRow("Which decision would you find hardest to hand over?",
          <textarea style={inputStyle({ minHeight:64 })} value={d.hardestToHand || ""} onChange={e=>setLegData({ hardestToHand:e.target.value })} placeholder="" />)}
      </div>
      <div style={cardStyle({ borderTop:`4px solid ${T.red}` })}>
        <div style={cardLblStyle()}>A private resentment check</div>
        <p style={{ fontSize:13.5, color:T.fgM, lineHeight:1.6, marginTop:0 }}>Sometimes the readiness problem is not readiness. It is an old grievance, an unkept promise, or a feeling that the transfer is unfair. This answer is private and excluded from every output.</p>
        {legRow("Is there something unresolved that could hold up a transfer even if the successor were ready?", <textarea style={inputStyle({ minHeight:90 })} value={d.privateResentment || ""} onChange={e=>setLegData({ privateResentment:e.target.value })} placeholder="Optional. Name it plainly, or skip it." />)}
        {!!d.privateResentment?.trim() && <Flag type="warn">No amount of successor-readiness work will move a transfer that is actually held up by this. Keep it private, and bring it to the right conversation when you are ready.</Flag>}
      </div>
    </div>
  );
}

// ── Stage 6 — Who knows what ───────────────────────��──��──────────────────────
function LEG8({ leg, setLegData }) {
  const d = leg.data || {};
  const k = d.knows || {};
  const setK = (id, val) => setLegData({ knows:{ ...k, [id]: val } });
  const unvoiced = KNOWS_WHAT.filter(p => (k[p.id] === 0 || k[p.id] === 1));
  return (
    <div>
      <Head eyebrow="Legacy · Stage 9" title="Who actually knows what" sub="The most common regret in farm succession is an assumption nobody voiced. One person assumed they would inherit the home place, the other assumed it would be bought, and neither asked for twenty years." />
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Where each person actually stands</div>
        {KNOWS_WHAT.map(p => (
          <div key={p.id} style={{ padding:"11px 0", borderBottom:`1px solid ${T.div}` }}>
            <div style={{ fontSize:14, color:T.fg, marginBottom:7 }}>{p.label}</div>
            <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
              {KNOWS_LEVEL.map((lab,idx) => {
                const on = k[p.id] === idx;
                return (
                  <button key={idx} onClick={()=>setK(p.id, idx)}
                    style={{ background:on?T.navy:"#fff", color:on?"#fff":T.fgM, border:`1px solid ${on?T.navy:T.border}`, borderRadius:4, padding:"5px 11px", fontSize:12, cursor:"pointer", font:"inherit", fontWeight:on?600:400 }}>
                    {lab}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Two groups that get left out</div>
        <FindingBlock kind="w" tag="SPOUSES" heading="Both generations, and they hold enormous influence" source="Frequently no seat at the table until something goes wrong">
          <p style={{ fontSize:13.5, color:T.fgM, margin:0, lineHeight:1.6 }}>A plan the spouses have not agreed to is not a plan. This is the most common place a settled arrangement comes apart.</p>
        </FindingBlock>
        <FindingBlock kind="w" tag="OFF-FARM SIBLINGS" heading="Expectations stay unexamined until they are a problem" source="The most common source of family blowups in transition">
          <p style={{ fontSize:13.5, color:T.fgM, margin:0, lineHeight:1.6 }}>They are usually not asked because the conversation is uncomfortable and they are not involved day to day. That is precisely why their assumptions go unchecked the longest.</p>
        </FindingBlock>
      </div>
      <div style={cardStyle()}>
        {legRow("What have you deliberately not talked about?",
          <textarea style={inputStyle({ minHeight:74 })} value={d.notDiscussed || ""} onChange={e=>setLegData({ notDiscussed:e.target.value })} placeholder="" />,
          "What has been avoided is usually more diagnostic than what has been decided.")}
        {legRow("Is there an assumption you are making that you have never confirmed?",
          <textarea style={inputStyle({ minHeight:64 })} value={d.assumption || ""} onChange={e=>setLegData({ assumption:e.target.value })} placeholder="" />)}
      </div>
      <div style={cardStyle({ borderTop:`4px solid ${T.blue}` })}>
        <div style={cardLblStyle()}>For the blind compare</div>
        <div style={{ fontSize:12.5, color:T.fgM, marginBottom:14, lineHeight:1.55 }}>The successor is answering these same two questions separately. Neither of you sees the other's answer until you have both finished and both agreed.</div>
        {[MIRROR.find(x=>x.id==="discussed"), MIRROR.find(x=>x.id==="viable")].map(m => (
          <div key={m.id} style={{ marginBottom:16 }}>
            <label style={labelStyle}>{m.senior}</label>
            <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
              {m.options.map((o,i) => {
                const key = m.id === "discussed" ? "mirrorDiscussed" : "mirrorViable";
                const on = Number(d[key]) === i;
                return <button key={i} onClick={()=>setLegData({ [key]: i })} style={{ textAlign:"left", background:on?T.navy:"#fff", color:on?"#fff":T.fgM, border:`1px solid ${on?T.navy:T.border}`, borderRadius:5, padding:"9px 13px", fontSize:13.5, cursor:"pointer", font:"inherit" }}>{o}</button>;
              })}
            </div>
          </div>
        ))}
        <label style={{ display:"flex", alignItems:"center", gap:9, fontSize:14, color:T.fg, cursor:"pointer" }}>
          <input type="checkbox" checked={!!d.consentCompare} onChange={e=>setLegData({ consentCompare:e.target.checked })} />
          I am willing to compare my answers with the successor's
        </label>
      </div>
      {unvoiced.length > 0 && (
        <Flag type="warn">{unvoiced.length === 1 ? "One group" : `${unvoiced.length} groups`} still sit at unvoiced or assumed: {unvoiced.map(p=>p.label.toLowerCase()).join(", ")}. Until those move, the ownership conversation rests on guesses.</Flag>
      )}
    </div>
  );
}

// ── Stage 7 — Fair is not equal ──────────────────────────────────────────────
function LEG9({ leg, setLegData }) {
  const d = leg.data || {};
  const chosen = d.fairApproaches || {};
  const toggle = (id) => setLegData({ fairApproaches:{ ...chosen, [id]: !chosen[id] } });
  const para = d.fairParagraph || "";
  return (
    <div>
      <Head eyebrow="Legacy · Stage 10" title="Fair is not equal" sub="One heir farms and three do not. Land is both the family's wealth and the business's means of production, so dividing it equally destroys the thing everyone says they want to preserve." />
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Approaches families use</div>
        <div style={{ fontSize:12.5, color:T.fgM, marginBottom:14 }}>Presented, not recommended. Mark any worth exploring. Which one fits is a question for your attorney and accountant.</div>
        {FAIR_APPROACHES.map(a => {
          const on = !!chosen[a.id];
          return (
            <div key={a.id} onClick={()=>toggle(a.id)} style={{ border:`1px solid ${on?T.moss:T.border}`, background:on?T.greenL:"#fff", borderRadius:8, padding:"12px 15px", marginBottom:9, cursor:"pointer" }}>
              <div style={{ display:"flex", alignItems:"center", gap:9, marginBottom:4 }}>
                <input type="checkbox" checked={on} onChange={()=>toggle(a.id)} onClick={e=>e.stopPropagation()} />
                <span style={{ fontSize:14.5, fontWeight:600, color:on?T.dgreen:T.fg }}>{a.label}</span>
              </div>
              <p style={{ fontSize:13, color:T.fgM, margin:"0 0 0 27px", lineHeight:1.6 }}>{a.body}</p>
            </div>
          );
        })}
      </div>
      <div style={cardStyle({ borderTop:`4px solid ${T.navy}` })}>
        <div style={cardLblStyle()}>The actual deliverable</div>
        <p style={{ fontSize:14, color:T.fgM, marginTop:0, lineHeight:1.6 }}>Not an instrument. A paragraph. In your own words, why unequal is fair. This is the thing that either holds the family together or does not, and a plan the off-farm children first hear about at the reading of the will is a lawsuit.</p>
        <textarea style={inputStyle({ minHeight:130, fontSize:14.5, lineHeight:1.7 })} value={para} onChange={e=>setLegData({ fairParagraph:e.target.value })} placeholder="Write it as if you were saying it to all of your children at the same table. Because eventually you will be." />
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:12, marginTop:8, flexWrap:"wrap" }}>
          <span style={{ fontSize:11.5, color:T.fgS }}>{para.trim() ? `${para.trim().split(/\s+/).length} words` : "Nothing written yet"}</span>
          <label style={{ display:"flex", alignItems:"center", gap:8, fontSize:13, color:T.fgM, cursor:"pointer" }}>
            <input type="checkbox" checked={!!d.fairSaid} onChange={e=>setLegData({ fairSaid:e.target.checked })} />
            I have actually said this to them
          </label>
        </div>
      </div>
      {para.trim().length > 40 && !d.fairSaid && (
        <Flag type="warn">Written but not said. The paragraph does its work in the room, not in the file. This is the step families most often stop one short of.</Flag>
      )}
    </div>
  );
}

// ── Stage 8 — Triggers & contingencies ───────────────────────────────────────
function LEG10({ leg, setLegData }) {
  const d = leg.data || {};
  const c = d.contingency || {};
  const set = (id) => (e) => setLegData({ contingency:{ ...c, [id]: e.target.value } });
  return (
    <div>
      <Head eyebrow="Legacy · Stage 11" title="Triggers and contingencies" sub="Plans without dates do not happen, and plans that only work if everyone stays healthy until seventy-five are not plans." />
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Target dates</div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
          {legRow("When should management transfer be complete?", <input style={inputStyle()} value={d.dateManagement||""} onChange={e=>setLegData({ dateManagement:e.target.value })} placeholder="A year, or a triggering event" />)}
          {legRow("When should ownership transfer begin?", <input style={inputStyle()} value={d.dateOwnership||""} onChange={e=>setLegData({ dateOwnership:e.target.value })} placeholder="A year, or a triggering event" />)}
        </div>
      </div>
      {CONTINGENCIES.map(sc => (
        <div key={sc.id} style={cardStyle(sc.weight ? { borderLeft:`3px solid ${T.amber}` } : {})}>
          <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:4, flexWrap:"wrap" }}>
            <span style={{ fontSize:16, fontWeight:600, color:T.navy }}>{sc.label}</span>
            {sc.weight && <span style={pillStyle("watch")}>weight this heavily</span>}
          </div>
          <p style={{ fontSize:12.5, color:T.fgM, margin:"0 0 11px", lineHeight:1.6 }}>{sc.note}</p>
          <textarea style={inputStyle({ minHeight:64 })} value={c[sc.id]||""} onChange={set(sc.id)} placeholder="What happens to the operation, and who does what?" />
        </div>
      ))}
      <Flag type="info">One factual point worth knowing, and a reason to get sequencing advice before moving anything: inherited land receives a stepped-up basis, and gifting appreciated farmland during life can be considerably worse than letting it pass at death, because the heir loses the step-up and inherits the capital gains exposure. Families who start transferring land early to be safe sometimes cost themselves a great deal. This is a reason to ask your accountant about order of operations, not advice about what to do.</Flag>
    </div>
  );
}

// ── Stage 9 — Rented ground & relationships ──────────────────────────────────
function LEG11({ leg, setLegData }) {
  const d = leg.data || {};
  const ll = d.landlords || [];
  const setLL = (i, field, val) => { const next = ll.map((x,k)=>k===i?{...x,[field]:val}:x); setLegData({ landlords:next }); };
  const add = () => setLegData({ landlords:[...ll, { name:"", acres:"", written:"", relationship:"", met:"" }] });
  const remove = (i) => setLegData({ landlords: ll.filter((_,k)=>k!==i) });
  const notMet = ll.filter(x => x.name && x.met === "no");
  return (
    <div>
      <Head eyebrow="Legacy · Stage 12" title="Rented ground and relationships" sub="If a meaningful share of the operation is rented, its viability rests on leases and relationships that do not transfer automatically. They are personal, often built over decades, and a successor who has never met the landlords can lose the acres." />
      <div style={cardStyle()}>
        {legRow("Roughly what share of the operation is rented ground?",
          <select style={inputStyle()} value={d.rentedShare||""} onChange={e=>setLegData({ rentedShare:e.target.value })}>
            <option value="">Select</option>
            <option value="none">None, all owned</option>
            <option value="under25">Under a quarter</option>
            <option value="25to50">A quarter to half</option>
            <option value="50to75">Half to three quarters</option>
            <option value="over75">More than three quarters</option>
          </select>)}
        {(d.rentedShare === "over75" || d.rentedShare === "50to75") && (
          <Flag type="warn">At this share, the leases are the business. A transition plan that covers the owned ground and not the rented relationships covers the smaller half of the operation.</Flag>
        )}
      </div>
      {d.rentedShare && d.rentedShare !== "none" && (
        <div style={cardStyle()}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12, gap:12, flexWrap:"wrap" }}>
            <div style={cardLblStyle({ marginBottom:0 })}>Your landlords</div>
            <button onClick={add} style={{ ...btnStyle("outline"), fontSize:12, padding:"6px 13px" }}>+ Add a landlord</button>
          </div>
          {ll.length === 0 && <p style={{ fontSize:13.5, color:T.fgS, fontStyle:"italic", margin:0 }}>None added yet. Even a partial list is useful, and the ones you hesitate over are usually the important ones.</p>}
          {ll.map((x,i) => (
            <div key={i} style={{ border:`1px solid ${T.border}`, borderRadius:8, padding:"13px 15px", marginBottom:10 }}>
              <div style={{ display:"grid", gridTemplateColumns:"2fr 1fr", gap:12, marginBottom:10 }}>
                <input style={inputStyle()} value={x.name} onChange={e=>setLL(i,"name",e.target.value)} placeholder="Landlord name" />
                <input style={inputStyle()} value={x.acres} onChange={e=>setLL(i,"acres",e.target.value)} placeholder="Acres" />
              </div>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:12 }}>
                <select style={inputStyle()} value={x.written} onChange={e=>setLL(i,"written",e.target.value)}>
                  <option value="">Lease in writing?</option>
                  <option value="written">Written lease</option>
                  <option value="handshake">Handshake</option>
                </select>
                <select style={inputStyle()} value={x.relationship} onChange={e=>setLL(i,"relationship",e.target.value)}>
                  <option value="">Whose relationship?</option>
                  <option value="senior">Senior generation's</option>
                  <option value="both">Both generations</option>
                  <option value="successor">Successor's</option>
                </select>
                <select style={inputStyle()} value={x.met} onChange={e=>setLL(i,"met",e.target.value)}>
                  <option value="">Successor met them?</option>
                  <option value="yes">Yes, knows them</option>
                  <option value="briefly">Met once or twice</option>
                  <option value="no">Never met</option>
                </select>
              </div>
              <button onClick={()=>remove(i)} style={{ ...btnStyle("ghost"), marginTop:9, fontSize:11.5 }}>Remove</button>
            </div>
          ))}
        </div>
      )}
      {notMet.length > 0 && (
        <div style={cardStyle({ borderTop:`4px solid ${T.moss}` })}>
          <div style={cardLblStyle()}>Landlord introduction list</div>
          <div style={{ fontSize:12.5, color:T.fgM, marginBottom:12 }}>Concrete transition work that costs nothing and is almost universally skipped. Take the successor along to each of these before the next lease renewal.</div>
          <ol style={{ margin:0, paddingLeft:20, fontSize:14, color:T.fgM, lineHeight:1.8 }}>
            {notMet.map((x,i) => <li key={i}>{x.name}{x.acres ? ` · ${x.acres} acres` : ""}{x.written === "handshake" ? " · handshake lease, worth putting in writing at the same time" : ""}</li>)}
          </ol>
        </div>
      )}
    </div>
  );
}


// ── Stage 12 — Parcels and land valuation ────────────────────────────────────
function LEG12({ leg, setLegData, profile }) {
  const d = leg.data || {};
  const parcels = d.parcels || [];
  const tierKey = legacyTier(leg);
  const ready = tierKey === "structural" || tierKey === "execution";
  const [open, setOpen] = useState(null);

  const setP = (i, field, val) => setLegData({ parcels: parcels.map((x,k)=>k===i?{...x,[field]:val}:x) });
  const add = () => { setLegData({ parcels:[...parcels, { label:"", state:(profile?.location||"").slice(-2).toUpperCase(), county:"", landClass:"dryland", deededAcres:"", tillableAcres:"", nccpi:"", irrigated:"", waterRight:"", useValue:"", boundary:"acreage" }] }); setOpen(parcels.length); };
  const remove = (i) => setLegData({ parcels: parcels.filter((_,k)=>k!==i) });

  const results = parcels.map(valueParcel);
  const totalMid = results.reduce((s,r,i) => s + (parseFloat(parcels[i].overrideValue) || r.mid || 0), 0);
  const needAppraisal = results.filter(r => r.requiresAppraisal).length;
  const noBoundary = parcels.filter(p => !p.nccpi).length;

  const confPill = (c) => c==="High" ? "strong" : c==="Medium" ? "watch" : c==="Refer" ? "info" : "vuln";

  return (
    <div>
      <Head eyebrow="Legacy · Stage 13" title="Parcels and land valuation" sub="A value for every parcel the family owns. That number flows into estate size, buy-sell funding, insurance sizing, and the equalization maths between heirs, so if it is wrong everything downstream is wrong." />

      {!ready && (
        <Flag type="warn">The readiness stages put this family at {READINESS_TIERS[tierKey].label.toLowerCase()}. You can value parcels here, but the numbers will sit in front of decisions that have not been made yet. {READINESS_TIERS[tierKey].rec}</Flag>
      )}

      <Flag type="danger">These are planning estimates, not qualified appraisals. Estate and gift tax filings require a qualified appraisal. No use-value or assessed figure appears anywhere in this module as an asset value, because those are tax figures and routinely sit thirty to eighty percent below market.</Flag>

      <div style={cardStyle({ borderTop:`4px solid ${T.amber}` })}>
        <div style={cardLblStyle()}>Before you trust these numbers</div>
        <p style={{ fontSize:13.5, color:T.fgM, margin:"0 0 10px", lineHeight:1.6 }}>The benchmark values behind this engine are <b>placeholders</b>, not USDA figures. Live SSURGO soil queries and the NASS land value and cash rent series belong in a scheduled ingestion job writing to our own table, which needs a backend this app does not have yet.</p>
        <p style={{ fontSize:13.5, color:T.fgM, margin:0, lineHeight:1.6 }}>Every benchmark, cash rent, and cap rate below is editable per parcel. Provenance records whether each figure came from the placeholder table or from you, so a placeholder can never be mistaken for a survey figure.</p>
      </div>

      <div style={cardStyle()}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:12, flexWrap:"wrap", marginBottom:12 }}>
          <div style={cardLblStyle({ marginBottom:0 })}>Parcels</div>
          <button onClick={add} style={{ ...btnStyle("outline"), fontSize:12, padding:"6px 13px" }}>+ Add a parcel</button>
        </div>
        {parcels.length === 0 && <p style={{ fontSize:13.5, color:T.fgS, fontStyle:"italic", margin:0 }}>No parcels yet. Add the ground the family owns, one parcel per deed where you can.</p>}

        {parcels.map((p,i) => {
          const r = results[i];
          const isOpen = open === i;
          const override = parseFloat(p.overrideValue) || null;
          return (
            <div key={i} style={{ border:`1px solid ${r.requiresAppraisal?T.amber:T.border}`, borderRadius:9, marginBottom:11, overflow:"hidden" }}>
              <div onClick={()=>setOpen(isOpen?null:i)} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:12, padding:"12px 15px", cursor:"pointer", background:isOpen?T.bgAlt:"#fff", flexWrap:"wrap" }}>
                <div>
                  <div style={{ fontSize:14.5, fontWeight:600, color:T.navy }}>{p.label || `Parcel ${i+1}`}</div>
                  <div style={{ fontSize:12, color:T.fgS }}>{r.cls.label}{p.deededAcres?` · ${p.deededAcres} acres`:""}{p.state?` · ${p.state}`:""}</div>
                </div>
                <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                  <span style={pillStyle(confPill(r.confidence))}>{r.confidence}</span>
                  <span style={{ fontSize:16, fontWeight:600, color:override?T.blue:T.navy }}>
                    {override ? fmt$(override) : r.mid ? fmt$(r.mid) : "—"}
                  </span>
                </div>
              </div>

              {isOpen && (
                <div style={{ padding:"14px 15px", borderTop:`1px solid ${T.border}` }}>
                  <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:12, marginBottom:12 }}>
                    <div><label style={labelStyle}>Label</label><input style={inputStyle()} value={p.label} onChange={e=>setP(i,"label",e.target.value)} placeholder="Home place, north 80" /></div>
                    <div><label style={labelStyle}>State</label>
                      <select style={inputStyle()} value={p.state} onChange={e=>setP(i,"state",e.target.value)}>
                        <option value="">Select</option>
                        {BENCH_STATES.map(s=><option key={s} value={s}>{s}</option>)}
                      </select></div>
                    <div><label style={labelStyle}>County</label><input style={inputStyle()} value={p.county} onChange={e=>setP(i,"county",e.target.value)} /></div>
                  </div>

                  <div style={{ marginBottom:12 }}>
                    <label style={labelStyle}>Land class</label>
                    <select style={inputStyle()} value={p.landClass} onChange={e=>setP(i,"landClass",e.target.value)}>
                      {LAND_CLASSES.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}
                    </select>
                    <div style={{ fontSize:11.5, color:T.fgS, marginTop:5, fontStyle:"italic" }}>{r.cls.note}</div>
                  </div>

                  <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:12, marginBottom:12 }}>
                    <div><label style={labelStyle}>Deeded acres</label><input type="number" style={inputStyle()} value={p.deededAcres} onChange={e=>setP(i,"deededAcres",e.target.value)} /></div>
                    <div><label style={labelStyle}>Tillable acres</label><input type="number" style={inputStyle()} value={p.tillableAcres} onChange={e=>setP(i,"tillableAcres",e.target.value)} /></div>
                    <div><label style={labelStyle}>Productivity index</label><input type="number" step="0.01" min="0" max="1" style={inputStyle()} value={p.nccpi} onChange={e=>setP(i,"nccpi",e.target.value)} placeholder="state mean" />
                      <div style={{ fontSize:11, color:T.fgS, marginTop:4 }}>NCCPI 0 to 1. Blank uses the state mean.</div></div>
                  </div>

                  <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:12, marginBottom:12 }}>
                    <div><label style={labelStyle}>Irrigated</label>
                      <select style={inputStyle()} value={p.irrigated} onChange={e=>setP(i,"irrigated",e.target.value)}>
                        <option value="">Unknown</option><option value="yes">Yes</option><option value="no">No</option></select></div>
                    <div><label style={labelStyle}>Water right</label>
                      <select style={inputStyle()} value={p.waterRight} onChange={e=>setP(i,"waterRight",e.target.value)}>
                        <option value="">Unknown</option><option value="conveyed">Conveys with the land</option>
                        <option value="separate">Separately held</option><option value="na">Not applicable</option></select></div>
                    <div><label style={labelStyle}>Use-value enrolled</label>
                      <select style={inputStyle()} value={p.useValue} onChange={e=>setP(i,"useValue",e.target.value)}>
                        <option value="">Unknown</option><option value="yes">Yes</option><option value="no">No</option></select></div>
                  </div>

                  {p.landClass === "crp" && (
                    <div style={{ marginBottom:12 }}><label style={labelStyle}>CRP contract payment per acre</label>
                      <input type="number" style={inputStyle()} value={p.crpPayment||""} onChange={e=>setP(i,"crpPayment",e.target.value)} placeholder="$ per acre per year" /></div>
                  )}

                  <details style={{ marginBottom:12 }}>
                    <summary style={{ fontSize:12.5, color:T.blue, cursor:"pointer", marginBottom:8 }}>Override the benchmark figures for this parcel</summary>
                    <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:12, marginTop:8 }}>
                      <div><label style={labelStyle}>Value per acre</label><input type="number" style={inputStyle()} value={p.benchOverride||""} onChange={e=>setP(i,"benchOverride",e.target.value)} placeholder={r.provenance.benchmark ? String(Math.round(r.provenance.benchmark)) : ""} /></div>
                      <div><label style={labelStyle}>Cash rent per acre</label><input type="number" style={inputStyle()} value={p.rentOverride||""} onChange={e=>setP(i,"rentOverride",e.target.value)} placeholder={r.provenance.cashRent ? String(Math.round(r.provenance.cashRent)) : ""} /></div>
                      <div><label style={labelStyle}>Cap rate %</label><input type="number" step="0.1" style={inputStyle()} value={p.capOverride||""} onChange={e=>setP(i,"capOverride",e.target.value)} placeholder={r.provenance.capRate ? (r.provenance.capRate*100).toFixed(2) : ""} /></div>
                    </div>
                  </details>

                  {/* the two methods and their divergence */}
                  {r.requiresAppraisal && r.why && !r.methodA ? (
                    <Flag type="warn">{r.why}</Flag>
                  ) : (
                    <div style={{ background:T.bgAlt, borderRadius:8, padding:"13px 15px", marginBottom:12 }}>
                      <div style={{ fontSize:10.5, letterSpacing:"0.13em", textTransform:"uppercase", color:T.fgS, marginBottom:10 }}>Two methods, compared</div>
                      <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:12 }}>
                        {[["Market comparison", r.methodA, "Benchmark per acre, indexed by soil productivity"],
                          ["Income capitalization", r.methodB, "County cash rent divided by the cap rate"],
                          ["Divergence", r.divergence!=null ? Math.round(r.divergence*100)+"%" : null, "How far apart the two methods land"]].map(([lab,val,sub],k)=>(
                          <div key={k}>
                            <div style={{ fontSize:11, color:T.fgS, marginBottom:3 }}>{lab}</div>
                            <div style={{ fontSize:17, fontWeight:600, color:k===2?(r.divergence>0.35?T.red:r.divergence>0.15?T.amberT:T.dgreen):T.navy }}>
                              {k===2 ? (val||"—") : (val ? fmt$(val) : "not run")}
                            </div>
                            <div style={{ fontSize:10.5, color:T.fgS, marginTop:3, lineHeight:1.4 }}>{sub}</div>
                          </div>
                        ))}
                      </div>
                      {r.mid && (
                        <div style={{ marginTop:12, paddingTop:11, borderTop:`1px solid ${T.border}` }}>
                          <div style={{ fontSize:11, color:T.fgS, marginBottom:3 }}>Working range</div>
                          <div style={{ fontSize:15, color:T.fg }}>{fmt$(r.low)} to {fmt$(r.high)}, midpoint <b>{fmt$(r.mid)}</b></div>
                        </div>
                      )}
                      {r.why && <div style={{ marginTop:11 }}><Flag type="warn">{r.why}</Flag></div>}
                      {r.divergence === 0 && r.methodB && (
                        <div style={{ marginTop:9, fontSize:11.5, color:T.fgS, fontStyle:"italic" }}>
                          Zero divergence here is a limitation, not a result. At state-average productivity with a derived cap rate, the two methods reduce to the same expression. The check only does real work once soil differs from the state mean or a benchmark is overridden.
                        </div>
                      )}
                    </div>
                  )}

                  {p.waterRight === "separate" && (
                    <Flag type="warn">The water right on this parcel is held separately from the land. A family dividing ground among heirs can strand the water on the wrong parcel. This module flags it and does not value it. Take it to counsel.</Flag>
                  )}
                  {p.useValue === "yes" && (
                    <Flag type="info">This parcel is enrolled in current-use assessment. Transfer can trigger rollback or recoupment, which varies by state and routinely blindsides families. The tax bill's figure is not the estate's figure.</Flag>
                  )}

                  <div style={{ display:"grid", gridTemplateColumns:"1fr 2fr", gap:12, marginBottom:10 }}>
                    <div><label style={labelStyle}>Override the value</label><input type="number" style={inputStyle()} value={p.overrideValue||""} onChange={e=>setP(i,"overrideValue",e.target.value)} placeholder="$ total" /></div>
                    <div><label style={labelStyle}>Reason for the override</label><input style={inputStyle()} value={p.overrideReason||""} onChange={e=>setP(i,"overrideReason",e.target.value)} placeholder="Required. An appraisal, a recent offer, a known sale next door." /></div>
                  </div>

                  <details>
                    <summary style={{ fontSize:12.5, color:T.blue, cursor:"pointer" }}>Provenance, every input and where it came from</summary>
                    <div style={{ marginTop:9, background:"#fff", border:`1px solid ${T.border}`, borderRadius:6, padding:"11px 13px" }}>
                      {Object.entries(r.provenance).filter(([,v])=>v!==null&&v!==undefined).map(([k,v])=>(
                        <div key={k} style={{ display:"flex", gap:10, fontSize:11.5, padding:"3px 0", borderBottom:`1px dashed ${T.div}` }}>
                          <span style={{ width:170, color:T.fgS, flexShrink:0 }}>{k}</span>
                          <span style={{ color:T.fg }}>{typeof v === "number" ? (v<1 && v>0 ? v.toFixed(4) : Math.round(v).toLocaleString()) : String(v)}</span>
                        </div>
                      ))}
                    </div>
                  </details>

                  <button onClick={()=>remove(i)} style={{ ...btnStyle("ghost"), marginTop:11, fontSize:11.5 }}>Remove this parcel</button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {parcels.length > 0 && (
        <div style={cardStyle({ borderTop:`4px solid ${T.navy}` })}>
          <div style={cardLblStyle()}>Portfolio</div>
          <div style={{ display:"flex", gap:26, flexWrap:"wrap", marginBottom:14 }}>
            {[["Parcels", parcels.length],
              ["Total acres", parcels.reduce((s,p)=>s+(parseFloat(p.deededAcres)||0),0).toLocaleString()],
              ["Working value", fmt$(totalMid)],
              ["Need an appraisal", needAppraisal]].map(([lab,val],k)=>(
              <div key={k}>
                <div style={{ fontSize:11, color:T.fgS, marginBottom:3 }}>{lab}</div>
                <div style={{ fontSize:21, fontWeight:600, color:k===3&&needAppraisal>0?T.amberT:T.navy }}>{val}</div>
              </div>
            ))}
          </div>
          {needAppraisal > 0 && <Flag type="warn">{needAppraisal === 1 ? "One parcel needs" : `${needAppraisal} parcels need`} professional appraisal before the number is usable in a plan. That is the engine working, not failing.</Flag>}
          {noBoundary > 0 && <Flag type="info">{noBoundary === 1 ? "One parcel is" : `${noBoundary} parcels are`} using the state mean productivity index because no soil index was entered. Adding a real index is the single biggest improvement available to these estimates.</Flag>}
        </div>
      )}
    </div>
  );
}


// ══════��═══��══════════════════════════════════════════════════─══��─══─═════─═
// SUCCESSOR TRACK
// ════════════════════─════─══════─═════════─══════════════════════════════════
// Written to the successor, not about them. Their entry point is not "help plan a
// retirement" but "find out what you would be inheriting and put your version on
// the table". Nothing in this track is visible to the senior generation until the
// compare view unlocks, and the successor controls that consent themselves.

function SUCC1({ leg, setSucc }) {
  const s = leg.succ || {};
  const t = s.transfers || {};
  const setT = (id,val) => setSucc({ transfers:{ ...t, [id]:val } });
  return (
    <div>
      <Head eyebrow="Successor track · Stage 1" title="Your read on where things stand" sub="Answer as it actually is, not as it is supposed to be. Nobody sees this until you both finish and you both agree to compare." />
      <Flag type="info">The senior generation is answering these same three questions separately. The point is not who is right. It is that the two answers are almost never the same, and the difference is usually the thing nobody has said out loud.</Flag>
      {TRANSFERS.map(tr => {
        const m = MIRROR.find(x => x.id === tr.id);
        const val = Number(t[tr.id] ?? 0);
        return (
          <div key={tr.id} style={cardStyle()}>
            <div style={{ fontSize:16, fontWeight:600, color:T.navy }}>{tr.label}</div>
            <div style={{ fontSize:13, color:T.fgM, margin:"3px 0 14px" }}>{m ? m.succ : tr.desc}</div>
            <div style={{ display:"flex", alignItems:"center", gap:12 }}>
              <input type="range" min="0" max="100" step="5" value={val} onChange={e=>setT(tr.id, e.target.value)} style={{ flex:1 }} />
              <span style={{ width:52, textAlign:"right", fontSize:15, fontWeight:600, color:T.navy }}>{val}%</span>
            </div>
            <div style={{ display:"flex", justifyContent:"space-between", fontSize:11, color:T.fgS, marginTop:4 }}>
              <span>None of it is mine</span><span>All of it is mine</span>
            </div>
          </div>
        );
      })}
      <div style={cardStyle()}>
        {legRow("On the day you make a decision the senior generation disagrees with, what happens?",
          <textarea style={inputStyle({ minHeight:70 })} value={s.decisionReality||""} onChange={e=>setSucc({ decisionReality:e.target.value })} placeholder="" />,
          "This tells you more about where management actually sits than any percentage.")}
      </div>
    </div>
  );
}

function SUCC2({ leg, setSucc }) {
  const s = leg.succ || {};
  const set = (k) => (e) => setSucc({ [k]: e.target.value });
  return (
    <div>
      <Head eyebrow="Successor track · Stage 2" title="What you would build" sub="Every other question in succession planning is about preserving what exists. This one is about what does not exist yet, and it is the only question in this module where your answer is the whole point." />
      <div style={cardStyle()}>
        {legRow("If this were fully yours tomorrow, what is the first thing you would change?",
          <textarea style={inputStyle({ minHeight:78 })} value={s.firstChange||""} onChange={set("firstChange")} placeholder="" />)}
        {legRow("What would you build here that does not exist today?",
          <textarea style={inputStyle({ minHeight:78 })} value={s.wouldBuild||""} onChange={set("wouldBuild")} placeholder="An enterprise, a market, a way of operating. It does not have to be modest." />,
          "Worth taking to Revenue Diversification, which will rank whether the operation can actually support it.")}
        {legRow("What are you not willing to give up to farm?",
          <textarea style={inputStyle({ minHeight:64 })} value={s.notWilling||""} onChange={set("notWilling")} placeholder="Income, time, where you live, a spouse's career, something else." />,
          "Rarely asked, and the answer often explains a successor who quietly disengages years later.")}
        {legRow("Ten years in, what does a good outcome look like?",
          <textarea style={inputStyle({ minHeight:70 })} value={s.goodOutcome||""} onChange={set("goodOutcome")} placeholder="" />)}
      </div>
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Is this a business worth committing to</div>
        <div style={{ fontSize:12.5, color:T.fgM, marginBottom:14 }}>An honest answer here is more useful than a loyal one.</div>
        {(() => { const m = MIRROR.find(x=>x.id==="viable"); return (
          <>
            <label style={labelStyle}>{m.succ}</label>
            <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
              {m.options.map((o,i) => {
                const on = Number(s.viable) === i;
                return <button key={i} onClick={()=>setSucc({ viable:i })} style={{ textAlign:"left", background:on?T.navy:"#fff", color:on?"#fff":T.fgM, border:`1px solid ${on?T.navy:T.border}`, borderRadius:5, padding:"9px 13px", fontSize:13.5, cursor:"pointer", font:"inherit" }}>{o}</button>;
              })}
            </div>
          </>
        ); })()}
      </div>
    </div>
  );
}

function SUCC3({ leg, setSucc }) {
  const s = leg.succ || {};
  const ex = s.exposure || {};
  const toggle = (id) => setSucc({ exposure:{ ...ex, [id]: !ex[id] } });
  const done = SUCCESSOR_EXPOSURE.filter(x=>ex[x.id]).length;
  return (
    <div>
      <Head eyebrow="Successor track · Stage 3" title="What you have actually done" sub="On your own, start to finish, with the outcome landing on you. Sitting in on a decision does not count, and the distinction is the entire value of this list." />
      <Flag type="info">The senior generation is ticking this same list about you. Where the two readings differ is worth more than either reading alone.</Flag>
      <div style={cardStyle()}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12, gap:12, flexWrap:"wrap" }}>
          <div style={cardLblStyle({ marginBottom:0 })}>Have you independently</div>
          <span style={{ fontSize:11.5, color:T.fgS }}>{done} of {SUCCESSOR_EXPOSURE.length}</span>
        </div>
        {SUCCESSOR_EXPOSURE.map(x => {
          const on = !!ex[x.id];
          return (
            <label key={x.id} style={{ display:"flex", alignItems:"center", gap:11, padding:"10px 0", borderBottom:`1px solid ${T.div}`, cursor:"pointer" }}>
              <input type="checkbox" checked={on} onChange={()=>toggle(x.id)} />
              <span style={{ fontSize:14, color:T.fg }}>{x.label.replace(/^Negotiated/,"Negotiated").replace(/^Sat/,"Sat").replace(/^Made/,"Made").replace(/^Hired/,"Hired").replace(/^Chosen/,"Chosen").replace(/^Handled/,"Handled").replace(/^Built/,"Built")}</span>
            </label>
          );
        })}
      </div>
      <div style={cardStyle()}>
        {legRow("Which of these do you most want handed over next?",
          <textarea style={inputStyle({ minHeight:64 })} value={s.wantNext||""} onChange={e=>setSucc({ wantNext:e.target.value })} placeholder="" />,
          "Naming one specific decision is a far easier ask than asking for management.")}
      </div>
    </div>
  );
}

function SUCC4({ leg, setSucc }) {
  const s = leg.succ || {};
  const set = (k) => (e) => setSucc({ [k]: e.target.value });
  const yrs = parseFloat(s.sweatYears) || 0;
  const gap = parseFloat(s.sweatGap) || 0;
  const total = yrs * gap;
  return (
    <div>
      <Head eyebrow="Successor track · Stage 4" title="Sweat equity" sub="Years of below-market wages are the most common unspoken debt in farm succession. Left as a feeling it breeds resentment. Written as a number it becomes something a family can actually settle." />
      <div style={cardStyle()}>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
          {legRow("Years worked in the operation", <input type="number" style={inputStyle()} value={s.sweatYears||""} onChange={set("sweatYears")} />)}
          {legRow("Estimated annual gap to market wage", <input type="number" style={inputStyle()} value={s.sweatGap||""} onChange={set("sweatGap")} placeholder="$" />, "What a comparable job off the farm would have paid, minus what you took.")}
        </div>
        {total > 0 && (
          <div style={{ background:T.bgAlt, borderRadius:8, padding:"14px 17px", marginTop:4 }}>
            <div style={{ fontSize:11, color:T.fgS, marginBottom:3 }}>Cumulative contribution, before any interest</div>
            <div style={{ fontSize:26, fontWeight:600, color:T.navy }}>{fmt$(total)}</div>
            <div style={{ fontSize:12, color:T.fgM, marginTop:6, lineHeight:1.6 }}>An estimate, not a claim. Its value is that it turns an unspoken sense of being owed into a figure the family can look at together, and it is one of the recognized approaches to the fair-versus-equal problem.</div>
          </div>
        )}
        {legRow("Other contributions that are not wages",
          <textarea style={inputStyle({ minHeight:64 })} value={s.otherContribution||""} onChange={set("otherContribution")} placeholder="Capital you put in, equipment you bought, a spouse's off-farm income carrying the household." />)}
        {legRow("Has any of this ever been acknowledged out loud?",
          <select style={inputStyle()} value={s.sweatAcknowledged||""} onChange={set("sweatAcknowledged")}>
            <option value="">Select</option>
            <option value="never">Never come up</option>
            <option value="joked">Joked about, never seriously</option>
            <option value="discussed">Discussed seriously</option>
            <option value="written">Written into something</option>
          </select>)}
      </div>
    </div>
  );
}

function SUCC5({ leg, setSucc }) {
  const s = leg.succ || {};
  const set = (k) => (e) => setSucc({ [k]: e.target.value });
  const disc = MIRROR.find(x=>x.id==="discussed");
  return (
    <div>
      <Head eyebrow="Successor track · Stage 5" title="What you think they want" sub="You are guessing here, and that is deliberate. How close the guess lands is one of the most useful things this module can show either of you." />
      <div style={cardStyle()}>
        {legRow("After transition, what do you think they want to stay responsible for?",
          <textarea style={inputStyle({ minHeight:74 })} value={s.seniorRole||""} onChange={set("seniorRole")} placeholder="" />,
          "They have answered this about themselves. Successors guess it wrong very often, and it is the cheapest misunderstanding on the list to fix.")}
        {legRow("What do you think worries them most about handing this over?",
          <textarea style={inputStyle({ minHeight:64 })} value={s.seniorWorry||""} onChange={set("seniorWorry")} placeholder="" />)}
        {legRow("When do you expect to be running this business?",
          <input style={inputStyle()} value={s.mgmtDate||""} onChange={set("mgmtDate")} placeholder="A year, or an event" />)}
        {legRow("When do you expect to start owning part of it?",
          <input style={inputStyle()} value={s.ownDate||""} onChange={set("ownDate")} placeholder="A year, or an event" />)}
      </div>
      <div style={cardStyle()}>
        <label style={labelStyle}>{disc.succ}</label>
        <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
          {disc.options.map((o,i) => {
            const on = Number(s.discussed) === i;
            return <button key={i} onClick={()=>setSucc({ discussed:i })} style={{ textAlign:"left", background:on?T.navy:"#fff", color:on?"#fff":T.fgM, border:`1px solid ${on?T.navy:T.border}`, borderRadius:5, padding:"9px 13px", fontSize:13.5, cursor:"pointer", font:"inherit" }}>{o}</button>;
          })}
        </div>
      </div>
    </div>
  );
}

function SUCC6({ leg, setSucc }) {
  const s = leg.succ || {};
  const set = (k) => (e) => setSucc({ [k]: e.target.value });
  const p = mirrorProgress(leg);
  return (
    <div>
      <Head eyebrow="Successor track · Stage 6" title="What you need to commit" sub="The senior generation is being asked what they need to let go. This is the other half of that question, and it rarely gets asked." />
      <div style={cardStyle()}>
        {legRow("What would you need to see to commit the next twenty years to this?",
          <textarea style={inputStyle({ minHeight:78 })} value={s.needToCommit||""} onChange={set("needToCommit")} placeholder="Be specific. A timeline, a title, an ownership stake, a decision that becomes yours." />)}
        {legRow("What is the one thing that would make you walk away?",
          <textarea style={inputStyle({ minHeight:64 })} value={s.walkAway||""} onChange={set("walkAway")} placeholder="" />)}
        {legRow("Is there anything you have never said about this?",
          <textarea style={inputStyle({ minHeight:64 })} value={s.neverSaid||""} onChange={set("neverSaid")} placeholder="Stays private unless you choose to share the comparison." />)}
      </div>
      <div style={cardStyle({ borderTop:`4px solid ${T.blue}` })}>
        <div style={cardLblStyle()}>Ready to compare</div>
        <div style={{ display:"flex", gap:26, flexWrap:"wrap", marginBottom:13 }}>
          <div><div style={{ fontSize:11, color:T.fgS }}>Senior generation answered</div><div style={{ fontSize:20, fontWeight:600, color:T.navy }}>{p.sen} of {p.total}</div></div>
          <div><div style={{ fontSize:11, color:T.fgS }}>You answered</div><div style={{ fontSize:20, fontWeight:600, color:T.navy }}>{p.suc} of {p.total}</div></div>
        </div>
        <p style={{ fontSize:13.5, color:T.fgM, marginTop:0, lineHeight:1.6 }}>The comparison stays locked until you have both answered at least six and you have both agreed to it. Either of you can decline and nothing is shown.</p>
        <label style={{ display:"flex", alignItems:"center", gap:9, fontSize:14, color:T.fg, cursor:"pointer", marginTop:6 }}>
          <input type="checkbox" checked={!!s.consentCompare} onChange={e=>setSucc({ consentCompare:e.target.checked })} />
          I am willing to compare my answers with theirs
        </label>
      </div>
    </div>
  );
}

// ── The comparison ───────────────────────────────────────────────────────────
function LegCompare({ leg, setLegData, setSucc }) {
  const p = mirrorProgress(leg);
  const unlocked = compareUnlocked(leg);
  const rows = compareRows(leg);
  const wide = rows.filter(r => r.gap.band === "wide").length;
  const notable = rows.filter(r => r.gap.band === "notable").length;

  const showVal = (m, v) => {
    if (!hasVal(m,v)) return <span style={{ color:T.fgS, fontStyle:"italic" }}>not answered</span>;
    if (m.kind === "pct") return `${v}% successor`;
    if (m.kind === "select") return m.options[Number(v)];
    if (m.kind === "checklist") return `${SUCCESSOR_EXPOSURE.filter(x=>v[x.id]).length} of 7`;
    return String(v);
  };

  if (!unlocked) {
    return (
      <div>
        <Head eyebrow="Legacy · Blind compare" title="Locked until you have both finished" sub="Neither side sees the other's answers early. A comparison one party can read first stops being a conversation and becomes a negotiating position." />
        <div style={cardStyle()}>
          <div style={cardLblStyle()}>Progress</div>
          {[["Senior generation", p.sen, (leg.data||{}).consentCompare],["Successor", p.suc, (leg.succ||{}).consentCompare]].map(([lab,n,consent],k)=>(
            <div key={k} style={{ display:"flex", alignItems:"center", gap:12, padding:"10px 0", borderBottom:`1px dashed ${T.border}` }}>
              <span style={{ width:160, fontSize:14, fontWeight:600, color:T.fg, flexShrink:0 }}>{lab}</span>
              <div style={{ flex:1, height:7, background:"#dde1e8", borderRadius:4, overflow:"hidden" }}>
                <div style={{ width:`${(n/p.total)*100}%`, height:"100%", background:n>=6?T.moss:T.amber, borderRadius:4 }} />
              </div>
              <span style={{ width:66, textAlign:"right", fontSize:13, color:T.fgM, flexShrink:0 }}>{n} of {p.total}</span>
              <span style={pillStyle(consent?"strong":"blank")}>{consent?"agreed":"not yet"}</span>
            </div>
          ))}
          <p style={{ fontSize:13, color:T.fgM, marginTop:14, marginBottom:0, lineHeight:1.6 }}>Both sides need at least six answers and both need to agree. Nothing about the other side's answers is shown on this screen.</p>
        </div>
        <div style={cardStyle()}>
          <div style={cardLblStyle()}>Consent</div>
          <label style={{ display:"flex", alignItems:"center", gap:9, fontSize:14, color:T.fg, cursor:"pointer", marginBottom:9 }}>
            <input type="checkbox" checked={!!(leg.data||{}).consentCompare} onChange={e=>setLegData({ consentCompare:e.target.checked })} />
            Senior generation agrees to compare
          </label>
          <label style={{ display:"flex", alignItems:"center", gap:9, fontSize:14, color:T.fg, cursor:"pointer" }}>
            <input type="checkbox" checked={!!(leg.succ||{}).consentCompare} onChange={e=>setSucc({ consentCompare:e.target.checked })} />
            Successor agrees to compare
          </label>
        </div>
      </div>
    );
  }

  return (
    <div>
      <Head eyebrow="Legacy · Blind compare" title="Where you agree, and where you do not" sub="Ordered by how far apart the two answers are, so this doubles as the agenda for the conversation. Nothing here says either of you is wrong." />

      <div style={cardStyle({ borderTop:`4px solid ${wide>0?T.amber:T.moss}` })}>
        <div style={{ display:"flex", gap:26, flexWrap:"wrap" }}>
          {[["Wide gaps", wide, wide>0?T.red:T.fgS],["Worth a conversation", notable, notable>0?T.amberT:T.fgS],["Aligned", rows.filter(r=>r.gap.band==="aligned").length, T.dgreen]].map(([lab,n,col],k)=>(
            <div key={k}><div style={{ fontSize:11, color:T.fgS, marginBottom:3 }}>{lab}</div><div style={{ fontSize:24, fontWeight:600, color:col }}>{n}</div></div>
          ))}
        </div>
        {wide === 0 && notable === 0 && <div style={{ marginTop:13 }}><Flag type="ok">The two of you read this operation the same way. That is genuinely uncommon and it means the ownership conversation can move faster than most.</Flag></div>}
      </div>

      {rows.map(({ m, a, b, gap }) => (
        <div key={m.id} style={cardStyle(gap.band==="wide" ? { borderLeft:`3px solid ${T.red}` } : gap.band==="notable" ? { borderLeft:`3px solid ${T.amber}` } : {})}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline", gap:12, flexWrap:"wrap", marginBottom:11 }}>
            <div style={{ fontSize:16, fontWeight:600, color:T.navy }}>{m.topic}</div>
            {gap.band ? <span style={pillStyle(GAP_BANDS[gap.band].pill)}>{GAP_BANDS[gap.band].label} · {gap.detail}</span>
                      : <span style={pillStyle("blank")}>{gap.detail}</span>}
          </div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12, marginBottom:11 }}>
            {[["Senior generation", m.senior, a],["Successor", m.succ, b]].map(([who,q,val],k)=>(
              <div key={k} style={{ background:T.bgAlt, borderRadius:8, padding:"12px 14px" }}>
                <div style={{ fontSize:10, letterSpacing:"0.12em", fontWeight:600, color:T.fgS, marginBottom:5 }}>{who.toUpperCase()}</div>
                <div style={{ fontSize:11.5, color:T.fgS, marginBottom:7, fontStyle:"italic", lineHeight:1.4 }}>{q}</div>
                <div style={{ fontSize:14.5, color:T.fg, fontWeight:m.kind==="text"?400:600, lineHeight:1.5 }}>{showVal(m,val)}</div>
              </div>
            ))}
          </div>
          {m.kind === "checklist" && gap.items && gap.items.length > 0 && (
            <div style={{ borderLeft:`2px solid ${T.amber}`, background:T.amberL, borderRadius:"0 5px 5px 0", padding:"10px 13px", marginBottom:9 }}>
              <div style={{ fontSize:10, letterSpacing:"0.12em", fontWeight:600, color:T.amberT, marginBottom:5 }}>READ DIFFERENTLY</div>
              <ul style={{ margin:0, paddingLeft:18, fontSize:13, color:T.amberT, lineHeight:1.6 }}>
                {gap.items.map(x => <li key={x.id}>{x.label}</li>)}
              </ul>
            </div>
          )}
          {gap.band !== "aligned" && m.gapNote && (
            <p style={{ fontSize:13, color:T.fgM, margin:0, lineHeight:1.6, fontStyle:"italic" }}>{m.gapNote}</p>
          )}
        </div>
      ))}

      <div style={cardStyle()}>
        <div style={cardLblStyle()}>How to use this</div>
        <ol style={{ margin:0, paddingLeft:20, fontSize:14, color:T.fgM, lineHeight:1.9 }}>
          <li>Start at the top. The widest gap is the most useful thing on this page.</li>
          <li>Neither answer is the correct one. Both are honest reports of the same operation from different seats.</li>
          <li>Ask what led to the difference rather than which figure is right.</li>
          <li>If a third party would help, this page is the agenda to hand them.</li>
        </ol>
      </div>
      <Flag type="info">Nothing here is scored and nothing is stored as a judgment about either of you. If it would be more useful to answer again after talking, do that. The point is the conversation, not the record.</Flag>
    </div>
  );
}

// ── Stage 13 — Where this leaves you ─────────────────────────────────────────
function LEG13({ leg, profile }) {
  const d = leg.data || {};
  const tierKey = legacyTier(leg);
  const tier = READINESS_TIERS[tierKey];
  const t = d.transfers || {};
  const gaps = SUCCESSOR_EXPOSURE.filter(s => !(d.exposure||{})[s.id]);
  const notMet = (d.landlords||[]).filter(x => x.name && x.met === "no");
  const unvoiced = KNOWS_WHAT.filter(p => ((d.knows||{})[p.id] === 0 || (d.knows||{})[p.id] === 1));
  const ready = tierKey === "structural" || tierKey === "execution";

  const H = ({children}) => <div style={{ fontSize:11, letterSpacing:"0.13em", textTransform:"uppercase", color:T.fgS, margin:"24px 0 11px", paddingBottom:6, borderBottom:`1px solid ${T.border}` }}>{children}</div>;

  return (
    <div>
      <Head eyebrow="Legacy · Stage 14" title="Where this leaves you" sub="Not a plan. A readiness profile, and a sequenced list of what to actually do next." />

      <div style={cardStyle({ borderTop:`4px solid ${tierKey==="execution"?T.moss:tierKey==="conversation"?T.red:T.amber}` })}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:12, flexWrap:"wrap", marginBottom:10 }}>
          <div style={{ fontSize:22, fontWeight:600, color:T.navy }}>{tier.label}</div>
          <span style={pillStyle(tier.pill)}>{tierKey}</span>
        </div>
        <p style={{ fontSize:14, color:T.fgM, margin:"0 0 12px", lineHeight:1.6 }}>{tier.signal}</p>
        <div style={{ borderLeft:`2px solid ${T.blue}`, background:T.blueL, borderRadius:"0 5px 5px 0", padding:"12px 15px" }}>
          <div style={{ fontSize:10, letterSpacing:"0.12em", fontWeight:600, color:T.blue, marginBottom:5 }}>WHAT TO DO NEXT</div>
          <p style={{ fontSize:13.5, color:T.navy, margin:0, lineHeight:1.6 }}>{tier.rec}</p>
        </div>
        <p style={{ fontSize:12, color:T.fgS, marginTop:12, marginBottom:0, fontStyle:"italic" }}>This describes where the process is, not the people in it.</p>
      </div>

      <div style={cardStyle()}>
        <H>The three transfers, today</H>
        {TRANSFERS.map((tr,k) => {
          const now = Number((t[tr.id]||{}).now || 0), y10 = Number((t[tr.id]||{}).y10 || 0);
          return (
            <div key={tr.id} style={{ display:"flex", alignItems:"center", gap:12, padding:"8px 0", borderBottom:`1px dashed ${T.border}` }}>
              <span style={{ width:110, fontSize:13.5, fontWeight:600, color:T.fg, flexShrink:0 }}>{tr.label}</span>
              <div style={{ flex:1, height:8, background:"#dde1e8", borderRadius:4, overflow:"hidden", position:"relative" }}>
                <div style={{ width:`${now}%`, height:"100%", background:[T.moss,T.blue,T.navy][k], borderRadius:4 }} />
              </div>
              <span style={{ width:150, textAlign:"right", fontSize:12.5, color:T.fgM, flexShrink:0 }}>{now}% now, {y10}% at ten years</span>
            </div>
          );
        })}

        {gaps.length > 0 && (<>
          <H>Management to hand over</H>
          <ol style={{ margin:0, paddingLeft:20, fontSize:14, color:T.fgM, lineHeight:1.8 }}>
            {gaps.slice(0,3).map(g => <li key={g.id}>{g.label}</li>)}
          </ol>
          {gaps.length > 3 && <p style={{ fontSize:12.5, color:T.fgS, marginTop:8, marginBottom:0 }}>Plus {gaps.length-3} more. Two per year is a realistic pace.</p>}
        </>)}

        {unvoiced.length > 0 && (<>
          <H>Conversations not yet had</H>
          <ul style={{ margin:0, paddingLeft:20, fontSize:14, color:T.fgM, lineHeight:1.8 }}>
            {unvoiced.map(p => <li key={p.id}>{p.label}</li>)}
          </ul>
        </>)}

        {d.nextChapterRole && (<>
          <H>The senior generation's ongoing role</H>
          <div style={{ borderLeft:`2px solid ${T.moss}`, background:T.greenL, borderRadius:"0 5px 5px 0", padding:"12px 15px", fontSize:13.5, color:T.fg, lineHeight:1.6 }}>{d.nextChapterRole}</div>
        </>)}

        {(d.fairParagraph||"").trim() && (<>
          <H>Why unequal is fair, in their words</H>
          <div style={{ borderLeft:`2px solid ${T.navy}`, background:T.bgAlt, borderRadius:"0 5px 5px 0", padding:"12px 15px", fontSize:13.5, color:T.fg, lineHeight:1.7 }}>{d.fairParagraph}</div>
          {!d.fairSaid && <p style={{ fontSize:12.5, color:T.amberT, marginTop:8, marginBottom:0 }}>Written but not yet said out loud.</p>}
        </>)}

        {notMet.length > 0 && (<>
          <H>Landlords to introduce</H>
          <ul style={{ margin:0, paddingLeft:20, fontSize:14, color:T.fgM, lineHeight:1.8 }}>
            {notMet.map((x,i) => <li key={i}>{x.name}{x.acres?` · ${x.acres} acres`:""}</li>)}
          </ul>
        </>)}
      </div>

      <div style={cardStyle({ borderTop:`4px solid ${T.blue}` })}>
        <div style={cardLblStyle()}>People and business: where plans stall</div>
        <p style={{ fontSize:14, color:T.fgM, lineHeight:1.6, marginTop:0 }}>In a typical transition conversation, most of the work is about people. The business side is largely arithmetic; the people side is where plans stall.</p>
        <div style={{ display:"flex", height:18, borderRadius:5, overflow:"hidden", margin:"14px 0 7px" }}><div style={{ width:"80%", background:T.blue }} /><div style={{ width:"20%", background:T.moss }} /></div>
        <div style={{ display:"flex", justifyContent:"space-between", color:T.fgS, fontSize:11.5 }}><span>8 of 10 questions: people</span><span>2 of 10: business</span></div>
      </div>

      <div style={cardStyle({ borderTop:`4px solid ${ready?T.moss:T.silver}` })}>
        <div style={cardLblStyle()}>Asset inventory and valuation</div>
        {ready ? (
          <>
            <p style={{ fontSize:14, color:T.fgM, marginTop:0, lineHeight:1.6 }}>The operating question has been tested far enough that the ownership question can be answered intelligently. Legacy Acres picks up here, and it opens with context rather than a blank form: which ground is operationally central, which is exposed to the fair-versus-equal problem, and which is rented out versus farmed.</p>
            <a href="https://legacyacres.co/" target="_blank" rel="noopener noreferrer" style={{ ...btnStyle("primary"), display:"inline-block", textDecoration:"none" }}>Continue in Legacy Acres →</a>
          </>
        ) : (
          <>
            <Flag type="warn">Not yet. Filling out an asset inventory from here would produce a tidy document that changes nothing, and it is the most common way succession software gets opened once and abandoned.</Flag>
            <p style={{ fontSize:14, color:T.fgM, marginBottom:0, lineHeight:1.6 }}>Work the recommendation above first. Come back to this page afterwards and the handoff will open on its own.</p>
          </>
        )}
      </div>

      <div style={cardStyle()}>
        <div style={cardLblStyle()}>What this module does not do</div>
        <ul style={{ margin:0, paddingLeft:20, fontSize:13.5, color:T.fgM, lineHeight:1.9 }}>
          <li>No legal documents. No operating agreements, buy-sells, or wills.</li>
          <li>No tax advice. Sequencing questions go to your accountant before assets move.</li>
          <li>No scoring of your family. The tier above describes the process, never the people.</li>
        </ul>
      </div>
    </div>
  );
}


// ═════════════════════════════════════════════════════════════════════════════
// STRATEGIC VISION
// ═════════════════════════════════════════════════════════════════════════════
// Takes what the farmer already wrote in the Farm Profile and makes it harder,
// then converts what survives into rules an employee could actually follow and,
// more importantly, could cite back at the owner.
//
// The test that governs the whole module: a vision one person holds is a
// preference. A vision the organization holds is a constraint. If someone other
// than the owner cannot invoke it to stop something, it is not institutional yet.

const VIS_STAGES = [
  { n:1, label:"Before you start" },
  { n:2, label:"Core Competencies and Competitive Advantage" },
  { n:3, label:"Sort your capabilities" },
  { n:4, label:"Core values" },
  { n:5, label:"Clarify core values" },
  { n:6, label:"Trade-offs" },
  { n:7, label:"Turn values into rules" },
  { n:8, label:"Check decision coverage" },
  { n:9, label:"The strategic vision" },
  { n:10, label:"The document" },
  { n:11, label:"Rollout guide" },
];
// Single source of truth for how the 12 Strategic Vision stages group into the
// six steps shown in the top progress map, the sidebar rail, and the eyebrows.
const VIS_STEPS = [
  { label:"Capabilities", sub:"Advantages, competencies & personal strengths", from:1, to:3 },
  { label:"Values", sub:"The principles that guide decisions", from:4, to:6 },
  { label:"Rules", sub:"Operating rules and the decisions they govern", from:7, to:8 },
  { label:"Strategic vision", sub:"Your shared strategic direction", from:9, to:9 },
  { label:"Document", sub:"The approved plan you share", from:10, to:10 },
  { label:"Rollout", sub:"Communicate it and keep it current", from:11, to:11 },
];
const visStepIndex = (stage) => Math.max(0, VIS_STEPS.findIndex(s => stage >= s.from && stage <= s.to));
const visEyebrow = (stage) => `Strategic vision · ${VIS_STEPS[visStepIndex(stage)].label}`;

// The four tests. The first two sort strengths into kinds; none of the outcomes is a fail.
const VIS_TESTS = [
  { id:"neighbor", label:"Could a good neighbor match it?",
    q:"If a well-run operation nearby set out to do this as well as you do, could they?",
    fail:"yes", failVerdict:"competency",
    failNote:"Then this is a core competency rather than a competitive advantage. It is still a real strength and losing it would hurt. It just is not the thing that sets you apart." },
  { id:"absence", label:"Does it depend on one person?",
    q:"If you stepped back from the operation, would this still be true a year later?",
    fail:"no", failVerdict:"personal",
    failNote:"Then it is a personal strength rather than something the business owns yet. Very common on a family farm, and the single most useful thing this module can hand to a succession plan." },
  { id:"evidence", label:"The evidence test",
    q:"What happened in the last three years that proves this is a competitive advantage?",
    kind:"text",
    failNote:"If nothing specific comes to mind, this may be how you see the operation rather than something you can point to yet. Find a real example, or treat it as a core strength for now." },
  { id:"cost", label:"The cost test",
    q:"What have you turned down, or what has it cost you, because of this?",
    kind:"text",
    failNote:"A value that has never cost anything is not steering decisions yet. This is the question most operators have a real answer to and have never been asked." },
];

// Three kinds of strength, not a pass and two fails. Each leads somewhere different.
const VIS_VERDICTS = {
  advantage: { label:"Competitive advantage", pill:"strong",
    note:"Hard for a neighbor to copy and it does not walk out the door with any one person. This is what the strategy gets built on.",
    next:"Protect it, invest in it, and say it plainly in the statement." },
  competency: { label:"Core competency", pill:"info",
    note:"Something this operation genuinely does well. A good operator nearby could do it too, which makes it the price of being competitive rather than what sets you apart.",
    next:"Keep it strong. Losing it would hurt, and it is also the most likely place a real advantage gets built from." },
  personal: { label:"A personal strength", pill:"watch",
    note:"Real and valuable, and it currently lives in a person rather than in the business. That is extremely common on a family farm and it is not a weakness.",
    next:"Decide whether to build it into the business, or plan around the fact that it travels with one person. The Legacy module works that through." },
  evidence: { label:"Worth evidencing", pill:"blank",
    note:"Likely true, and nothing has been written down yet that would show it to a lender, a buyer or a successor.",
    next:"A single concrete example from the last three years is usually enough to move this." },
  untested: { label:"Not sorted yet", pill:"blank", note:"", next:"" },
};

const VIS_NO_ADVANTAGE = {
  head:"These are real core strengths of your operation",
  body:"They do not yet rise to the level of a competitive advantage, and that is the usual result, not a bad one. A true competitive advantage is rare by definition. What you have named is exactly the kind of thing worth building on. Keep developing it, and it can become one. The practical question is which strength is closest to becoming something a neighbor could not copy.",
};

// When a lender or advisor has already called something an advantage, the tool
// should not overrule them. Turn the disagreement into a sharper question.
const VIS_ADVISOR_NOTE = {
  head:"Someone who knows the operation called this an advantage",
  body:"They may well be right. Two questions cannot see everything a person who has worked with you for years can, and they may be weighing something this does not ask about.",
  ask:"The useful move is to go back to them with one question: what specifically makes this hard for another operation to match? Their answer is usually the real advantage, stated more precisely than either of you had it before.",
};

const VIS_BUILD_PROMPT = {
  q:"What would have to be true for a good neighbor to find this hard to match?",
  hint:"Scale, a relationship nobody else has, a piece of equipment, a certification, a way of doing it that took years. If you can name it, that is the advantage you are building toward.",
};

// Per stage: why it matters to the vision, and a worked example so the step can
// be completed without a facilitator in the room.
const VIS_SEQUENCE = {
  2:{ why:"Your vision has to be built on what the farm can actually do. Everything later in this module works off the capabilities you name here.", ex:"\u201CWe can hold grain on farm until March, so we rarely sell at harvest lows.\u201D" },
  3:{ why:"Sorting tells you where effort pays off: protect the advantages, keep the competencies sharp, and hand on or write down the personal strengths before they leave with someone.", ex:"Custom spraying for neighbors is usually a core competency. A 20-year contract with the local creamery is usually a competitive advantage." },
  4:{ why:"Values are the principles that decide things when the most profitable option is not the right one. They keep the vision from drifting.", ex:"\u201CWe do not take on ground we cannot farm well.\u201D" },
  5:{ why:"A newly written value is a starting point. Describing what it looks like in practice makes it clear enough for you and your team to act on.", ex:"\u201CStewardship\u201D in practice: we soil test every field every three years and adjust before yields slip." },
  6:{ why:"Values show their weight when two good options pull in different directions. Thinking through trade-offs helps you see how each value shapes your decisions.", ex:"Turning down a contract, a tenant, or a price because it did not fit how you want to operate." },
  7:{ why:"Rules translate your values into forward-looking guidance that you and your team can apply, and link each rule to the decisions it governs. A rule can still allow exceptions.", ex:"\u201CWe do not rent ground we cannot farm to our standard, unless the family agrees it is needed to keep a key landlord.\u201D" },
  8:{ why:"A quick check that every rule is connected to at least one real decision, so the plan shows up where choices are made.", ex:"The borrowing rule governs capital purchases in Financial Analysis and sequencing in Revenue Diversification." },
  9:{ why:"Bring your approved work together into a strategic vision in your own words. Starter templates and examples are there so you do not write from scratch.", ex:"\u201CWe are a third-generation corn, soybean, and cow-calf operation in Story County.\u201D" },
  10:{ why:"This is the plan you hand to family, employees, and your lender. Only sections you approved appear.", ex:"A one-page plan for the lender file, and a short form for the shop wall." },
  11:{ why:"A plan only works if people hear it well and it gets revisited. This step helps you plan how to introduce it and keep it current.", ex:"Talk with your successor one-on-one first, then walk the crew through the rules at the spring meeting." },
};
const VisSequence = ({ n }) => VIS_SEQUENCE[n] ? (
  <div style={{ display:"flex", flexDirection:"column", gap:6, margin:"0 0 18px", padding:"12px 16px", background:T.blueL, borderRadius:10 }}>
    <p style={{ fontSize:13.5, color:T.fg, margin:0, lineHeight:1.6 }}><strong style={{ color:T.navy, fontWeight:600 }}>Why this step matters: </strong>{VIS_SEQUENCE[n].why}</p>
    <p style={{ fontSize:13, color:T.fgM, margin:0, lineHeight:1.55 }}><strong style={{ color:T.navy, fontWeight:600 }}>For example: </strong>{VIS_SEQUENCE[n].ex}</p>
  </div>
) : null;

// Decision points elsewhere in MFP where a rule can actually bind. This is what
// separates an operational vision from wall decoration.
const VIS_BINDS = [
  { id:"diversification", label:"New enterprise or venture decisions", where:"Revenue Diversification, scenario comparison" },
  { id:"capital",         label:"Capital purchases and borrowing",     where:"Financial Analysis, Revenue Diversification sequencing" },
  { id:"land",            label:"Taking on ground, rented or owned",   where:"Revenue Diversification, Legacy" },
  { id:"risk",            label:"What risk to carry, transfer or avoid", where:"Risk Ready, strategy selection" },
  { id:"people",          label:"Hiring, roles and who decides what",  where:"Legacy, successor readiness" },
  { id:"market",          label:"Who we sell to and on what terms",    where:"Revenue Diversification" },
  { id:"succession",      label:"Ownership and transition decisions",  where:"Legacy, fair versus equal" },
];

const VIS_HOLDERS = [
  { id:"successor", label:"The successor" },
  { id:"spouse",    label:"Your spouse or partner" },
  { id:"family",    label:"Other family with a stake" },
  { id:"employees", label:"Employees" },
  { id:"advisors",  label:"Lender, accountant, agent" },
];

// Seeds the item list from what the farmer already wrote in the Farm Profile,
// so the module never re-asks a question they have already answered.
const isRealProfileField = (profile, f) => { const v = String((profile||{})[f]||"").trim(); return !!v && (!!profile?.profileImported || v !== String(GENERIC_FARM_STRATEGY[f]||"").trim()); };
const visSeedItems = (profile) => {
  const out = [];
  const push = (kind, field, label) => {
    const raw = (profile||{})[field];
    if (!isRealProfileField(profile, field)) return;
    String(raw).split(/\.\s+|\n/).map(s=>s.trim()).filter(s=>s.length>8).slice(0,4)
      .forEach((text,i) => out.push({ id:`${field}-${i}`, kind, sourceLabel:label, text:text.replace(/\.$/,""), tests:{}, verdict:"untested" }));
  };
  push("advantage","coreCompetency","Core competencies");
  push("advantage","advantage","Competitive advantage");
  push("value","values","Core values");
  push("goal","nearTerm","Near-term objectives");
  push("goal","longTerm","Long-term objectives");
  return out;
};

// Person-dependence is checked first: it is the most actionable finding and it
// carries into succession planning whether or not the strength is also rare.
const visVerdictOf = (item) => {
  const t = item.tests || {};
  if (t.absence === "no") return "personal";
  if (t.neighbor === "yes") return "competency";
  if (item.kind !== "goal" && t.neighbor && t.absence && !(t.evidence||"").trim()) return "evidence";
  if (t.neighbor && t.absence) return "advantage";
  return "untested";
};

const visStats = (vis) => {
  const items = vis.items || [];
  const tested = items.filter(i => visVerdictOf(i) !== "untested");
  return {
    total: items.length,
    tested: tested.length,
    real: items.filter(i => visVerdictOf(i) === "advantage").length,
    personDependent: items.filter(i => visVerdictOf(i) === "personal").length,
    tableStakes: items.filter(i => visVerdictOf(i) === "competency").length,
    needEvidence: items.filter(i => visVerdictOf(i) === "evidence").length,
    rules: (vis.rules||[]).length,
    boundRules: (vis.rules||[]).filter(r => (r.binds||[]).length > 0).length,
  };
};


// ── Vision intro — why this matters, and the vocabulary the module uses ──────
function VIS_INTRO({ profile, onStart }) {
  return <ModuleIntro showHeader={false} subtitle=""
    heading="Why strategic vision matters"
    lead="Every year a farm says yes or no to a few hundred things. Which ground to rent. Which machine to replace. Who to hire, and which neighbor's offer to turn down."
    body={["A strategic vision is the answer to one question, written down clearly enough that the next decision can be checked against it, by you, an employee, a successor, or a lender reading it cold."]}
    valueLabel="The one question a vision answers" valueQuote="What are we trying to be?"
    scoreLabel="Strategic Vision & Planning" scoreBlock={10} profile={profile}
    howToStart={[
      ["Start from your answers", "Your Maximum Farm Potential assessment answers load into the next page. Review, edit or remove them instead of starting from a blank page."],
      ["Work at your own pace", "Each step opens with why it matters and an example, so you can work through it on your own."],
      ["You approve everything", "Nothing goes into the final document until you approve it, and approved work updates your farm profile."],
    ]}
    process={[
      ["Capabilities", "Foundation", "Naming what the operation is good at, and sorting it into advantage, competency or personal strength, shows what a vision can truly build on."],
      ["Values", "Foundation", "Values are what you will not trade away. Choosing them first means the vision reflects the people leading it."],
      ["Rules", "Decisions", "Rules turn values into everyday calls, so the same decision gets made the same way whoever is making it."],
      ["Strategic vision", "Decisions", "With capabilities, values and rules in place, the direction is written from what the farm can actually do."],
      ["Document", "Share", "Nothing goes into the final document until you approve it, and approved work updates your farm profile."],
      ["Rollout", "Share", "A vision only works if the people making decisions know it, so this step plans how to share it and when to revisit it."],
    ]}
    ctaNote="Your assessment answers are already loaded into the next step." ctaLabel="Start with Capabilities" onStart={onStart} />;
}

function VIS1({ vis, setVis, profile, setProfile, goProfile }) {
  const items = (vis.items || []).filter(i => i.kind === "advantage");
  const carouselRef = useRef(null);
  const [activeAdvantage, setActiveAdvantage] = useState(0);
  const [draftAdvantage, setDraftAdvantage] = useState("");
  const seeded = !!vis.seeded;
  // The working profile starts from illustrative sample answers; only an uploaded MFP Profile may prefill capabilities.
  const profileHasVision = ["coreCompetency","advantage","values","nearTerm","longTerm"].some(f => isRealProfileField(profile, f));
  // Profile answers load automatically as a first draft; asking someone to press
  // a button to import their own answers earns nothing.
  useEffect(() => {
    if (seeded || !profileHasVision) return;
    setVis({ items:[...(vis.items||[]), ...visSeedItems(profile).filter(i => !(vis.items||[]).some(x => x.text === i.text))], seeded:true });
  }, [seeded, profileHasVision]);
  const scrollToAdvantage = (index) => {
    const clamped = Math.min(items.length - 1, Math.max(0, index));
    const track = carouselRef.current;
    if (track) track.scrollTo({ left:clamped * (track.clientWidth + 12), behavior:"smooth" });
    setActiveAdvantage(clamped);
  };
  const pendingScrollId = useRef(null);
  useEffect(() => {
    if (!pendingScrollId.current) return;
    const index = items.findIndex(i => i.id === pendingScrollId.current);
    if (index < 0) return;
    pendingScrollId.current = null;
    scrollToAdvantage(index);
  }, [items.length]);
  const setItem = (id, patch) => setVis({ items: (vis.items || []).map(i => i.id===id ? {...i,...patch} : i) });
  const add = () => { const id = "custom-"+Date.now(); pendingScrollId.current = id; setVis({ items:[...(vis.items || []), { id, kind:"advantage", sourceLabel:"Added here", text:"", tests:{}, verdict:"untested" }], seeded:true }); };
  const addDraft = () => { if (!draftAdvantage.trim()) return; const id = "custom-"+Date.now(); pendingScrollId.current = id; setVis({ items:[...(vis.items||[]), { id, kind:"advantage", sourceLabel:"Added here", text:draftAdvantage.trim(), tests:{}, verdict:"untested" }], seeded:true }); setDraftAdvantage(""); };
  const remove = (id) => setVis({ items: (vis.items || []).filter(i => i.id!==id) });
  const [savedToProfile, setSavedToProfile] = useState(false);
  const saveToProfile = () => {
    const join = (list) => list.map(i => i.text.trim()).filter(Boolean).join("\n");
    const competencies = items.filter(i => i.sourceLabel === "Core competencies");
    const advantages = items.filter(i => i.sourceLabel !== "Core competencies");
    setProfile(s => ({ ...s, coreCompetency: join(competencies), advantage: join(advantages) }));
    setSavedToProfile(true);
  };
  const importProfile = e => { const file=e.target.files?.[0]; e.target.value=""; if(!file) return; const reader=new FileReader(); reader.onload=()=>{ try { const imported=profileFromMFPExport(JSON.parse(reader.result)); if(imported) { setProfile(s=>({ ...s, ...imported })); setVis(s=>({ ...s, items:[...(s.items||[]), ...visSeedItems(imported).filter(i=>!s.items?.some(existing=>existing.text===i.text))], seeded:true })); } } catch { window.alert("That profile file could not be imported."); } }; reader.readAsText(file); };

  return (
    <div>
      <Head eyebrow={visEyebrow(2)} title="Core Competencies and Competitive Advantage" sub="Name your capabilities: the core competencies and competitive advantages behind why customers, employees, landlords, or partners choose this operation." /><SectionSteps><div style={cardStyle({ borderTop:`4px solid ${T.blue}`, marginBottom:18 })}><div style={cardLblStyle()}>Your MFP answers</div><p style={{ color:T.fgM, fontSize:13.5, lineHeight:1.5, marginTop:0 }}>{items.some(i => i.sourceLabel !== "Added here") ? "Your core competencies and competitive advantages from the Maximum Farm Potential assessment are loaded below. Review each one, then save the approved list back to your farm profile." : "Your Maximum Farm Potential answers will appear below once they are loaded. If you have an MFP export file, upload it here."} You can upload a newer MFP export at any time to refresh them.</p><label style={{ fontSize:12.5, color:T.fgM }}>Upload MFP export (.json) <input type="file" accept=".json,application/json" onChange={importProfile} style={{ marginLeft:6 }} /></label></div>
      <div data-section-lead="true" style={{ marginBottom:24, padding:"22px 0", borderBottom:`1px solid ${T.div}` }}><div style={cardLblStyle()}>The capability behind the farm</div><p style={{ fontSize:15, color:T.fgM, lineHeight:1.55, margin:0, maxWidth:560 }}>Let&apos;s start with your core competencies — the things your operation does well. Beyond those, what are the competitive advantages that set your operation apart?</p></div>
      <Flag type="info">Competitive advantages are things your operation does exceptionally well that would be difficult for another operation to copy. They can include your core competencies, plus unique attributes like preferred market access or premium supply contracts.</Flag>
      {!profileHasVision && (<>
        <Flag type="warn">We could not find core competencies or competitive advantages from your MFP assessment yet. Upload your MFP export above, or add them here directly.
          {goProfile && <div style={{ marginTop:9 }}><button onClick={goProfile} style={{ ...btnStyle("outline"), fontSize:12, padding:"6px 13px" }}>Open farm profile in Eagle Eye</button></div>}
        </Flag>
        <div style={cardStyle({ borderTop:`4px solid ${T.moss}` })}><div style={cardLblStyle()}>What makes this farm hard to copy?</div><p style={{ fontSize:14, color:T.fgM, lineHeight:1.6, marginTop:0 }}>Think about a capability, relationship, reputation, location, or way of operating that creates value for customers, employees, landlords, or partners.</p><div style={{ fontSize:12.5, color:T.fgS, marginBottom:6 }}>Type your answer, or press the speak button to record it.</div><LegacyVoiceField><textarea value={draftAdvantage} onChange={e=>setDraftAdvantage(e.target.value)} placeholder="In one or two sentences, what is this operation especially good at?" style={inputStyle({ minHeight:100, fontSize:14 })} /></LegacyVoiceField><button type="button" onClick={addDraft} disabled={!draftAdvantage.trim()} style={{ ...btnStyle("primary"), marginTop:12, opacity:draftAdvantage.trim()?1:0.5 }}>Save competitive advantage →</button></div>
      </>)}

      {items.length > 0 && (
        <div style={cardStyle()}>
          <div style={cardLblStyle()}>Review your capabilities</div>
          <div style={{ fontSize:12.5, color:T.fgM, marginBottom:14, lineHeight:1.55 }}>{items.some(i => i.sourceLabel !== "Added here") ? "These came from your MFP assessment. " : ""}Step through them one at a time: edit anything that came across wrong, split anything that is really two separate capabilities, and remove anything you no longer stand behind. Type your edits, or press the speak button to record them.</div>
          {items.length > 1 && (
            <div style={{ display:"flex", justifyContent:"center", marginBottom:10 }}>
              <span style={{ fontSize:12.5, fontWeight:700, color:T.navy }}>Capability {activeAdvantage+1} of {items.length}{activeAdvantage < items.length-1 ? " · more to the right" : ""}</span>
            </div>
          )}
          <div style={{ position:"relative", display:"flex", alignItems:"center", gap:8 }}>
          {items.length > 1 && <button type="button" onClick={()=>scrollToAdvantage(activeAdvantage-1)} disabled={activeAdvantage===0} aria-label="Previous capability" style={{ flexShrink:0, width:36, height:36, borderRadius:"50%", border:`1px solid ${T.border}`, background:T.bg, color:T.navy, fontSize:16, fontWeight:700, cursor:activeAdvantage===0?"default":"pointer", opacity:activeAdvantage===0?0.3:1 }}>←</button>}
          <div ref={carouselRef} onScroll={(event) => { const track = event.currentTarget; const cardWidth = track.clientWidth + 12; setActiveAdvantage(Math.min(items.length - 1, Math.max(0, Math.round(track.scrollLeft / cardWidth)))); }} style={{ flex:1, minWidth:0, display:"flex", gap:12, overflowX:"auto", overscrollBehaviorX:"contain", scrollSnapType:"x mandatory", padding:"2px 2px 12px", WebkitOverflowScrolling:"touch" }}>
            {items.map((it, index) => (
              <div key={it.id} style={{ flex:"0 0 100%", scrollSnapAlign:"start", border:`1px solid ${T.border}`, borderTop:`4px solid ${T.moss}`, borderRadius:10, padding:"14px 15px", background:T.bg, display:"flex", flexDirection:"column", minHeight:190 }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:10, marginBottom:12 }}>
                  <span style={{ fontSize:10.5, fontWeight:700, letterSpacing:"0.1em", textTransform:"uppercase", color:T.moss }}>Capability {index + 1}</span>
                  <span style={{ fontSize:10.5, color:T.fgS }}>{it.sourceLabel === "Added here" ? "Added here" : `From MFP · ${it.sourceLabel}`}</span>
                </div>
                <LegacyVoiceField><textarea style={inputStyle({ minHeight:82, fontSize:14, flex:1 })} value={it.text} onChange={e=>setItem(it.id,{text:e.target.value})} placeholder="State it as plainly as you can" /></LegacyVoiceField>
                <button onClick={()=>remove(it.id)} style={{ ...btnStyle("ghost"), alignSelf:"flex-start", marginTop:9, fontSize:11.5 }}>Remove</button>
              </div>
            ))}
  </div>
  {items.length > 1 && <button type="button" onClick={()=>scrollToAdvantage(activeAdvantage+1)} disabled={activeAdvantage===items.length-1} aria-label="Next capability" style={{ flexShrink:0, width:36, height:36, borderRadius:"50%", border:`1px solid ${T.border}`, background:activeAdvantage===items.length-1?T.bg:T.navy, color:activeAdvantage===items.length-1?T.navy:"#fff", fontSize:16, fontWeight:700, cursor:activeAdvantage===items.length-1?"default":"pointer", opacity:activeAdvantage===items.length-1?0.3:1 }}>→</button>}
  </div>
  {items.length > 1 && <>
    <div style={{ display:"flex", justifyContent:"center", alignItems:"center", gap:7, marginTop:4 }} aria-label={`${items.length} capabilities`}>
      {items.map((it, index) => <button key={`dot-${it.id}`} type="button" aria-label={`Show capability ${index + 1}`} onClick={() => scrollToAdvantage(index)} style={{ width:6, height:6, minWidth:6, maxWidth:6, minHeight:6, maxHeight:6, aspectRatio:"1 / 1", padding:0, margin:0, border:0, borderRadius:"50%", background:index === activeAdvantage ? T.moss : "#c7d0d8", opacity:index === activeAdvantage ? 1 : 0.85, display:"block", lineHeight:0, flex:"0 0 6px", alignSelf:"center", appearance:"none", cursor:"pointer" }} />)}
    </div>
    <div style={{ textAlign:"center", fontSize:11.5, color:T.fgS, marginTop:6 }}>Use the arrows on either side, or swipe on touch screens, to move between capabilities.</div>
  </>}
  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:10, marginTop:12 }}>
    <button onClick={add} style={{ ...btnStyle("outline"), fontSize:12, padding:"6px 13px" }}>+ Add one</button>
    <button type="button" onClick={saveToProfile} style={{ ...btnStyle("primary"), fontSize:12, padding:"7px 14px" }}>Save approved list to farm profile</button>
  </div>
  {savedToProfile && <div style={{ marginTop:10 }}><Flag type="ok">Saved to your farm profile. It will be included when you export your profile back to MFP.</Flag></div>}
  </div>
      )}
      {items.length > 0 && (
        <div style={cardStyle()}>
          {legRow("What is true about why this operation wins that you have never written down?",
            <textarea style={inputStyle({ minHeight:70 })} value={vis.missing||""} onChange={e=>setVis({ missing:e.target.value })} placeholder="" />,
            "The most valuable answer in this module is usually the one that was never in the profile.")}
        </div>
      )}
      </SectionSteps>
    </div>
  );
}

// ── Vision 2 — Core values ───────────────────────────────────────────────────
  function VIS_VALUES({ vis, setVis, profile }) {
  const values = (vis.items || []).filter(i => i.kind === "value");
  const setValue = (id, text) => setVis({ items:(vis.items || []).map(i => i.id===id ? { ...i, text } : i) });
  const add = () => setVis({ items:[...(vis.items || []), { id:"value-"+Date.now(), kind:"value", sourceLabel:"Added here", text:"", tests:{}, verdict:"untested" }] });
  const seed = () => setVis({ items:[...(vis.items || []), ...(profile.values && !values.length ? [{ id:"profile-value-"+Date.now(), kind:"value", sourceLabel:"Farm Profile", text:profile.values, tests:{}, verdict:"untested" }] : [])], valuesSeeded:true });
  return <div>
    <Head eyebrow={visEyebrow(4)} title="Core values" sub="Identify the principles that should guide choices when the easiest or most profitable option is not automatically the right one." />
    <SectionSteps>
    <div style={cardStyle({ borderTop:`4px solid ${T.blue}` })}>
      <div style={cardLblStyle()}>Why this matters</div>
      <p style={{ fontSize:14, color:T.fgM, lineHeight:1.65, margin:0 }}>Core values turn a farm&apos;s identity into a decision filter. They help the household decide what work to accept, how to treat land and people, and what trade-offs are worth making. A value becomes useful when it can change a decision — not when it is only a good-sounding word.</p>
    </div>
    {!values.length && profile.profileImported && profile.values && !vis.valuesSeeded && <div style={cardStyle()}><div style={cardLblStyle()}>Bring forward what you already wrote</div><p style={{ fontSize:13, color:T.fgM }}>Your Farm Profile already has a values statement. Start there, then make it more specific if needed.</p><button onClick={seed} style={btnStyle("primary")}>Bring in core values →</button></div>}
    <div style={cardStyle()}><div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}><div style={cardLblStyle({ marginBottom:0 })}>Your core values</div><button onClick={add} style={{ ...btnStyle("outline"), fontSize:12, padding:"6px 13px" }}>+ Add one</button></div>{values.length ? values.map(v=><div key={v.id} style={{ marginBottom:12 }}><LegacyVoiceField><textarea style={inputStyle({ minHeight:64, fontSize:14 })} value={v.text} onChange={e=>setValue(v.id,e.target.value)} placeholder="Name the principle and what it means in practice" /></LegacyVoiceField></div>) : <div style={{ color:T.fgS, fontSize:13 }}>Add the principles you want this operation to be known for.</div>}</div>
    </SectionSteps>
  </div>;
  }

// ── Vision 3 — Test it ──────────────────────────────────────────────────────
  function VIS2({ vis, setVis, kind="advantage" }) {
  const isValuesTest = kind === "value";
  const items = (vis.items||[]).filter(i => i.kind === kind && i.text && i.text.trim());
  const setTest = (id, tid, val) => setVis({ items: (vis.items||[]).map(i => i.id===id ? { ...i, tests:{ ...(i.tests||{}), [tid]:val } } : i) });
  const setItem = (id, patch) => setVis({ items: (vis.items||[]).map(i => i.id===id ? { ...i, ...patch } : i) });
  const s = visStats(vis);

  const title = isValuesTest ? "Clarify core values" : "Sort your strengths";
  const eyebrow = isValuesTest ? visEyebrow(5) : visEyebrow(3);
  const sub = isValuesTest ? "Describe what each value looks like in practice. There is nothing to pass or fail here; the goal is a value clear enough that you and your team can act on it." : "Two questions per item. They decide which kind of strength each one is, which tells you where to put your effort.";
  if (!items.length) return <div><Head eyebrow={eyebrow} title={title} sub="" /><Flag type="warn">{isValuesTest ? "No core values yet. Go back to Core values and add at least one." : "Nothing to sort yet. Go back a stage and bring in what you have written."}</Flag></div>;

  if (isValuesTest) {
    const setClarify = (id, key, val) => setVis({ items: (vis.items||[]).map(i => i.id===id ? { ...i, clarify:{ ...(i.clarify||{}), [key]:val } } : i) });
    return (
      <div>
        <Head eyebrow={eyebrow} title={title} sub={sub} />
        <SectionSteps key={kind}>
          <Flag type="info">If a value is brand new, describe how you want it to show up going forward. Values that are aspirations today are still worth writing down; the rules step turns them into practice.</Flag>
          {items.map(it => {
            const c = it.clarify || {};
            return (
              <div key={it.id} style={cardStyle()}>
                <div style={{ fontSize:10.5, letterSpacing:"0.12em", textTransform:"uppercase", color:T.fgS, marginBottom:4 }}>Value</div>
                <div style={{ fontSize:15.5, fontWeight:600, color:T.navy, marginBottom:14, lineHeight:1.45 }}>{it.text}</div>
                {legRow("What does this value look like in practice on your farm?",
                  <LegacyVoiceField><textarea style={inputStyle({ minHeight:60, fontSize:13.5 })} value={c.practice||""} onChange={e=>setClarify(it.id,"practice",e.target.value)} placeholder="e.g., We return landlord calls the same day, even at harvest." /></LegacyVoiceField>,
                  "Describe what you do today, or what you want to start doing.")}
                {legRow("Who on the farm already lives this value, or should?",
                  <input style={inputStyle()} value={c.who||""} onChange={e=>setClarify(it.id,"who",e.target.value)} placeholder="Family members, employees, a role, or the whole team" />,
                  "Employees and family can embody your values as much as you do.")}
              </div>
            );
          })}
        </SectionSteps>
      </div>
    );
  }
  
  return (
  <div>
  <Head eyebrow={eyebrow} title={title} sub={sub} />
      <SectionSteps key={kind}>
      <Flag type="info">{isValuesTest ? "A shorter, honest list is more useful than a long one." : "There is no wrong answer here and nothing gets thrown away. Most items land as core competencies, which is the normal result and a perfectly good one. Some advantages belong to the operation; some are tied to you personally. We will sort each one."}</Flag>

      {items.map(it => {
        const t = it.tests || {};
        const verdict = visVerdictOf(it);
        const v = VIS_VERDICTS[verdict];
        const isGoal = it.kind === "goal";
        const tests = VIS_TESTS.filter(x => isGoal ? x.id === "evidence" : (it.kind === "value" ? x.id !== "neighbor" : x.id !== "cost"));
        return (
          <div key={it.id} style={cardStyle(verdict==="personal" ? { borderLeft:`3px solid ${T.amber}` } : verdict==="competency" ? { borderLeft:`3px solid ${T.blue}` } : verdict==="advantage" ? { borderLeft:`3px solid ${T.moss}` } : {})}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline", gap:12, flexWrap:"wrap", marginBottom:4 }}>
              <span style={{ fontSize:10.5, letterSpacing:"0.12em", textTransform:"uppercase", color:T.fgS }}>{it.kind === "advantage" ? "Advantage" : it.kind === "value" ? "Value" : "Objective"}</span>
              <span style={pillStyle(v.pill)}>{v.label}</span>
            </div>
            <div style={{ fontSize:15.5, fontWeight:600, color:T.navy, marginBottom:14, lineHeight:1.45 }}>{it.text}</div>

            {tests.map(test => (
              <div key={test.id} style={{ marginBottom:13 }}>
                <div style={{ fontSize:12.5, fontWeight:600, color:T.fgM, marginBottom:3 }}>{test.label}</div>
                <div style={{ fontSize:13.5, color:T.fg, marginBottom:7 }}>{test.q}</div>
                {test.kind === "text" ? (
                  <LegacyVoiceField><textarea style={inputStyle({ minHeight:52, fontSize:13.5 })} value={t[test.id]||""} onChange={e=>setTest(it.id,test.id,e.target.value)} placeholder="Be specific. A real instance, not a general claim." /></LegacyVoiceField>
                ) : (
                  <div style={{ display:"flex", gap:7 }}>
                    {["yes","no"].map(val => {
                      const on = t[test.id] === val;
                      return <button key={val} onClick={()=>setTest(it.id,test.id,val)} style={{ background:on?T.navy:"#fff", color:on?"#fff":T.fgM, border:`1px solid ${on?T.navy:T.border}`, borderRadius:5, padding:"7px 20px", fontSize:13, cursor:"pointer", font:"inherit", fontWeight:on?600:400 }}>{val === "yes" ? "Yes" : "No"}</button>;
                    })}
                  </div>
                )}
                {t[test.id] === test.fail && <div style={{ marginTop:8 }}><Flag type="warn">{test.failNote}</Flag></div>}
              </div>
            ))}

            {verdict !== "untested" && v.note && (
              <div style={{ borderLeft:`2px solid ${scColor(v.pill)}`, background:T.bgAlt, borderRadius:"0 5px 5px 0", padding:"10px 13px", fontSize:13, color:T.fgM, lineHeight:1.55 }}>
                {v.note}
                {v.next && <div style={{ marginTop:6, color:T.fg }}>{v.next}</div>}
              </div>
            )}

            {verdict === "competency" && (
              <div style={{ marginTop:12 }}>
                <label style={{ display:"flex", alignItems:"center", gap:9, fontSize:13, color:T.fgM, cursor:"pointer", marginBottom:10 }}>
                  <input type="checkbox" checked={!!it.advisorCalled} onChange={e=>setItem(it.id,{ advisorCalled:e.target.checked })} />
                  A lender, advisor or someone who knows the operation has called this a competitive advantage
                </label>
                {it.advisorCalled && (
                  <div style={{ borderLeft:`2px solid ${T.blue}`, background:T.blueL, borderRadius:"0 5px 5px 0", padding:"12px 15px", marginBottom:11 }}>
                    <div style={{ fontSize:13.5, fontWeight:600, color:T.navy, marginBottom:5 }}>{VIS_ADVISOR_NOTE.head}</div>
                    <p style={{ fontSize:13, color:T.fgM, margin:"0 0 7px", lineHeight:1.6 }}>{VIS_ADVISOR_NOTE.body}</p>
                    <p style={{ fontSize:13, color:T.fg, margin:0, lineHeight:1.6 }}>{VIS_ADVISOR_NOTE.ask}</p>
                  </div>
                )}
                <label style={labelStyle}>{VIS_BUILD_PROMPT.q}</label>
                <div style={{ fontSize:12, color:T.fgS, marginBottom:6 }}>{VIS_BUILD_PROMPT.hint}</div>
                <LegacyVoiceField><textarea style={inputStyle({ minHeight:52, fontSize:13.5 })} value={it.buildPath||""} onChange={e=>setItem(it.id,{ buildPath:e.target.value })} /></LegacyVoiceField>
                {(it.buildPath||"").trim().length > 15 && (
                  <div style={{ marginTop:9 }}><Flag type="ok">That is the thing to build. A competency with a named path to becoming hard to copy is a strategy rather than a description. Worth carrying into your objectives.</Flag></div>
                )}
              </div>
            )}
          </div>
        );
      })}

      {s.tested > 0 && (
        <div style={cardStyle({ borderTop:`4px solid ${T.navy}` })}>
          <div style={cardLblStyle()}>What you have</div>
          <div style={{ display:"flex", gap:26, flexWrap:"wrap" }}>
            {[["Competitive advantages", s.real, T.dgreen],["Core competencies", s.tableStakes, T.blue],["Personal strengths", s.personDependent, T.amberT],["Worth evidencing", s.needEvidence, T.fgS]].map(([lab,n,col],k)=>(
              <div key={k}><div style={{ fontSize:11, color:T.fgS, marginBottom:3 }}>{lab}</div><div style={{ fontSize:24, fontWeight:600, color:n>0?col:T.fgS }}>{n}</div></div>
            ))}
          </div>
          {s.real === 0 && s.tableStakes > 0 && (
            <div style={{ marginTop:14, borderLeft:`2px solid ${T.blue}`, background:T.blueL, borderRadius:"0 5px 5px 0", padding:"13px 16px" }}>
              <div style={{ fontSize:14.5, fontWeight:600, color:T.navy, marginBottom:5 }}>{VIS_NO_ADVANTAGE.head}</div>
              <div style={{ fontSize:13.5, color:T.fgM, lineHeight:1.65 }}>{VIS_NO_ADVANTAGE.body}</div>
            </div>
          )}
          {s.personDependent > 0 && <div style={{ marginTop:13 }}><Flag type="info">{s.personDependent === 1 ? "One strength currently travels" : `${s.personDependent} strengths currently travel`} with a person rather than the business. That is the most useful thing this module hands to a succession plan, and the Legacy module picks it up directly.</Flag></div>}
          {s.real > 0 && <div style={{ marginTop:13 }}><Flag type="ok">{s.real === 1 ? "One competitive advantage" : `${s.real} competitive advantages`} identified. That is what your strategic vision should lead with.</Flag></div>}
        </div>
      )}
      </SectionSteps>
    </div>
  );
}

// ── Vision 3 — What it has cost you ────────���─���───────────────────────────────
function VIS3({ vis, setVis }) {
  const values = (vis.items||[]).filter(i => i.kind === "value" && i.text);
  const setTest = (id, val) => setVis({ items: (vis.items||[]).map(i => i.id===id ? { ...i, tests:{ ...(i.tests||{}), cost:val } } : i) });
  const answered = values.filter(v => ((v.tests||{}).cost||"").trim().length > 10).length;
  return (
    <div>
      <Head eyebrow={visEyebrow(6)} title="Trade-offs" sub="Most farm decisions are a choice between two reasonable options. A core value is what tips the balance. Thinking through the trade-offs each value asks of you shows how it influences your decisions." />
      <SectionSteps>
      {values.length === 0 ? (
        <Flag type="warn">No core values recorded yet. Go back to Core values and add at least one.</Flag>
      ) : (
        <>
          <div style={cardStyle({ borderTop:`4px solid ${T.blue}` })}>
            <div style={cardLblStyle()}>How to think about it</div>
            <p style={{ fontSize:13.5, color:T.fgM, margin:"0 0 8px", lineHeight:1.6 }}>For each value, describe a time it led you to choose one option over another, or a choice you expect it to shape in the future. The point is not to prove the value; it is to understand what it asks of the operation.</p>
            <ul style={{ margin:0, paddingLeft:20, fontSize:13, color:T.fgM, lineHeight:1.7 }}>
              <li>Declining a contract with better margins because the terms did not fit how you operate</li>
              <li>Not renewing a tenant, or passing on rented ground, to protect soil or relationships</li>
              <li>Accepting a lower price to keep a long-standing buyer</li>
            </ul>
          </div>
          {values.map(v => (
            <div key={v.id} style={cardStyle()}>
              <div style={{ fontSize:15.5, fontWeight:600, color:T.navy, marginBottom:4, lineHeight:1.45 }}>{v.text}</div>
              <div style={{ fontSize:13, color:T.fgM, marginBottom:11 }}>What trade-off has this value led you to make, or which one do you expect it to shape?</div>
              <LegacyVoiceField><textarea style={inputStyle({ minHeight:64 })} value={(v.tests||{}).cost||""} onChange={e=>setTest(v.id, e.target.value)} placeholder="We chose ___ over ___ because ___." /></LegacyVoiceField>
            </div>
          ))}
          {answered === values.length && values.length > 0 && (
            <Flag type="ok">Each value has a trade-off described. These carry straight into the next step, where each value becomes a rule you can apply to future decisions.</Flag>
          )}
        </>
      )}
      </SectionSteps>
    </div>
  );
}

// ── Vision 4 — Turn it into rules ────────────────────────────────────────────
function VIS4({ vis, setVis }) {
  const items = (vis.items||[]).filter(i => i.text);
  const rules = vis.rules || [];
  const setRule = (i, patch) => setVis({ rules: rules.map((r,k)=>k===i?{...r,...patch}:r) });
  const add = (fromId) => setVis({ rules:[...rules, { id:"r"+Date.now(), fromItem:fromId||"", statement:"", owner:"", exception:"", binds:[] }] });
  const remove = (i) => setVis({ rules: rules.filter((_,k)=>k!==i) });
  const toggleBind = (i, bindId) => {
    const cur = rules[i].binds || [];
    setRule(i, { binds: cur.includes(bindId) ? cur.filter(x=>x!==bindId) : [...cur, bindId] });
  };

  return (
    <div>
      <Head eyebrow={visEyebrow(7)} title="Turn values into rules" sub="Trade-offs showed how each value works. A rule turns it into forward-looking guidance that you and your team can apply to future decisions. Rules help an organization and everyone in it put core values into practice, and a rule can still allow a stated exception." />
      <SectionSteps>
      <div style={cardStyle({ borderTop:`4px solid ${T.blue}` })}>
        <div style={cardLblStyle()}>What the conversion looks like</div>
        {[["We value stewardship","We do not rent ground we cannot farm to our own standard, unless the owners agree it is needed to keep a key landlord"],
          ["We are known for doing what we said","A landlord hears bad news from us before they hear it anywhere else"],
          ["We are careful with debt","No capital purchase that takes debt-to-asset above forty percent"]].map(([before,after],k)=>(
          <div key={k} style={{ display:"grid", gridTemplateColumns:"1fr auto 1.4fr", gap:12, alignItems:"center", padding:"9px 0", borderBottom:k<2?`1px dashed ${T.border}`:"none" }}>
            <span style={{ fontSize:13, color:T.fgS, fontStyle:"italic" }}>{before}</span>
            <span style={{ color:T.green, fontSize:15 }}>→</span>
            <span style={{ fontSize:13.5, color:T.fg, fontWeight:500 }}>{after}</span>
          </div>
        ))}
      </div>

      <div style={cardStyle()}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:12, flexWrap:"wrap", marginBottom:12 }}>
          <div style={cardLblStyle({ marginBottom:0 })}>Your rules</div>
          <button onClick={()=>add("")} style={{ ...btnStyle("outline"), fontSize:12, padding:"6px 13px" }}>+ Add a rule</button>
        </div>
        {rules.length === 0 && <p style={{ fontSize:13.5, color:T.fgS, fontStyle:"italic", margin:0 }}>None yet. Three or four real rules beat a dozen aspirational ones.</p>}
        {rules.map((r,i) => (
          <div key={r.id} style={{ border:`1px solid ${T.border}`, borderRadius:8, padding:"13px 15px", marginBottom:11 }}>
            <div style={{ marginBottom:11 }}>
              <label style={labelStyle}>The rule, stated so someone else could apply it</label>
              <LegacyVoiceField><textarea style={inputStyle({ minHeight:54, fontSize:14 })} value={r.statement} onChange={e=>setRule(i,{statement:e.target.value})} placeholder="We do not... / We always... / No decision to... without..." /></LegacyVoiceField>
            </div>
            {items.length > 0 && (
              <div style={{ marginBottom:11 }}>
                <label style={labelStyle}>Which claim does this come from?</label>
                <select style={inputStyle()} value={r.fromItem} onChange={e=>setRule(i,{fromItem:e.target.value})}>
                  <option value="">Not linked</option>
                  {items.map(it => <option key={it.id} value={it.id}>{it.text.slice(0,70)}</option>)}
                </select>
              </div>
            )}
            <div style={{ marginBottom:11 }}>
              <label style={labelStyle}>Which decisions does this rule govern?</label>
              <div style={{ fontSize:12, color:T.fgS, marginBottom:8 }}>Pick every decision where someone should check this rule first.</div>
              <div style={{ display:"flex", flexWrap:"wrap", gap:7 }}>
                {VIS_BINDS.map(b => {
                  const on = (r.binds||[]).includes(b.id);
                  return <button key={b.id} type="button" aria-pressed={on} onClick={()=>toggleBind(i,b.id)} title={b.where} style={{ background:on?T.greenL:"#fff", color:on?T.dgreen:T.fgM, border:`1px solid ${on?T.moss:T.border}`, borderRadius:5, padding:"6px 11px", fontSize:12.5, cursor:"pointer", font:"inherit", fontWeight:on?600:400 }}>{b.label}</button>;
                })}
              </div>
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(220px, 1fr))", gap:12 }}>
              <div>
                <label style={labelStyle}>Who can approve an exception</label>
                <LegacyVoiceField><input style={inputStyle()} value={r.exception} onChange={e=>setRule(i,{exception:e.target.value})} placeholder="A person, role, or group, e.g., the owners together" /></LegacyVoiceField>
              </div>
              <div>
                <label style={labelStyle}>Who it applies to <span style={{ fontWeight:400, color:T.fgS }}>(optional)</span></label>
                <LegacyVoiceField><input style={inputStyle()} value={r.owner} onChange={e=>setRule(i,{owner:e.target.value})} placeholder="Everyone, a role, or a team, e.g., the crop crew" /></LegacyVoiceField>
              </div>
            </div>
            {!r.exception && r.statement && (
              <div style={{ marginTop:10 }}><Flag type="info">Consider naming who can approve an exception. A rule with an open way to make exceptions is easier to keep than one that gets bent quietly.</Flag></div>
            )}
            <button onClick={()=>remove(i)} style={{ ...btnStyle("ghost"), marginTop:10, fontSize:11.5 }}>Remove</button>
          </div>
        ))}
      </div>
      </SectionSteps>
    </div>
  );
}

// ── Vision 12 — Rollout guide ────────────────────────────────────────────────
// Turns the approved plan into a communication plan and a review rhythm, so the
// document becomes an operating process rather than a static file.
const VIS_COMM_METHODS = ["One-on-one conversation","Family meeting","Team or crew meeting","Share the written plan","Review with an advisor"];
function VIS_ROLLOUT({ vis, setVis, goLegacy }) {
  const plan = vis.commPlan || {};
  const setPlan = (id, patch) => setVis({ commPlan:{ ...plan, [id]:{ ...(plan[id]||{}), ...patch } } });
  const included = VIS_HOLDERS.filter(p => (plan[p.id]||{}).include);
  return (
    <div>
      <Head eyebrow={visEyebrow(11)} title="Rollout guide" sub="A plan only works if the people it affects hear it well and it gets revisited. Plan how to introduce your values and rules, how disagreement gets handled, and when the plan comes back for review." />
      <SectionSteps>
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Communication plan</div>
        <p style={{ fontSize:13.5, color:T.fgM, marginTop:0, lineHeight:1.6 }}>Choose who needs to hear the plan, then decide how and when you will introduce it to each. Many farms start with the successor or spouse one-on-one, then family, then employees, then advisors.</p>
        {VIS_HOLDERS.map(p => {
          const row = plan[p.id] || {};
          return (
            <div key={p.id} style={{ padding:"12px 0", borderTop:`1px solid ${T.div}` }}>
              <label style={{ display:"flex", alignItems:"center", gap:9, fontSize:14, fontWeight:600, color:T.navy, cursor:"pointer" }}>
                <input type="checkbox" checked={!!row.include} onChange={e=>setPlan(p.id,{ include:e.target.checked })} />
                {p.label}
              </label>
              {row.include && (
                <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(200px, 1fr))", gap:10, marginTop:10 }}>
                  <label style={{ ...labelStyle, display:"block" }}>How
                    <select style={inputStyle({ marginTop:6 })} value={row.method||""} onChange={e=>setPlan(p.id,{ method:e.target.value })}>
                      <option value="">Choose a format</option>
                      {VIS_COMM_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </label>
                  <label style={{ ...labelStyle, display:"block" }}>When
                    <LegacyVoiceField><input style={inputStyle({ marginTop:6 })} value={row.when||""} onChange={e=>setPlan(p.id,{ when:e.target.value })} placeholder="e.g., before spring planting" /></LegacyVoiceField>
                  </label>
                  <label style={{ ...labelStyle, display:"block", gridColumn:"1 / -1" }}>What they most need to hear
                    <LegacyVoiceField><input style={inputStyle({ marginTop:6 })} value={row.focus||""} onChange={e=>setPlan(p.id,{ focus:e.target.value })} placeholder="e.g., the land and borrowing rules, and who approves exceptions" /></LegacyVoiceField>
                  </label>
                </div>
              )}
            </div>
          );
        })}
        {included.length > 0 && (
          <div style={{ marginTop:12 }}>
            <div style={{ fontSize:12.5, fontWeight:600, color:T.fgM, marginBottom:6 }}>Your rollout order</div>
            <ol style={{ margin:0, paddingLeft:20, fontSize:13.5, color:T.fg, lineHeight:1.75 }}>
              {included.map(p => { const r = plan[p.id]; return <li key={p.id}>{p.label}{r.method ? ` · ${r.method}` : ""}{r.when ? ` · ${r.when}` : ""}</li>; })}
            </ol>
          </div>
        )}
      </div>

      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Handling disagreement</div>
        {legRow("When someone disagrees with a value or rule, what happens?",
          <LegacyVoiceField><textarea style={inputStyle({ minHeight:60 })} value={vis.rolloutDisagree||""} onChange={e=>setVis({ rolloutDisagree:e.target.value })} placeholder="e.g., We note it, and the owners discuss it at the next quarterly meeting." /></LegacyVoiceField>,
          "Disagreement early is a good sign; it means people are engaging with the plan.")}
        {goLegacy && <p style={{ fontSize:13, color:T.fgM, margin:"4px 0 10px", lineHeight:1.6 }}>Not sure whether the next generation sees it the same way? The Legacy module has a blind compare where each generation answers independently.</p>}
        {goLegacy && <button type="button" onClick={goLegacy} style={{ ...btnStyle("outline"), fontSize:12.5 }}>Open the Legacy blind compare →</button>}
      </div>

      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Keeping it current</div>
        {legRow("When does the plan get revisited?", <input style={inputStyle()} value={vis.reviewCadence||""} onChange={e=>setVis({ reviewCadence:e.target.value })} placeholder="e.g., every January, or when we take on major debt or new ground" />)}
        {legRow("Who is responsible for bringing it back to the table?", <input style={inputStyle()} value={vis.rolloutWho||""} onChange={e=>setVis({ rolloutWho:e.target.value })} placeholder="A person or role, e.g., the operations manager" />)}
        {legRow("Where will the plan be used in day-to-day decisions?", <textarea style={inputStyle({ minHeight:56 })} value={vis.rolloutUse||""} onChange={e=>setVis({ rolloutUse:e.target.value })} placeholder="e.g., We check the rules before every land or equipment decision, and review them with the lender each year." />)}
      </div>

      <div style={cardStyle({ borderTop:`4px solid ${T.navy}` })}>
        <div style={cardLblStyle()}>What to expect</div>
        <ul style={{ margin:0, paddingLeft:20, fontSize:13.5, color:T.fgM, lineHeight:1.75 }}>
          <li>The first real conversation will likely change something in the plan. That is the process working.</li>
          <li>Walk people through the rules and the reasons behind them rather than only handing over a copy.</li>
          <li>When someone points to a rule during a decision, that is the plan doing its job.</li>
          <li>If nobody has questions, check in with each person directly.</li>
        </ul>
      </div>
      </SectionSteps>
    </div>
  );
}

// ── Vision 6 — Where it binds ────────────────────────────────────────────────
function VIS6({ vis, setVis }) {
  const rules = vis.rules || [];
  const toggle = (i, bindId) => {
    const r = rules[i]; const cur = r.binds || [];
    const next = cur.includes(bindId) ? cur.filter(x=>x!==bindId) : [...cur, bindId];
    setVis({ rules: rules.map((x,k)=>k===i?{...x,binds:next}:x) });
  };
  const unbound = rules.filter(r => r.statement && (r.binds||[]).length === 0);
  return (
    <div>
      <Head eyebrow={visEyebrow(8)} title="Check decision coverage" sub="You linked each rule to decisions as you wrote it. Review the full picture here and adjust anything, so every rule shows up where choices actually get made." />
      <SectionSteps>
      {rules.length === 0 ? (
        <Flag type="warn">No rules yet. Go back to Turn values into rules and write at least one.</Flag>
      ) : (
        <>
          {rules.map((r,i) => (
            <div key={r.id} style={cardStyle()}>
              <div style={{ fontSize:15, fontWeight:600, color:T.navy, marginBottom:4, lineHeight:1.45 }}>{r.statement || <span style={{ color:T.fgS, fontStyle:"italic" }}>Unwritten rule</span>}</div>
              {(r.owner || r.exception) && <div style={{ fontSize:12, color:T.fgS, marginBottom:11 }}>{[r.owner && `Applies to ${r.owner}`, r.exception && `Exceptions approved by ${r.exception}`].filter(Boolean).join(" · ")}</div>}
              <div style={{ fontSize:12.5, color:T.fgM, marginBottom:9 }}>Which decisions does this govern?</div>
              <div style={{ display:"flex", flexWrap:"wrap", gap:7 }}>
                {VIS_BINDS.map(b => {
                  const on = (r.binds||[]).includes(b.id);
                  return (
                    <button key={b.id} onClick={()=>toggle(i,b.id)} title={b.where}
                      style={{ background:on?T.greenL:"#fff", color:on?T.dgreen:T.fgM, border:`1px solid ${on?T.moss:T.border}`, borderRadius:5, padding:"7px 12px", fontSize:12.5, cursor:"pointer", font:"inherit", fontWeight:on?600:400, textAlign:"left" }}>
                      {b.label}
                    </button>
                  );
                })}
              </div>
              {(r.binds||[]).length > 0 && (
                <div style={{ marginTop:11, fontSize:12, color:T.fgS, lineHeight:1.6 }}>
                  Shows up in: {VIS_BINDS.filter(b=>(r.binds||[]).includes(b.id)).map(b=>b.where).filter((v,k,a)=>a.indexOf(v)===k).join(" · ")}
                </div>
              )}
            </div>
          ))}
          {unbound.length > 0 && (
            <Flag type="warn">{unbound.length === 1 ? "One rule governs" : `${unbound.length} rules govern`} no decision yet. Pick at least one decision it should guide, or consider whether it belongs in the plan.</Flag>
          )}
        </>
      )}
      </SectionSteps>
    </div>
  );
}

const VIS_PLAN_SECTIONS = [
  { k:"doWhat",     label:"Who we are",            hint:"Two or three sentences: what you raise or provide, where, at what scale, and who runs the operation. Specific enough that a new lender would recognize your farm.", ex:"We are Jensen Family Farms, a 1,800-acre corn, soybean, and cow-calf operation in Story County, Iowa. Three generations farm together today, with Mark and Erin managing day to day.", starter:"We are [farm name], a [size and type of operation] in [location]. [Who runs it today, and how long the family has farmed here.]" },
  { k:"whyWeWin",   label:"Our competitive advantages", hint:"What sets your operation apart. Lead with competitive advantages; if there are none yet, your strongest core competencies.", ex:"The only certified organic grain storage within 60 miles, and a 20-year direct contract with the local creamery.", starter:"Customers and partners choose us because [advantage]. We also [core competency]." },
  { k:"values",     label:"Our core values",       hint:"Each value, with a short line on what it looks like in practice.", ex:"Stewardship: we soil test every field every three years and adjust before yields slip.", starter:"[Value]: [what it looks like in practice]" },
  { k:"wontDo",     label:"Our operating rules",   hint:"The rules that put your values into practice. State them so anyone on the team could apply them.", ex:"No capital purchase that takes debt-to-asset above 40 percent without the owners agreeing together.", starter:"We do not [action], unless [exception and who approves it].\nWe always [action] before [decision]." },
  { k:"whereGoing", label:"Where we are going",    hint:"Your direction for the next three to ten years. Concrete enough that someone could disagree with it.", ex:"Within five years, add a direct-to-consumer beef line that covers one full-time family salary.", starter:"Within [timeframe], we will [goal], so that [reason]." },
  { k:"howKnow",    label:"How we will measure progress", hint:"Three or four measures you will check at each review.", ex:"Working capital above 25 percent of expenses. Successor managing the cattle enterprise by 2028.", starter:"1. [Measure and target]\n2. [Measure and target]\n3. [Measure and target]" },
];

// ── Vision 9 — The strategic vision ────────────────────────────────────────────
function VIS7({ vis, setVis, profile }) {
  const s = visStats(vis);
  const pub = vis.published || {};
  const setPub = (k,v) => setVis({ published:{ ...pub, [k]:v } });
  const approved = vis.approved || {};
  const setApproved = (k,v) => setVis({ approved:{ ...approved, [k]:v } });

  const real = (vis.items||[]).filter(i => visVerdictOf(i) === "advantage");
  const competencies = (vis.items||[]).filter(i => i.kind === "advantage" && visVerdictOf(i) === "competency");
  const goals = (vis.items||[]).filter(i => i.kind === "goal" && i.text);
  const rules = (vis.rules||[]).filter(r => r.statement);
  const personDep = (vis.items||[]).filter(i => visVerdictOf(i) === "personal");
  const winners = real.filter(i=>i.kind==="advantage");

  const values = (vis.items||[]).filter(i => i.kind === "value" && i.text && i.text.trim());
  const p = profile || {};
  const whoWeAreStarter = `We are ${p.name || "[farm name]"}, a ${p.productionMix || "[type and size of operation]"} in ${p.location || "[location]"}. ${"[How long the family has farmed here, and who runs it today.]"}`;
  const assemble = () => setVis({ published:{
    doWhat: pub.doWhat || whoWeAreStarter,
    whyWeWin: pub.whyWeWin || (winners.length ? winners : competencies.slice(0,3)).map(i=>i.text).join(". "),
    values: pub.values || values.map(v => { const pr = (v.clarify||{}).practice; return pr ? `${v.text}: ${pr}` : v.text; }).join("\n"),
    wontDo: pub.wontDo || rules.map(r=>r.statement).join("\n"),
    whereGoing: pub.whereGoing || goals.filter(g=>g.sourceLabel.includes("Long")).map(g=>g.text).join(". ") || goals.map(g=>g.text).join(". ") || (isRealProfileField(p,"longTerm") ? String(p.longTerm).trim() : isRealProfileField(p,"nearTerm") ? String(p.nearTerm).trim() : ""),
    howKnow: pub.howKnow || "",
  }, assembled:true });

  const SECTIONS = VIS_PLAN_SECTIONS;
  const normText = t => String(t||"").toLowerCase().replace(/\s+/g," ").trim();

  return (
    <div>
      <Head eyebrow={visEyebrow(9)} title="The strategic vision" sub="Your approved work assembled into a strategic vision, in your own words. Each section has guidance, an example, and a starter you can edit, so you are never writing from a blank page." />

      <SectionSteps>
      <div style={cardStyle({ borderLeft:`3px solid ${T.blue}` })}>
        <div style={cardLblStyle()}>How approval works</div>
        <ol style={{ margin:0, paddingLeft:20, fontSize:13.5, color:T.fgM, lineHeight:1.7 }}>
          <li>Read and edit each section until it says what you mean.</li>
          <li>Tick <strong style={{ color:T.navy }}>Approve for the plan</strong> on each section you are ready to share.</li>
          <li>Only approved sections appear in the document. Everything else, including your sorting notes and trade-offs, stays in your private working record.</li>
        </ol>
      </div>
      {!vis.assembled && (
        <div style={cardStyle({ borderTop:`4px solid ${T.moss}` })}>
          <div style={cardLblStyle()}>Build the draft</div>
          <p style={{ fontSize:14, color:T.fgM, marginTop:0, lineHeight:1.6 }}>This pulls together your competitive advantages, core values, rules, and objectives into a draft plan, with starter text where something is missing.</p>
          <button onClick={assemble} style={btnStyle("primary")}>Assemble the draft →</button>
        </div>
      )}

      {vis.assembled && (
        <>
          {personDep.length > 0 && (
            <Flag type="info">Staying private: {personDep.length === 1 ? "one strength that depends" : `${personDep.length} strengths that depend`} on a specific person. These stay in your working record rather than the shared plan, and carry into Legacy.</Flag>
          )}
          {SECTIONS.map(sec => (
            <div key={sec.k} style={cardStyle(approved[sec.k] ? { borderLeft:`3px solid ${T.moss}` } : {})}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:12, flexWrap:"wrap", marginBottom:4 }}>
                <div style={cardLblStyle({ marginBottom:0 })}>{sec.label}</div>
                <label style={{ display:"flex", alignItems:"center", gap:7, fontSize:12.5, color:T.fgM, cursor:"pointer" }}>
                  <input type="checkbox" checked={!!approved[sec.k]} onChange={e=>setApproved(sec.k, e.target.checked)} />
                  Approve for the plan
                </label>
              </div>
              <div style={{ fontSize:12.5, color:T.fgM, marginBottom:6, lineHeight:1.55 }}>{sec.hint}</div>
              <div style={{ fontSize:12, color:T.fgS, fontStyle:"italic", marginBottom:9, lineHeight:1.55 }}>Example: {sec.ex}</div>
              <LegacyVoiceField><textarea style={inputStyle({ minHeight:["wontDo","values"].includes(sec.k)?96:64, fontSize:14, lineHeight:1.65 })} value={pub[sec.k]||""} onChange={e=>setPub(sec.k, e.target.value)} placeholder={sec.starter} /></LegacyVoiceField>
              {sec.k === "whereGoing" && isRealProfileField(p,"longTerm") && !normText(pub.whereGoing).includes(normText(p.longTerm)) && (
                <div style={{ background:T.bgAlt, borderRadius:8, padding:"10px 12px", marginTop:10 }}>
                  <div style={{ fontSize:11, color:T.fgS, marginBottom:4 }}>From your Farm Profile · Long-term direction</div>
                  <div style={{ fontSize:13.5, color:T.fgM, lineHeight:1.6, marginBottom:8 }}>{String(p.longTerm).trim()}</div>
                  <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
                    <button type="button" onClick={()=>setPub("whereGoing", String(p.longTerm).trim())} style={{ ...btnStyle("ghost"), fontSize:12 }}>Use this instead</button>
                    <button type="button" onClick={()=>setPub("whereGoing", (pub.whereGoing||"").trim() ? `${pub.whereGoing.trim()}\n${String(p.longTerm).trim()}` : String(p.longTerm).trim())} style={{ ...btnStyle("ghost"), fontSize:12 }}>Add to what&apos;s here</button>
                  </div>
                </div>
              )}
              {!(pub[sec.k]||"").trim() && <button type="button" onClick={()=>setPub(sec.k, sec.k==="doWhat" ? whoWeAreStarter : sec.starter)} style={{ ...btnStyle("ghost"), marginTop:8, fontSize:12 }}>Use the starter template</button>}
            </div>
          ))}

          <div style={cardStyle()}>
            <div style={cardLblStyle()}>Where this stands</div>
            <div style={{ display:"flex", gap:26, flexWrap:"wrap", marginBottom:12 }}>
              {[["Competitive advantages", s.real],["Rules written", s.rules],["Rules linked to a decision", s.boundRules],["Sections approved", `${SECTIONS.filter(x=>approved[x.k]).length} of ${SECTIONS.length}`]].map(([lab,n],k)=>(
                <div key={k}><div style={{ fontSize:11, color:T.fgS, marginBottom:3 }}>{lab}</div><div style={{ fontSize:22, fontWeight:600, color:T.navy }}>{n}</div></div>
              ))}
            </div>
            {s.boundRules === 0 && s.rules > 0 && <Flag type="warn">No rule is linked to a decision yet. Link each rule in Turn values into rules so it shows up where choices get made.</Flag>}
            {SECTIONS.filter(x=>approved[x.k]).length === SECTIONS.length && <Flag type="ok">Every section approved. Your document is ready, and the Rollout guide will help you plan how to introduce it.</Flag>}
          </div>
        </>
      )}
      </SectionSteps>
    </div>
  );
}


// ── Vision 8 — Farm profile and SWOT ─────────────────────────────────────
function VIS_PROFILE({ vis, profile, setProfile, goFA, fa, embedded = false }) {
  const advantages = (vis.items||[]).filter(i=>i.kind==="advantage" && i.text?.trim()).map(i=>i.text.trim());
  const values = (vis.items||[]).filter(i=>i.kind==="value" && i.text?.trim()).map(i=>i.text.trim());
  const hasVisionInputs = advantages.length > 0 || values.length > 0 || !!vis.seeded;
  const [draft, setDraft] = useState(profile||{});
  const [profileTab, setProfileTab] = useState("profile");
  const update = key => e => setDraft(s=>({ ...s, [key]:e.target.value }));
  const importJSON = e => { const file=e.target.files?.[0]; e.target.value=""; if(!file) return; const reader=new FileReader(); reader.onload=()=>{ try { const imported=profileFromMFPExport(JSON.parse(reader.result)); if(imported) { setDraft(s=>({ ...s, ...imported })); setProfile(s=>({ ...s, ...imported })); } } catch { /* Invalid files stay out of the working profile. */ } }; reader.readAsText(file); };
  const save = () => setProfile(s=>({ ...s, ...draft, swotStrengths:advantages.join("; ") || draft.swotStrengths || "", swotWeaknesses:draft.swotWeaknesses||"", swotOpportunities:draft.swotOpportunities||draft.nearTerm||"", swotThreats:draft.swotThreats||draft.productionMix||"" }));
  const field = (label,key,placeholder,multi=false) => <label style={{ ...labelStyle, display:"block" }}>{label}{multi?<textarea value={draft[key]||""} onChange={update(key)} placeholder={placeholder} style={inputStyle({ minHeight:70, marginTop:6 })} />:<input value={draft[key]||""} onChange={update(key)} placeholder={placeholder} style={inputStyle({ marginTop:6 })} />}</label>;
  const box = (title, text, color) => <div style={cardStyle({ marginBottom:0, borderTop:`4px solid ${color}` })}><div style={cardLblStyle()}>{title}</div><div style={{ color:text?T.fgM:T.fgS, fontSize:13.5, lineHeight:1.5 }}>{text || "This section will populate after the Strategic Vision intake or a JSON profile import."}</div></div>;
  const swot = { strengths:advantages.join("; "), weaknesses:draft.swotWeaknesses, opportunities:draft.swotOpportunities||draft.nearTerm, threats:draft.swotThreats||draft.productionMix };
  return <div>{!embedded && <Head eyebrow="Strategic Vision · Profile and SWOT" title="Farm profile and SWOT" sub="This section combines the farm profile, JSON import, and vision-derived SWOT. It stays intentionally empty until the first two vision steps or an uploaded profile provide content." />}<div style={{ display:"flex", gap:24, alignItems:"flex-end", borderBottom:`1px solid ${T.border}`, marginBottom:24 }}><button type="button" onClick={()=>setProfileTab("profile")} style={{ background:"none", border:0, borderBottom:`3px solid ${profileTab==="profile"?T.blue:"transparent"}`, padding:"0 2px 12px", color:profileTab==="profile"?T.blue:T.fgS, fontWeight:700, cursor:"pointer" }}>Farm Profile</button><button type="button" onClick={()=>setProfileTab("swot")} style={{ background:"none", border:0, borderBottom:`3px solid ${profileTab==="swot"?T.blue:"transparent"}`, padding:"0 2px 12px", color:profileTab==="swot"?T.blue:T.fgS, fontWeight:700, cursor:"pointer" }}>Farm SWOT</button><button type="button" onClick={()=>setProfileTab("glance")} style={{ background:"none", border:0, borderBottom:`3px solid ${profileTab==="glance"?T.blue:"transparent"}`, padding:"0 2px 12px", color:profileTab==="glance"?T.blue:T.fgS, fontWeight:700, cursor:"pointer" }}>Business at a glance</button></div><div style={{ display:profileTab==="profile"?"block":"none" }}><div style={cardStyle({ borderTop:`4px solid ${T.blue}`, display:"none" })}><div style={cardLblStyle()}>Bring in an existing profile</div><p style={{ color:T.fgM, fontSize:13.5, lineHeight:1.5, marginTop:0 }}>Upload a Maximum Farm Potential JSON export to prefill these fields. The import stays in this working session until you save it.</p><input type="file" accept=".json,application/json" onChange={importJSON} /></div><div style={cardStyle()}><div style={cardLblStyle()}>Farm profile</div>{field("Farm name","name","e.g., Jensen Family Farms")}{field("Location","location","State and county")}{field("Size and production mix","productionMix","Acres, livestock, and primary enterprises",true)}{field("Business ventures beyond production","ventures","Services, shops, leases, or other ventures",true)}{field("Near-term objective","nearTerm","What should improve in the next 1–3 years?",true)}{field("Long-term direction","longTerm","Where is the farm headed?",true)}{field("Core values","values","What will this operation not trade away?",true)}{field("Core competencies","coreCompetency","What does this operation do well, even if a good neighbor could do it too?",true)}{field("Competitive advantage","advantage","What makes this operation difficult to copy?",true)}</div>{(profile||{}).strategicVision && <div style={cardStyle({ borderTop:`4px solid ${T.moss}` })}><div style={cardLblStyle()}>Standing Strategic Vision</div><div style={{ fontSize:12.5, color:T.fgS, marginBottom:10 }}>Saved {profile.strategicVision.updated} from the Document stage.</div>{profile.strategicVision.statement && <div style={{ borderLeft:`3px solid ${T.amber}`, paddingLeft:12, marginBottom:14, fontSize:15, fontWeight:600, color:T.navy, lineHeight:1.45 }}>{profile.strategicVision.statement}</div>}{(profile.strategicVision.sections||[]).filter(s=>s.text).map(s=><div key={s.key} style={{ marginBottom:10 }}><div style={{ fontSize:11, fontWeight:700, color:T.fgS, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:2 }}>{s.label}</div><div style={{ fontSize:13.5, color:T.fg, lineHeight:1.55, whiteSpace:"pre-wrap" }}>{s.text}</div></div>)}{(profile.visionShares||[]).length>0 && <div style={{ fontSize:12.5, color:T.fgM, marginTop:6 }}>Shared with: {profile.visionShares.map(s=>`${s.person?`${s.person} (${s.role})`:s.role}, ${s.date}`).join(" · ")}</div>}</div>}</div><div style={{ display:profileTab==="swot"?"block":"none" }}><div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(250px,1fr))", gap:14 }}>{box("Strengths",hasVisionInputs?swot.strengths:"",T.green)}{box("Weaknesses / trade-offs",hasVisionInputs?swot.weaknesses:"",T.amber)}{box("Opportunities",hasVisionInputs?swot.opportunities:"",T.blue)}{box("Threats / conditions",hasVisionInputs?swot.threats:"",T.red)}</div></div><div style={{ display:profileTab==="glance"?"block":"none" }}><div style={cardStyle()}><div style={cardLblStyle()}>Business at a glance</div><div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))", gap:12 }}>{[["Farm name",draft.name],["Location",draft.location],["Production mix",draft.productionMix],["Near-term direction",draft.nearTerm],["Financial basis",fa?.accounting?.basis],["Working capital",fa?.budget ? `$${((Number(fa.budget.cash)||0)+(Number(fa.budget.line)||0)-(Number(fa.budget.committed)||0)-(Number(fa.budget.debt)||0)).toLocaleString()}` : ""]].map(([label,value])=><div key={label} style={{ padding:14, background:value?T.bgAlt:"#f2f4f6", borderRadius:8, color:value?T.navy:T.fgS }}><div style={{ fontSize:11, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:5 }}>{label}</div><div style={{ fontSize:14 }}>{value||"Not updated yet"}</div></div>)}</div><p style={{ color:T.fgS, fontSize:12.5, lineHeight:1.5, marginBottom:0 }}>Financial values update from Financial Analysis as records, budgets, and working capital assumptions are completed.</p></div></div><div style={cardStyle({ background:T.blueL, borderColor:"#c8d9e8", marginTop:16 })}><strong>Save profile for Eagle Eye and MFP modules</strong><p style={{ margin:"5px 0 13px", color:T.fgM, fontSize:13, lineHeight:1.5 }}>Saving makes the profile available to Eagle Eye Intelligence, Financial Analysis, Revenue Diversification, and Farm Risk.</p><button type="button" onClick={() => { save(); goFA(1); }} style={btnStyle("primary")}>Save profile and continue to Financial Analysis →</button></div></div>;
}

// ── Strategic vision statement (additive card on the Document stage) ─────────
// Saves to vis.statement only. Templates work with no AI; the AI route only
// smooths wording and its output goes through the same checks.
function VisStatement({ vis, setVis, profile, goProfile }) {
  const inp = statementInputs(vis, profile, visVerdictOf);
  const missing = statementReadiness(inp);
  const st = vis.statement || null;
  const text = st?.text || "";
  const [aiOptions, setAiOptions] = useState([]);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNote, setAiNote] = useState("");
  const { errors, warnings } = text.trim() ? checkStatement(text, inp) : { errors:[], warnings:[] };
  const wc = wordCount(text);

  const choose = (emphasis, source, optText) => setVis({ statement:{ text:optText, emphasis, source, approved:false, approvedDate:null } });
  const edit = (value) => setVis({ statement:{ text:value, emphasis:st?.emphasis || null, source:st?.source || "own", approved:false, approvedDate:null } });
  const approve = (on) => setVis({ statement:{ ...st, approved:on, approvedDate:on ? new Date().toLocaleDateString("en-US", { year:"numeric", month:"short", day:"numeric" }) : null } });

  const polish = async () => {
    setAiBusy(true); setAiNote("");
    try {
      const response = await fetch(apiUrl("/api/vision-statement"), { method:"POST", credentials:"include", headers:{ "Content-Type":"application/json" }, body:JSON.stringify(modelPayload(inp)) });
      const data = response.ok ? await response.json() : null;
      if (data?.source === "ai" && data.statements?.length) setAiOptions(data.statements);
      else setAiNote("AI polish isn't available right now. Your template options still work.");
    } catch {
      setAiNote("AI polish isn't available right now. Your template options still work.");
    } finally { setAiBusy(false); }
  };

  const goTo = (stage) => (stage === "Farm Profile" ? goProfile?.() : setVis({ stage }));
  const optCard = (key, label, emphasis, source, optText) => {
    const on = st?.source === source && st?.emphasis === emphasis && st?.text === optText;
    return (
      <button key={key} type="button" onClick={() => choose(emphasis, source, optText)} aria-pressed={on} style={{ textAlign:"left", font:"inherit", cursor:"pointer", background:on ? T.greenL : "#fff", border:`1px solid ${on ? T.moss : T.border}`, borderLeft:`3px solid ${on ? T.moss : T.border}`, borderRadius:10, padding:"12px 14px", display:"block", width:"100%" }}>
        <div style={{ fontSize:11, letterSpacing:"0.1em", textTransform:"uppercase", color:T.fgS, marginBottom:5 }}>{label}</div>
        <div style={{ fontSize:14.5, color:T.fg, lineHeight:1.5 }}>{optText}</div>
      </button>
    );
  };
  const ownOn = st?.source === "own";

  return (
    <div style={cardStyle({ borderTop:`4px solid ${T.amber}` })}>
      <div style={cardLblStyle()}>Your strategic vision statement</div>
      <p style={{ fontSize:13.5, color:T.fgM, lineHeight:1.6, marginTop:0 }}>One sentence, built from your own words, that opens the document. Choose an option or write your own, then approve it.</p>

      {missing.length > 0 ? (
        <>
          <Flag type="warn">To build your statement we still need: {missing.map(m => m.what).join(", ")}.</Flag>
          <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
            {missing.map(m => <button key={m.what} type="button" onClick={() => goTo(m.stage)} style={{ ...btnStyle("outline"), fontSize:12, padding:"6px 14px" }}>{m.what} →</button>)}
          </div>
        </>
      ) : (
        <>
          <div style={{ display:"grid", gap:10, marginBottom:12 }}>
            {templateStatements(inp).map(o => optCard(`t-${o.emphasis}`, o.emphasis, o.emphasis, "template", o.text))}
            {aiOptions.map(o => optCard(`a-${o.emphasis}`, `AI-smoothed · ${o.emphasis}`, o.emphasis, "ai", o.text))}
            <button type="button" onClick={() => setVis({ statement:{ text:st?.source === "own" ? text : "", emphasis:null, source:"own", approved:false, approvedDate:null } })} aria-pressed={ownOn} style={{ textAlign:"left", font:"inherit", cursor:"pointer", background:ownOn ? T.greenL : "#fff", border:`1px solid ${ownOn ? T.moss : T.border}`, borderRadius:10, padding:"12px 14px" }}>
              <div style={{ fontSize:11, letterSpacing:"0.1em", textTransform:"uppercase", color:T.fgS }}>Write my own</div>
            </button>
          </div>
          <div style={{ display:"flex", alignItems:"center", gap:12, flexWrap:"wrap", marginBottom:12 }}>
            <button type="button" onClick={polish} disabled={aiBusy} style={{ ...btnStyle("outline"), fontSize:12, padding:"6px 14px", opacity:aiBusy ? 0.6 : 1 }}>{aiBusy ? "Smoothing…" : "Smooth the wording (AI)"}</button>
            {aiNote && <span style={{ fontSize:12.5, color:T.fgM }}>{aiNote}</span>}
          </div>

          {st && (
            <>
              <label style={{ ...labelStyle, marginBottom:0 }}>Your statement (edit freely)
                <LegacyVoiceField><textarea value={text} onChange={e => edit(e.target.value)} style={inputStyle({ minHeight:84, marginTop:6, fontSize:15, lineHeight:1.6 })} /></LegacyVoiceField>
              </label>
              <div style={{ fontSize:12, marginTop:5, marginBottom:10, color:wc > MAX_STATEMENT_WORDS ? T.red : T.fgS }}>{wc} / {MAX_STATEMENT_WORDS} words</div>
              {errors.map((m, i) => <Flag key={`e${i}`} type="danger">{m}</Flag>)}
              {warnings.map((m, i) => <Flag key={`w${i}`} type="warn">{m}</Flag>)}
              <label style={{ display:"flex", alignItems:"center", gap:8, fontSize:13.5, color:T.fgM, cursor:errors.length || !text.trim() ? "not-allowed" : "pointer", marginTop:6 }}>
                <input type="checkbox" checked={!!st.approved && errors.length === 0} disabled={errors.length > 0 || !text.trim()} onChange={e => approve(e.target.checked)} />
                Approve this statement
              </label>
            </>
          )}
        </>
      )}
    </div>
  );
}

// Real file downloads of the document. The PDF and Word libraries load on click.
const VIS_DOC_COLORS = { navy:T.navy, moss:T.moss, gold:T.amber, fg:T.fg, muted:T.fgS, border:T.border, red:T.red };
function VisDownloads({ vis, profile }) {
  const [scope, setScope] = useState({ pdf:"shareable", docx:"shareable" });
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const run = async (fmt) => {
    setBusy(fmt); setErr("");
    try {
      const mod = await import("./vision-download.js");
      const model = mod.buildDocModel({ vis, profile, sections:VIS_PLAN_SECTIONS, mode:scope[fmt], verdictOf:visVerdictOf });
      await (fmt === "pdf" ? mod.downloadPdf : mod.downloadDocx)(model, VIS_DOC_COLORS);
    } catch (e) {
      console.error("[mfp] vision download failed", e);
      setErr("The file could not be built. Please try again.");
    } finally { setBusy(""); }
  };
  const group = (fmt, label) => (
    <div style={{ display:"flex", gap:8, alignItems:"center", flexWrap:"wrap" }}>
      <select aria-label={`${label} version`} value={scope[fmt]} onChange={e => setScope(s => ({ ...s, [fmt]:e.target.value }))} style={inputStyle({ width:"auto", padding:"6px 10px", fontSize:12.5 })}>
        <option value="shareable">Shareable (approved only)</option>
        <option value="full">Full (private)</option>
      </select>
      <button type="button" onClick={() => run(fmt)} disabled={!!busy} style={{ ...btnStyle("outline"), fontSize:12, padding:"6px 14px", opacity:busy ? 0.6 : 1 }}>{busy === fmt ? "Building…" : `Download ${label}`}</button>
    </div>
  );
  return (
    <div style={{ marginBottom:18 }}>
      <div style={{ display:"flex", gap:20, flexWrap:"wrap" }}>{group("pdf", "PDF")}{group("docx", "Word")}</div>
      {err && <div style={{ marginTop:8 }}><Flag type="danger">{err}</Flag></div>}
    </div>
  );
}

// ── Vision 9 — The document ─────────────────────────────────────────────────
// Renders ONLY approved sections. Everything diagnostic stays in the working
// record: demoted claims, person-dependent advantages, cost-test answers and the
// who-holds-this ratings never appear here. Publishing a document that names a
// key-person risk to the team is the failure mode this split exists to prevent.
function VIS8({ vis, setVis, profile, setProfile, goProfile }) {
  const [form, setForm] = useState("full");
  const stmtText = vis.statement?.approved && (vis.statement.text || "").trim() ? vis.statement.text.trim() : "";
  const pub = vis.published || {};
  const approved = vis.approved || {};
  const rules = (vis.rules || []).filter(r => r.statement && r.statement.trim());
  const SECTIONS = VIS_PLAN_SECTIONS;
  const live = SECTIONS.filter(s => approved[s.k] && (pub[s.k]||"").trim());
  const held = SECTIONS.filter(s => !approved[s.k] && (pub[s.k]||"").trim());
  const personDep = (vis.items||[]).filter(i => visVerdictOf(i) === "personal");
  const farmName = (profile||{}).name || (profile||{}).location || "";

  // Short form takes the first sentence of each approved section, plus the rules.
  const firstLine = (t) => {
    const s = String(t||"").split(/\.\s|\n/)[0].trim();
    return s ? s.replace(/\.$/,"") : "";
  };

  if (!live.length) {
    return (
      <div>
        <Head eyebrow={visEyebrow(10)} title="The document" sub="Nothing is approved for the plan yet." />
        <Flag type="warn">Go back to The strategic vision and tick &quot;Approve for the plan&quot; on each section you are ready to share. Only approved sections are assembled here.</Flag>
        {held.length > 0 && (
          <div style={cardStyle()}>
            <div style={cardLblStyle()}>Written but not approved</div>
            <ul style={{ margin:0, paddingLeft:20, fontSize:14, color:T.fgM, lineHeight:1.9 }}>
              {held.map(s => <li key={s.k}>{s.label}</li>)}
            </ul>
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      <Head eyebrow={visEyebrow(10)} title="The document" sub="Your approved sections, assembled automatically into a strategic vision you can share. Sorting notes, trade-offs, and other working material stay in your private record." />

      <VisStatement vis={vis} setVis={setVis} profile={profile} goProfile={goProfile} />

      <div style={{ display:"flex", gap:8, alignItems:"center", borderBottom:`1px solid ${T.border}`, marginBottom:18, flexWrap:"wrap" }}>
        {[["full","Strategic vision"],["short","Short form"]].map(([k,lab]) => {
          const on = form === k;
          return <button key={k} onClick={()=>setForm(k)} style={{ background:"none", border:"none", borderBottom:`2px solid ${on?T.navy:"transparent"}`, padding:"9px 4px", marginBottom:-1, marginRight:14, cursor:"pointer", font:"inherit", fontSize:14, fontWeight:on?600:500, color:on?T.navy:T.fgS }}>{lab}</button>;
        })}
        <button onClick={()=>window.print()} style={{ ...btnStyle("outline"), fontSize:12, padding:"6px 14px", marginLeft:"auto" }}>Print or save as PDF</button>
      </div>
      <VisDownloads vis={vis} profile={profile} />

      {(held.length > 0 || personDep.length > 0) && (
        <Flag type="info">
          Staying in your working record and not in this document:
          {held.length > 0 && ` ${held.length} unapproved ${held.length===1?"section":"sections"}.`}
          {personDep.length > 0 && ` ${personDep.length} person-dependent ${personDep.length===1?"advantage":"advantages"}, because naming a key-person risk in a document handed to the team is rarely what you want.`}
        </Flag>
      )}

      {/* ── THE ONE-PAGER ── */}
      {form === "full" && (
        <div style={cardStyle({ padding:"34px 38px" })}>
          <div style={{ borderBottom:`2px solid ${T.navy}`, paddingBottom:14, marginBottom:22 }}>
            <div style={{ fontSize:10.5, letterSpacing:"0.15em", textTransform:"uppercase", color:T.fgS, marginBottom:5 }}>Strategic vision</div>
            <div style={{ fontSize:23, fontWeight:600, color:T.navy, lineHeight:1.25 }}>{farmName || "Our farm"}</div>
            {vis.reviewCadence && <div style={{ fontSize:12, color:T.fgS, marginTop:5 }}>Next review: {vis.reviewCadence}</div>}
          </div>

          {stmtText && <div style={{ borderLeft:`4px solid ${T.amber}`, paddingLeft:16, marginBottom:26, fontSize:20, fontWeight:600, color:T.navy, lineHeight:1.4 }}>{stmtText}</div>}

          {live.map(s => (
            <div key={s.k} style={{ marginBottom:24 }}>
              <div style={{ fontSize:11, letterSpacing:"0.13em", textTransform:"uppercase", color:T.fgS, marginBottom:9 }}>{s.label}</div>
              {s.k === "wontDo" && rules.length > 0 ? (
                <div>
                  {rules.map(r => (
                    <div key={r.id} style={{ borderLeft:`2px solid ${T.moss}`, paddingLeft:14, marginBottom:13 }}>
                      <div style={{ fontSize:15, color:T.fg, lineHeight:1.55 }}>{r.statement}</div>
                      {(r.owner || r.exception) && (
                        <div style={{ fontSize:12, color:T.fgS, marginTop:4 }}>
                          {r.owner && <span>Applies to {r.owner}</span>}
                          {r.owner && r.exception && <span> · </span>}
                          {r.exception && <span>Exceptions approved by {r.exception}</span>}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize:15.5, color:T.fg, lineHeight:1.7, whiteSpace:"pre-wrap" }}>{pub[s.k]}</div>
              )}
            </div>
          ))}

          <div style={{ borderTop:`1px solid ${T.border}`, paddingTop:14, marginTop:28 }}>
            <p style={{ fontSize:12, color:T.fgS, margin:0, lineHeight:1.6 }}>
              This is how we make decisions. If something we are about to do contradicts what is written here, say so.
              {vis.rolloutDisagree ? ` ${vis.rolloutDisagree}` : ""}
            </p>
          </div>
        </div>
      )}

      {/* ── SHORT FORM ── */}
      {form === "short" && (
        <>
          <div style={cardStyle({ padding:"30px 34px" })}>
            <div style={{ fontSize:10.5, letterSpacing:"0.15em", textTransform:"uppercase", color:T.fgS, marginBottom:16 }}>{farmName || "How we operate"}</div>
            {stmtText && <div style={{ fontSize:19, color:T.navy, fontWeight:600, lineHeight:1.4, marginBottom:18, paddingLeft:14, borderLeft:`3px solid ${T.amber}` }}>{stmtText}</div>}
            {live.filter(s => s.k !== "wontDo").map(s => {
              const line = firstLine(pub[s.k]);
              if (!line) return null;
              return (
                <div key={s.k} style={{ marginBottom:13 }}>
                  <span style={{ fontSize:11.5, color:T.fgS, display:"block", marginBottom:2 }}>{s.label}</span>
                  <span style={{ fontSize:17, color:T.navy, fontWeight:500, lineHeight:1.45 }}>{line}</span>
                </div>
              );
            })}
            {approved.wontDo && rules.length > 0 && (
              <div style={{ marginTop:20, paddingTop:16, borderTop:`1px solid ${T.border}` }}>
                <span style={{ fontSize:11.5, color:T.fgS, display:"block", marginBottom:9 }}>Our operating rules</span>
                {rules.slice(0,4).map(r => (
                  <div key={r.id} style={{ fontSize:15, color:T.fg, lineHeight:1.5, marginBottom:7, paddingLeft:14, borderLeft:`2px solid ${T.moss}` }}>{r.statement}</div>
                ))}
              </div>
            )}
          </div>
          <Flag type="info">Built for a shop wall, the first page of a handbook, or the back of a business card. Each line is the opening sentence of the fuller section, so nothing here contradicts the one-pager.</Flag>
        </>
      )}

      <Flag type="info">Next: the Rollout guide helps you plan how to introduce this plan to family, employees, successors, and advisors, and when to revisit it.</Flag>

      <VisionShare live={live} pub={pub} rules={rules} statement={stmtText || undefined} profile={profile} setProfile={setProfile} />
    </div>
  );
}

// Records the standing Strategic Vision into the farm profile and logs who it was
// shared with. The profile is the farm's home record, so a share lands there
// rather than only in a printed PDF.
const VIS_SHARE_ROLES = ["Banker or lender", "Insurer", "Accountant", "Attorney", "Family member", "Other"];
function VisionShare({ live, pub, rules, statement, profile, setProfile }) {
  const [role, setRole] = useState(VIS_SHARE_ROLES[0]);
  const [customRole, setCustomRole] = useState("");
  const [person, setPerson] = useState("");
  const [saved, setSaved] = useState("");
  const shares = (profile||{}).visionShares || [];
  const label = role === "Other" ? customRole.trim() : role;
  const canShare = !!setProfile && !!label;
  const share = () => {
    if (!canShare) return;
    const when = new Date().toLocaleDateString("en-US", { year:"numeric", month:"short", day:"numeric" });
    const document = { sections: live.map(s => ({ key:s.k, label:s.label, text:(pub[s.k]||"").trim() })), rules: rules.map(r => r.statement.trim()), statement, updated: when };
    const entry = { id:"share-"+Date.now(), role:label, person:person.trim(), date:when };
    setProfile(s => ({ ...s, strategicVision: document, visionShares: [...((s||{}).visionShares||[]), entry] }));
    setSaved(`Saved to the farm profile and recorded as shared with ${person.trim() ? `${person.trim()} (${label})` : label}.`);
    setPerson(""); setCustomRole("");
  };
  return (
    <div style={cardStyle({ borderTop:`4px solid ${T.blue}` })}>
      <div style={cardLblStyle()}>Share with my advisor</div>
      <p style={{ fontSize:14, color:T.fgM, lineHeight:1.6, marginTop:0 }}>Sharing saves this Strategic Vision into your farm profile as the standing record and notes who has seen it, so the lender, insurer, or advisor conversation starts from the same page you do. Print or save as PDF above to hand them a copy.</p>
      <div style={{ display:"flex", gap:12, flexWrap:"wrap", alignItems:"flex-end" }}>
        <label style={{ ...labelStyle, flex:"1 1 180px", marginBottom:0 }}>Who are you sharing with?
          <select value={role} onChange={e=>setRole(e.target.value)} style={inputStyle({ marginTop:6 })}>{VIS_SHARE_ROLES.map(r => <option key={r} value={r}>{r}</option>)}</select>
        </label>
        {role === "Other" && <label style={{ ...labelStyle, flex:"1 1 180px", marginBottom:0 }}>Their role<input value={customRole} onChange={e=>setCustomRole(e.target.value)} placeholder="e.g., Landlord, co-op agronomist" style={inputStyle({ marginTop:6 })} /></label>}
        <label style={{ ...labelStyle, flex:"1 1 180px", marginBottom:0 }}>Name (optional)<input value={person} onChange={e=>setPerson(e.target.value)} placeholder="e.g., Mark at Compeer" style={inputStyle({ marginTop:6 })} /></label>
        <button type="button" onClick={share} disabled={!canShare} style={{ ...btnStyle("primary"), opacity:canShare?1:0.5 }}>Save and record share →</button>
      </div>
      {saved && <div style={{ marginTop:12 }}><Flag type="ok">{saved}</Flag></div>}
      {shares.length > 0 && (
        <div style={{ marginTop:16, borderTop:`1px solid ${T.border}`, paddingTop:12 }}>
          <div style={{ fontSize:12, fontWeight:600, color:T.fgM, marginBottom:6 }}>Shared so far</div>
          <ul style={{ margin:0, paddingLeft:20, fontSize:13.5, color:T.fgM, lineHeight:1.8 }}>
            {shares.map(s => <li key={s.id}>{s.person ? `${s.person} · ` : ""}{s.role} · {s.date}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
}


// ══════════════════════════════════════════════─══════════════════════════─═══
// LOCAL PERSISTENCE — the farm record stays on the farmer's own machine
// ══════════════════════─══─═══════════════════════════════════════════════─═══
// Everything a farmer enters saves to their browser automatically and reloads
// next time. Nothing is transmitted. For this data in particular — succession
// tensions, sweat equity figures, who the operator thinks is not ready — that is
// a feature rather than a limitation, and it is a real answer to a question
// farmers will ask.
//
// Export produces a single file they can back up, move to another machine, or
// hand to a lender, an accountant, a facilitator, or the next generation.

const MFP_STORE_KEY = "mfp-farm-record-v1";
const MFP_SCHEMA = 1;

const storageAvailable = () => {
  try {
    const k = "__mfp_probe__";
    window.localStorage.setItem(k, "1");
    window.localStorage.removeItem(k);
    return true;
  } catch (e) { return false; }
};

const buildRecord = (s) => ({
  schema: MFP_SCHEMA,
  savedAt: new Date().toISOString(),
  module: s.module,
  profile: s.profile, fa: s.fa, rd: s.rd, risk: s.risk, leg: s.leg, vis: s.vis, ts: s.ts, ae: s.ae,
});

// ownerId ties this browser's copy to the account that wrote it, so the next
// person to sign in on a shared computer never inherits it.
const saveRecord = (s, ownerId = null) => {
  try {
    window.localStorage.setItem(MFP_STORE_KEY, JSON.stringify({ ...buildRecord(s), ownerId }));
    return { ok:true };
  } catch (e) {
    // Quota is the realistic failure here, not a missing API.
    return { ok:false, reason: e && e.name === "QuotaExceededError" ? "full" : "blocked" };
  }
};

const loadRecord = () => {
  try {
    const raw = window.localStorage.getItem(MFP_STORE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (!p || typeof p !== "object") return null;
    if (p.schema !== MFP_SCHEMA) return { ...p, _schemaMismatch:true };
    return p;
  } catch (e) { return null; }
};

const clearRecord = () => { try { window.localStorage.removeItem(MFP_STORE_KEY); } catch(e){} };

// Anonymous id that namespaces uploaded documents for this browser's record
// until the operation signs in. Survives clearRecord so documents stay findable.
const MFP_RECORD_ID_KEY = "mfp.recordId";
const recordId = () => {
  try {
    let id = window.localStorage.getItem(MFP_RECORD_ID_KEY);
    if (!id) {
      id = (window.crypto?.randomUUID ? window.crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`);
      window.localStorage.setItem(MFP_RECORD_ID_KEY, id);
    }
    return id;
  } catch (e) { return `session-${Date.now().toString(36)}`; }
};

const FA_DEFAULT = { stage:1, accounting:{}, enterprises:[], goals:{}, wholeFarm:{}, ratioVals:{}, s3vals:{}, s4bench:{}, s5:{}, actionChecked:{}, records:null };
const RD_DEFAULT = { stage:1, data:{} };
const RISK_DEFAULT = { stage:1, answers:{} };
const LEG_DEFAULT = { stage:1, data:{}, succ:{}, role:"senior" };
const VIS_DEFAULT = { stage:1, items:[], rules:[], holders:{}, published:{}, approved:{}, statement:null };

// Records saved before a module's stage list changed can point past the last
// stage (FA went from 7 stages to 6), which would leave the page with nothing
// to render. Clamp every stage and fill in any fields older records lack.
const clampStage = (n, total) => {
  const v = Math.round(Number(n));
  return Number.isFinite(v) ? Math.min(Math.max(v, 1), total) : 1;
};
const mergeModule = (saved, defaults, total) => {
  const base = saved && typeof saved === "object" ? saved : {};
  const merged = { ...defaults, ...base };
  for (const k of Object.keys(defaults)) {
    if (Array.isArray(defaults[k]) && !Array.isArray(merged[k])) merged[k] = defaults[k];
    else if (defaults[k] && typeof defaults[k] === "object" && !Array.isArray(defaults[k]) && (typeof merged[k] !== "object" || merged[k] === null || Array.isArray(merged[k]))) merged[k] = defaults[k];
  }
  merged.stage = clampStage(merged.stage, total);
  return merged;
};
const KNOWN_MODULES = ["profile", "vision", "eagle-eye", "fa", "rd", "legacy", "risk", "ts", "ae"];
const normalizeRecord = (rec) => {
  const r = rec && typeof rec === "object" ? rec : {};
  const legRole = r.leg?.role === "successor" ? "successor" : "senior";
  return {
    ...r,
    profile: r.profile && typeof r.profile === "object" ? r.profile : {},
    fa: mergeModule(r.fa, FA_DEFAULT, FA_STAGES.length),
    rd: mergeModule(r.rd, RD_DEFAULT, RD_STAGES.length),
    risk: mergeModule(r.risk, RISK_DEFAULT, RISK_STAGES.length),
    leg: mergeModule(r.leg, LEG_DEFAULT, (legRole === "successor" ? SUCC_STAGES : LEG_STAGES).length),
    vis: mergeModule(r.vis, VIS_DEFAULT, VIS_STAGES.length),
    ts: mergeModule(r.ts, TS_DEFAULT, TS_STAGES.length),
    ae: mergeModule(r.ae, AE_DEFAULT, AE_STAGES.length),
    module: KNOWN_MODULES.includes(r.module) ? r.module : undefined,
  };
};

// Validates an imported file before it is allowed to replace anything.
const validateRecord = (p) => {
  if (!p || typeof p !== "object") return "That file is not a readable farm record.";
  if (typeof p.schema !== "number") return "That file is missing its version marker, so it is probably not an MFP record.";
  if (p.schema > MFP_SCHEMA) return "That record was saved by a newer version of MFP than this one. Update first, then import.";
  const known = ["profile","fa","rd","risk","leg","vis","ts","ae"];
  if (!known.some(k => p[k] && typeof p[k] === "object")) return "That record has no module data in it.";
  return null;
};

// Accepts a Maximum Farm Potential profile export without requiring the two tools
// to share an internal schema. Field aliases keep this first integration test
// useful while the production contract is finalized.
const profileFromMFPExport = (raw) => {
  const source = raw?.profile || raw?.farmProfile || raw?.farm?.profile || raw;
  const value = (...keys) => {
    for (const key of keys) {
      const parts = key.split(".");
      let current = source;
      for (const part of parts) current = current?.[part];
      if (current !== undefined && current !== null && current !== "") return String(current);
    }
    return "";
  };
  const profile = {
    location: value("location", "farmLocation", "address", "farm.location"),
    size: value("size", "farmSize", "acreage", "acres", "land.acres"),
    productionMix: value("productionMix", "production", "commodities", "enterprises", "farmType"),
    ventures: value("ventures", "diversification", "otherIncome", "businesses"),
    grossIncome: value("grossIncome", "revenue", "grossRevenue", "financials.grossIncome", "financial.grossRevenue"),
    nearTerm: value("nearTerm", "nearTermObjectives", "openEnded.nearTermObjectives", "objectives.nearTerm", "goals.shortTerm"),
    longTerm: value("longTerm", "longTermObjectives", "openEnded.longTermObjectives", "objectives.longTerm", "goals.longTerm"),
    coreCompetency: value("coreCompetency", "coreCompetencies", "openEnded.coreCompetencies", "strategy.coreCompetencies"),
    advantage: value("advantage", "competitiveAdvantage", "openEnded.competitiveAdvantage", "strengths", "strategy.advantage"),
    values: value("values", "coreValues", "openEnded.coreValues", "familyValues", "strategy.values"),
    swotStrengths: value("swotStrengths", "swot.strengths", "strengths"),
    swotWeaknesses: value("swotWeaknesses", "swot.weaknesses", "weaknesses"),
    swotOpportunities: value("swotOpportunities", "swot.opportunities", "opportunities"),
    swotThreats: value("swotThreats", "swot.threats", "threats"),
  };
  const populated = Object.fromEntries(Object.entries(profile).filter(([, v]) => v));
  // A valid v1 assessment profile travels with the text fields so every import
  // path picks it up. An invalid one is left out entirely rather than half-loaded.
  if (isMFPProfile(raw) && !validateProfile(raw)) populated.mfpProfile = importProfile(raw).profile;
  return Object.keys(populated).length ? { ...populated, profileImported:true } : null;
};

const profileFromMFPText = (text) => {
  const aliases = {
    location: "location|farm location|address",
    size: "size|farm size|acreage|acres",
    productionMix: "production mix|production|commodities|enterprises|farm type",
    ventures: "ventures|diversification|other income|businesses",
    grossIncome: "gross income|revenue|gross revenue",
    nearTerm: "near-term objectives|near term objectives|short-term goals|short term goals",
    longTerm: "long-term objectives|long term objectives|long-term goals|long term goals",
    coreCompetency: "core competencies|core competency",
    advantage: "competitive advantage|advantage|strengths",
    values: "core values|family values|values",
    swotStrengths: "swot strengths",
    swotWeaknesses: "swot weaknesses",
    swotOpportunities: "swot opportunities",
    swotThreats: "swot threats",
  };
  const profile = {};
  for (const [field, pattern] of Object.entries(aliases)) {
    const match = String(text).match(new RegExp(`(?:^|\\n)\\s*(?:${pattern})\\s*[:—-]\\s*(.+)`, "im"));
    if (match?.[1]?.trim()) profile[field] = match[1].trim();
  }
  return Object.keys(profile).length ? { ...profile, profileImported:true } : null;
};

const downloadRecord = (s, label) => {
  const rec = buildRecord(s);
  const stamp = new Date().toISOString().slice(0,10);
  const safe = String(label||"farm").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,40) || "farm";
  const blob = new Blob([JSON.stringify(rec, null, 2)], { type:"application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `mfp-${safe}-${stamp}.json`;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(()=>URL.revokeObjectURL(url), 1000);
};

const relTime = (iso) => {
  if (!iso) return "";
  const secs = Math.floor((Date.now() - new Date(iso).getTime())/1000);
  if (secs < 5) return "just now";
  if (secs < 60) return `${secs}s ago`;
  if (secs < 3600) return `${Math.floor(secs/60)}m ago`;
  if (secs < 86400) return `${Math.floor(secs/3600)}h ago`;
  return new Date(iso).toLocaleDateString();
};

// Header control: save state, export, import, and start over.
function DataControls({ state, savedAt, storageOk, signedIn, onImport, onImportProfile, onClear }) {
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState("");
  const [profileStatus, setProfileStatus] = useState("");
  const [profileImportOpen, setProfileImportOpen] = useState(false);
  const [profileJson, setProfileJson] = useState("");
  const fileRef = useRef(null);
  const profileFileRef = useRef(null);

  useEffect(() => {
    const openImport = () => { setErr(""); setProfileStatus(""); setProfileImportOpen(true); };
    window.addEventListener("mfp:open-profile-import", openImport);
    return () => window.removeEventListener("mfp:open-profile-import", openImport);
  }, []);

  const pick = () => { setErr(""); fileRef.current && fileRef.current.click(); };
  const pickProfile = () => { setErr(""); setProfileStatus(""); setProfileImportOpen(true); };
  const importProfileJson = (text) => {
    let parsed = null;
    try { parsed = JSON.parse(text); }
    catch (x) { setErr("That profile file could not be read as JSON."); return; }
    const { fields: profile, error } = readMFPProfileFile(parsed);
    if (error) { setErr(error); return; }
    const isAssessment = !!profile.mfpProfile;
    if (!window.confirm(isAssessment
      ? "Import this MFP assessment profile? It replaces any assessment profile already loaded; metric overrides are recomputed from your current module data. Your module answers stay intact."
      : "Import this Maximum Farm Potential profile? Matching profile fields will be replaced; your module answers will stay intact.")) return;
    onImportProfile(profile);
    setProfileStatus(isAssessment ? "Assessment profile imported, 46 questions in 12 blocks" : `${Object.keys(profile).length} profile fields imported`);
    setProfileJson("");
    setProfileImportOpen(false);
    setOpen(false);
  };
  const handleProfileFile = (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    setErr("");
    const reader = new FileReader();
    reader.onload = () => importProfileJson(reader.result);
    reader.onerror = () => setErr("That profile file could not be read as JSON.");
    reader.readAsText(f);
  };
  const handleFile = (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      let parsed = null;
      try { parsed = JSON.parse(reader.result); }
      catch (x) { setErr("That file could not be read as JSON."); return; }
      const bad = validateRecord(parsed);
      if (bad) { setErr(bad); return; }
      const when = parsed.savedAt ? new Date(parsed.savedAt).toLocaleString() : "an unknown date";
      if (!window.confirm(`Load the record saved ${when}?\n\nThis replaces everything currently entered.`)) return;
      onImport(parsed); setErr(""); setOpen(false);
    };
    reader.onerror = () => setErr("That file could not be read.");
    reader.readAsText(f);
  };

  return (
    <div style={{ position:"relative" }}>
      {profileImportOpen && (
        <div role="dialog" aria-modal="true" aria-labelledby="mfp-import-title" style={{ position:"fixed", inset:0, zIndex:100, background:"rgba(14,28,57,.42)", display:"flex", alignItems:"center", justifyContent:"center", padding:20 }}>
          <div style={{ width:"min(560px, 100%)", background:"#fff", borderRadius:12, boxShadow:"0 18px 60px rgba(14,28,57,.28)", padding:24 }}>
            <div style={{ display:"flex", justifyContent:"space-between", gap:16, alignItems:"flex-start" }}>
              <div>
                <div style={eyebrowStyle}>Maximum Farm Potential</div>
                <h2 id="mfp-import-title" style={{ ...h1Style, fontSize:20 }}>Import your farm profile</h2>
                <p style={{ ...subStyle, marginBottom:16 }}>Choose a JSON profile export from Maximum Farm Potential, or paste the JSON below. Your existing module answers will stay intact.</p>
              </div>
              <button type="button" aria-label="Close import dialog" onClick={() => setProfileImportOpen(false)} style={{ ...btnStyle("ghost"), padding:"4px 9px", fontSize:18, lineHeight:1 }}>×</button>
            </div>
  <label style={{ display:"block", border:`1px dashed ${T.blue}`, borderRadius:6, padding:"12px 14px", marginBottom:12, background:T.blueL, color:T.blue, cursor:"pointer", fontSize:13, fontWeight:600, textAlign:"center" }}>
  Choose Maximum Farm Potential JSON file
  <input ref={profileFileRef} type="file" accept=".json,application/json" onChange={handleProfileFile} style={{ display:"block", width:"100%", marginTop:8, fontSize:12, fontWeight:400, color:T.fg, cursor:"pointer" }} />
  </label>
  <textarea aria-label="Paste Maximum Farm Potential JSON" value={profileJson} onChange={(e) => setProfileJson(e.target.value)} placeholder={'Paste the exported JSON here'} style={{ ...inputStyle(), minHeight:150, resize:"vertical", fontFamily:"ui-monospace, SFMono-Regular, Menlo, monospace", fontSize:12 }} />
            {err && <div style={{ marginTop:10 }}><Flag type="danger">{err}</Flag></div>}
            <div style={{ display:"flex", justifyContent:"flex-end", gap:8, marginTop:14 }}>
              <button type="button" onClick={() => setProfileImportOpen(false)} style={btnStyle("ghost")}>Cancel</button>
              <button type="button" disabled={!profileJson.trim()} onClick={() => importProfileJson(profileJson)} style={{ ...btnStyle("primary"), opacity: profileJson.trim() ? 1 : .5, cursor: profileJson.trim() ? "pointer" : "not-allowed" }}>Import pasted profile</button>
            </div>
          </div>
        </div>
      )}
      <div style={{ display:"flex", alignItems:"center", gap:8 }}>
        <button onClick={pickProfile} style={{ ...btnStyle("outline"), padding:"6px 12px", fontSize:12, whiteSpace:"nowrap" }}>
          Import MFP profile
        </button>
        <button onClick={()=>setOpen(o=>!o)} title={storageOk ? (savedAt ? `Saved ${relTime(savedAt)}` : "Not saved yet") : "Not saving"} style={{ background:"none", border:`1px solid ${T.border}`, borderRadius:5, padding:"6px 12px", cursor:"pointer", font:"inherit", fontSize:12, color:T.fgM, display:"flex", alignItems:"center", gap:7, whiteSpace:"nowrap" }}>
          {storageOk ? "Save options" : "Not saving"}
        </button>
      </div>
      {open && (
        <>
          <div onClick={()=>setOpen(false)} style={{ position:"fixed", inset:0, zIndex:40 }} />
          <div style={{ position:"absolute", right:0, top:"calc(100% + 6px)", width:310, background:"#fff", border:`1px solid ${T.border}`, borderRadius:9, boxShadow:"0 6px 24px rgba(14,28,57,.12)", padding:14, zIndex:41 }}>
            <div style={{ fontSize:10.5, letterSpacing:"0.13em", textTransform:"uppercase", color:T.fgS, marginBottom:9 }}>Your farm record</div>
            {storageOk ? (
              <p style={{ fontSize:12.5, color:T.fgM, margin:"0 0 12px", lineHeight:1.55 }}>
                {signedIn
                  ? "Saved on this computer and to your account as you work, so it follows you to any computer you sign in on."
                  : "Saved on this computer as you work. Sign in to also keep it in your account and use it from another computer."}
              </p>
            ) : (
              <div style={{ marginBottom:12 }}><Flag type="warn">This browser is blocking local storage, which usually means private browsing. Your work will be lost on refresh. Export before you close the tab.</Flag></div>
            )}
            <button onClick={()=>{ downloadRecord(state, (state.profile||{}).location); setOpen(false); }} style={{ ...btnStyle("primary"), width:"100%", marginBottom:8 }}>Export to a file</button>
            <button onClick={pick} style={{ ...btnStyle("outline"), width:"100%", marginBottom:8 }}>Import a file</button>
            <button onClick={pickProfile} style={{ ...btnStyle("outline"), width:"100%", marginBottom:8 }}>Import Maximum Farm Potential profile</button>
            <input ref={fileRef} type="file" accept=".json,application/json" onChange={handleFile} style={{ display:"none" }} />
                      {profileStatus && <div style={{ marginBottom:8 }}><Flag type="ok">{profileStatus}. Your Legacy, Financial Analysis, and Revenue Diversification modules can now use the imported profile.</Flag></div>}
            {err && <div style={{ marginBottom:8 }}><Flag type="danger">{err}</Flag></div>}
            <button onClick={()=>{ if (window.confirm("Clear everything on this computer and start over?\n\nExport first if you want a copy.")) { onClear(); setOpen(false); } }}
              style={{ ...btnStyle("ghost"), width:"100%" }}>Start over</button>
            <p style={{ fontSize:11, color:T.fgS, margin:"11px 0 0", lineHeight:1.5 }}>
              The exported file is the whole record. Back it up, move it to another computer, or hand it to your lender, accountant, or facilitator.
            </p>
          </div>
        </>
      )}
    </div>
  );
}

// ═══════════════════─═══════─════════════════════════════════════════════════─
// ROOT APP
// ��════════════════════════════════════════════─════════════════���════════════─═
// Generic farm SWOT, pre-populated so the quadrants open with a real starting point
// rather than four empty boxes. Every line is editable and meant to be replaced with
// the operation's own read once the conversation gets specific.
const GENERIC_FARM_SWOT = {
  swotStrengths: "Owned land base and established equity position. Multi-generational operating knowledge and a known local reputation. Long-standing relationships with buyers, lenders, and suppliers. Equipment and infrastructure already in place and paid down.",
  swotWeaknesses: "Income concentrated in a small number of commodities and buyers. Records kept for tax filing rather than management decisions. No documented succession or transition plan. Limited visibility into cost and margin at the enterprise level.",
  swotOpportunities: "Underused equipment, storage, and labor capacity across the season. Local and regional demand for direct-marketed or value-added product. Conservation and energy programs that pay for practices already underway. Adjacent ventures that use existing assets without buying land.",
  swotThreats: "Margin compression as supply chain concentration continues. Input cost and interest rate volatility. Weather variability and more frequent extreme events. An aging operator base and thin local labor availability.",
};


// Generic strategy and values, seeded alongside the SWOT so the glance view opens
// with a coherent operating picture rather than empty fields.
const GENERIC_FARM_STRATEGY = {
  location: "Midwest corn belt, mixed county",
  size: "1,100 acres owned and rented",
  productionMix: "Corn and soybean rotation with a small cow-calf herd on marginal ground",
  ventures: "Custom planting and harvest for two neighbors, on-farm grain storage",
  grossIncome: "920000",
  nearTerm: "Complete a written succession plan. Get enterprise-level cost visibility in place before the next operating loan renewal. Hold gross margin steady through the current input cost cycle.",
  longTerm: "Transition ownership and management to the next generation on agreed terms. Add a second meaningful income stream that does not move with commodity price. Grow the land base slowly, and only where it adjoins existing ground.",
  advantage: "Long-standing local relationships that surface land and business opportunities before they are publicly listed, paired with a reputation for doing what was agreed.",
  values: "Leave the operation stronger than it was received. Keep the family involved in the decisions that matter. Farm in a way the next generation can be proud of and the ground can sustain.",
};

// Illustrative whole-farm financials, seeded so the four health categories compute
// on first load. Replaced the moment a real operation enters its own numbers.
const GENERIC_FARM_FINANCIALS = {
  gross:"920000", opex:"690000", inputs:"310000", rent:"145000", depr:"78000",
  interest:"52000", acres:"1100", principal:"40000",
  currentAssets:"480000", currentLiab:"190000",
  beginAssets:"2850000", beginLiab:"1240000", endAssets:"2960000", endLiab:"1195000",
  livingWithdrawals:"68000", incomeTaxes:"34000",
};
configureRecords({ generic: GENERIC_FARM_FINANCIALS, convReady, nfiOf: (f) => faRatiosOf(f).nfi });

const VisionInlineVisual = ({ stageLabel }) => <div style={{ margin:"4px 0 26px", borderRadius:16, overflow:"hidden", border:`1px solid ${T.div}`, background:T.bgAlt }}><img src="/strategic-vision-roadmap.png" alt="View from a family office window over a diversified farm enterprise with crops, livestock, trucking, a farm store, and construction yard" style={{ display:"block", width:"100%", height:"auto", aspectRatio:"6 / 1", maxHeight:240, objectFit:"cover", objectPosition:"center 58%" }} /><div style={{ display:"flex", justifyContent:"space-between", gap:10, padding:"10px 14px", color:T.fgS, fontSize:11.5 }}><span>{stageLabel}</span><span style={{ color:T.green, fontWeight:700 }}>Vision in progress</span></div></div>;

// A module app always opens on its own module; the hub honors ?module= links
// from the module apps and otherwise resumes where the record left off.
const LINKED_MODULE = requestedModule(KNOWN_MODULES);
const START_MODULE = HOME_MODULE || LINKED_MODULE || "vision";

export default function App() {
  const [module, setModuleState] = useState(START_MODULE);
  const [profile, setProfile] = useState({ ...GENERIC_FARM_SWOT, ...GENERIC_FARM_STRATEGY });
  // Persistence. `restored` gates the autosave so the initial empty state can
  // never overwrite a saved record before the load has finished.
  const [restored, setRestored] = useState(false);
  const [savedAt, setSavedAt] = useState(null);
  const [storageOk] = useState(() => storageAvailable());
  const [schemaWarn, setSchemaWarn] = useState(false);
  const [fa, setFARaw] = useState({ stage:1, accounting:{}, enterprises:[], goals:{}, wholeFarm:{}, ratioVals:{}, s3vals:{ ...GENERIC_FARM_FINANCIALS }, s4bench:{}, s5:{}, actionChecked:{} });
  // Tracks the furthest stage reached, and only for farms that already have a records object.
  const setFA = useCallback((update) => setFARaw(prev => {
    const next = typeof update === "function" ? update(prev) : update;
    return next && next.records && (next.stage || 0) > (next.records.reachedStage || 0)
      ? { ...next, records:{ ...next.records, reachedStage:next.stage } }
      : next;
  }), []);
  const [rd, setRD] = useState({ stage:1, data:{} });
  const [risk, setRisk] = useState({ stage:1, answers:{} });
  const [ts, setTs] = useState(TS_DEFAULT);
  const [ae, setAe] = useState(AE_DEFAULT);
  const [leg, setLeg] = useState({ stage:1, data:{}, succ:{}, role:"senior" });
  const [vis, setVisState] = useState({ stage:1, items:[], rules:[], holders:{}, published:{}, approved:{} });
  const setVis = (patch) => setVisState(s => ({ ...s, ...(typeof patch === "function" ? patch(s) : patch) }));
  // One Adoption and Efficiency reading shared by the screen, its contract and Risk Ready.
  const adoptionInputs = useMemo(() => {
    const team = resolveTeam(ts, profile);
    const financial = financialContract(fa, { totalStages: FA_STAGES.length });
    return {
      profile, financial,
      efficiency: aeEfficiencyOf(fa, rd.data),
      vision: visionContract(vis, { totalStages: VIS_STAGES.length, verdictOf: visVerdictOf }),
      team: teamContract(team, { totalStages: TS_STAGES.length, tracks: trackScores(team) }),
    };
  }, [ts, profile, fa, rd, vis]);
  const adoptionView = useMemo(() => adoptionState(ae, adoptionInputs), [ae, adoptionInputs]);
  const { data: session, isPending: sessionPending } = useSession();
  const accountId = session?.user?.id || null;
  // The account record is loaded once per sign-in before anything is pushed,
  // so a fresh browser can never overwrite work saved from another computer.
  const [accountReadyFor, setAccountReadyFor] = useState(null);
  const [syncState, setSyncState] = useState("idle");
  const [entitlements, setEntitlements] = useState([]);
  // Lives in App because FADocuments is declared inside App and remounts on every render,
  // which would otherwise wipe the busy flag and any upload error the moment the record saves.
  const [faUpload, setFaUpload] = useState({ uploading:false, errors:[] });

  // Modules deployed as their own app are opened at their address. Legacy only
  // leaves once it is unlocked, so the unlock panel can still be shown here.
  const setModule = (next) => {
    const leaveFor = next === "legacy" && !owns(entitlements, "legacy") && !HOME_MODULE ? null : externalUrlFor(next);
    if (leaveFor) { window.location.assign(leaveFor); return; }
    setModuleState(next);
  };

  // Restore the local record first, then prefer a signed-in server record when available.
  useEffect(() => {
    if (!storageOk) { setRestored(true); return; }
    const rec = loadRecord();
    if (rec) {
      if (rec._schemaMismatch) setSchemaWarn(true);
      applyRecord(rec);
      if (rec.savedAt) setSavedAt(rec.savedAt);
    }
    setRestored(true);
  }, []);

  // On sign-in, the account copy wins when it is newer than this browser's own
  // copy. A copy written by a different account is never kept or uploaded.
  useEffect(() => {
    if (!restored || sessionPending) return;
    resetFarmSyncCache();
    const local = loadRecord();
    if (!accountId) {
      setAccountReadyFor(null);
      setEntitlements([]);
      // Signing out (or an expired session) must not leave the account's farm data on a shared computer.
      if (local?.ownerId) resetAll();
      return;
    }
    const localIsOwn = !!local && (!local.ownerId || local.ownerId === accountId);
    if (local && !localIsOwn) resetAll();
    let canceled = false;
    Promise.all([loadSavedWork(), loadFarm()]).then(([serverRecord, farmData]) => {
      if (canceled) return;
      const localSavedAt = localIsOwn ? local.savedAt : null;
      if (serverRecord && (!localSavedAt || new Date(serverRecord.savedAt) > new Date(localSavedAt))) {
        applyRecord(serverRecord);
        if (serverRecord.savedAt) setSavedAt(serverRecord.savedAt);
      }
      setEntitlements(farmData?.entitlements || []);
      setAccountReadyFor(accountId);
    });
    return () => { canceled = true; };
  }, [restored, sessionPending, accountId]);

  // Autosave, debounced so it does not write on every keystroke.
  useEffect(() => {
    // Hold off until the session and account record have settled, so this
    // browser's copy is never stamped with the wrong owner.
    if (!restored || sessionPending || (accountId && accountReadyFor !== accountId)) return;
    const t = setTimeout(async () => {
      const record = { module, profile, fa, rd, risk, leg, vis, ts, ae };
      if (storageOk) {
        const r = saveRecord(record, accountId);
        if (r.ok) setSavedAt(new Date().toISOString());
      }
      if (!accountId) return;
      const outputs = {
        vision: visionContract(vis, { totalStages: VIS_STAGES.length, verdictOf: visVerdictOf }),
        financial: financialContract(fa, { totalStages: FA_STAGES.length }),
        team: (() => { const team = resolveTeam(ts, profile); return teamContract(team, { totalStages: TS_STAGES.length, tracks: trackScores(team) }); })(),
        adoption: adoptionContract(adoptionView.ae, { totalStages: AE_STAGES.length, results: adoptionView.results }),
      };
      const unlockedOutputs = Object.fromEntries(Object.entries(outputs).filter(([product]) => hasAccess(entitlements, product)));
      setSyncState("saving");
      const [recordOk, contractsOk] = await Promise.all([
        syncSavedWork({ ...buildRecord(record), savedAt: new Date().toISOString() }, profile.location || "Farm record"),
        syncFarmContracts({ accountId, profile: profileContract(profile), outputs: unlockedOutputs }),
      ]);
      setSyncState(recordOk && contractsOk ? "saved" : "error");
    }, 800);
    return () => clearTimeout(t);
  }, [restored, storageOk, sessionPending, accountId, accountReadyFor, entitlements, module, profile, fa, rd, risk, leg, vis, ts, ae, adoptionView]);

  const applyRecord = (raw) => {
    const rec = normalizeRecord(raw);
    setProfile(rec.profile);
    setFA(rec.fa);
    setRD(rec.rd);
    setRisk(rec.risk);
    setTs(rec.ts);
    setAe(rec.ae);
    setLeg(rec.leg);
    setVisState(rec.vis ? { ...rec.vis, stage:Math.min(rec.vis.stage || 1, VIS_STAGES.length) } : rec.vis);
    if (rec.module && !HOME_MODULE && !LINKED_MODULE && !externalUrlFor(rec.module)) setModuleState(rec.module);
  };

  const resetAll = () => {
    clearRecord();
    applyRecord({});
    setModuleState(HOME_MODULE || "vision");
    setSavedAt(null);
  };
  const setSucc = (patch) => setLeg(s => ({ ...s, succ:{ ...(s.succ||{}), ...patch } }));
  const setLegRole = (r) => setLeg(s => ({ ...s, role:r, stage:1 }));
  // Risk Ready keeps its own step state inside `risk.plan`; the shell only needs its progress.
  const teamForRisk = useMemo(() => { const team = resolveTeam(ts, profile); return teamContract(team, { totalStages: TS_STAGES.length, tracks: trackScores(team) }); }, [ts, profile]);
  const adoptionForRisk = useMemo(() => adoptionContract(adoptionView.ae, { totalStages: AE_STAGES.length, results: adoptionView.results }).data, [adoptionView]);
  const riskProg = useMemo(() => planProgress(resolvePlan(risk, profile, fa, teamForRisk, adoptionForRisk)), [risk, profile, fa, teamForRisk, adoptionForRisk]);

  const setRData = (fn) => setRD(s => ({ ...s, data: fn(s.data||{}) }));
  const goFA = (n) => { setModule("fa"); setFA(s => ({ ...s, stage:n, records: s.records ? { ...s.records, returnTo:null, focus:null } : s.records })); };
  const goRecords = () => { setModule("fa"); setFA(s => openRecords(s, recordsNextStep(s)?.id || null)); };
  const goRD = (n) => { setModule("rd"); setRD(s => ({ ...s, stage:n })); };
  const goRisk = (n) => { setModule("risk"); setRisk(s => ({ ...s, stage:n })); };
  const goLegacy = (n) => { setModule("legacy"); setLeg(s => ({ ...s, stage:n })); };
  const goTeam = (n) => { setModule("ts"); setTs(s => ({ ...s, stage:n })); };
  const goAdoption = (n) => { setModule("ae"); setAe(s => ({ ...s, stage:n })); };
  const setOwnersThreshold = (v) => setTs(s => ({ ...s, thresholds:{ ...(s.thresholds||{}), ownersThreshold:String(v) } }));
  const goVision = (n) => { setModule("vision"); setVisState(s => ({ ...s, stage:n })); };
  const setLegData = (patch) => setLeg(s => ({ ...s, data:{ ...(s.data||{}), ...patch } }));

  const isFA = module === "fa", isRD = module === "rd", isRisk = module === "risk", isProfile = module === "profile", isLeg = module === "legacy", isVis = module === "vision", isEagleEye = module === "eagle-eye", isTs = module === "ts", isAe = module === "ae";
  const tsTotal = TS_STAGES.length;
  const aeTotal = AE_STAGES.length;
  const aeStage = Math.min(Math.max(1, ae.stage || 1), aeTotal);
  const aePct = Math.round(aeStage / aeTotal * 100);
  const faTotal = FA_STAGES.length, rdTotal = RD_STAGES.length, riskTotal = RISK_STAGES.length;
  const visTotal = VIS_STAGES.length;
  const legRole = leg.role || "senior";
  const legStageDefs = legRole === "successor" ? SUCC_STAGES : LEG_STAGES;
  const legTotal = legStageDefs.length;
  const tsStage = Math.min(Math.max(1, ts.stage || 1), tsTotal);
  const tsPct = Math.round(tsStage / tsTotal * 100);
  const stage = isAe ? aeStage : isTs ? tsStage : isFA ? fa.stage : isRD ? rd.stage : isLeg ? leg.stage : isVis ? vis.stage : riskProg.step + 1;
  const total = isAe ? aeTotal : isTs ? tsTotal : isFA ? faTotal : isRD ? rdTotal : isLeg ? legTotal : isVis ? visTotal : riskTotal;
  const stageDefs = isAe ? AE_STAGES : isTs ? TS_STAGES : isFA ? FA_STAGES : isRD ? RD_STAGES : isLeg ? legStageDefs : isVis ? VIS_STAGES : RISK_STAGES;
  const faPct = Math.round(Math.min(fa.stage,faTotal)/faTotal*100);
  const rdPct = Math.round(Math.min(rd.stage,rdTotal)/rdTotal*100);
  const riskPct = riskProg.pct;
  const PROFILE_FIELDS = ["location","size","productionMix","ventures","grossIncome","nearTerm","longTerm","coreCompetency","advantage","values","swotStrengths","swotWeaknesses","swotOpportunities","swotThreats"];
  const profilePct = Math.round((PROFILE_FIELDS.filter(f=>(profile[f]||"").trim()).length / PROFILE_FIELDS.length) * 100);
  const legPct = Math.round(Math.min(leg.stage,legTotal)/legTotal*100);
  const visPct = Math.round(Math.min(vis.stage,visTotal)/visTotal*100);
  const pct = isAe ? aePct : isTs ? tsPct : isFA ? faPct : isRD ? rdPct : isLeg ? legPct : isVis ? visPct : riskPct;
  // Dev and preview only, signed out: Revenue Diversification opens without finishing the two
  // foundation modules (the farm profile and financials already hold generic data). Nothing is
  // written to the saved record, and production builds keep the real gate.
  const previewUnlock = import.meta.env.DEV && !accountId;
  const rdUnlocked = previewUnlock || (vis.stage >= visTotal && fa.stage >= faTotal);
  const PRODUCT_OF_MODULE = { fa:"financial", rd:"revenue", risk:"risk", legacy:"legacy", "eagle-eye":"eagle-eye", ts:"team", ae:"adoption" };
  const isLocked = (product) => !hasAccess(entitlements, product);
  const moduleProduct = PRODUCT_OF_MODULE[module];
  const moduleLocked = !!moduleProduct && isLocked(moduleProduct);
  const lockTag = (product) => FREE_ACCESS && PRODUCTS[product] && !owns(entitlements, product)
    ? <span title="Free for a limited time" style={{ marginLeft:6, fontSize:9.5, fontWeight:700, letterSpacing:"0.08em", textTransform:"uppercase", color:T.dgreen, background:T.greenL, borderRadius:4, padding:"1px 5px", verticalAlign:"middle" }}>Free</span>
    : isLocked(product) ? <span style={{ marginLeft:6, fontSize:9.5, fontWeight:700, letterSpacing:"0.08em", textTransform:"uppercase", color:T.amberT, background:T.amberL, borderRadius:4, padding:"1px 5px", verticalAlign:"middle" }}>Locked</span> : null;

  // Empty string means the stage can advance; otherwise it is the reason shown beside the Next button.
  const advanceBlock = useMemo(() => {
    if (isFA && fa.stage===2 && recordsGateActive(fa)) return "Finish the records check to continue.";
    if (isRD) {
      if (!rdUnlocked) return "Finish Strategic Vision and Financial Analysis first.";
      if (!(rd.data.baseline||{}).revTier) return "Choose a revenue tier to continue.";
    }
    return "";
  }, [isRD, rd, rdUnlocked, isFA, fa]);
  const canAdvance = advanceBlock === "";

  const faScore = faScoreOf(fa);
  const faTier = faTierOf(fa);
  const faSumEnt = [...new Set(fa.enterprises)].map(e=>ENT[e]&&ENT[e].label).filter(Boolean).join(", ") || "No enterprise selected";

  const chips = isAe ? [{ label:`Score ${adoptionView.score.total.toFixed(1)} / 5` }, { label:`${{ full:"Full", preliminary:"Preliminary", qualitative:"Qualitative" }[adoptionView.path]} path` }]
    : isTs ? (() => { const t = trackScores(resolveTeam(ts, profile)); return [{ label:`Structure ${t.structure} / 5` }, { label:`Workforce ${t.workforce} / 5` }]; })()
    : isFA ? fa.enterprises.map(e => ({ label: ENT[e]?ENT[e].label:e }))
    : isRD ? (rd.data.selectedOpps||[]).slice(0,3).map(id => { const o=OPPS.find(x=>x.id===id); return { label:o?o.label:id }; })
    : isVis ? [{ label: visStats(vis).tested > 0 ? `${visStats(vis).real} ${visStats(vis).real===1?"advantage":"advantages"} · ${visStats(vis).tableStakes} ${visStats(vis).tableStakes===1?"competency":"competencies"}` : `${visStats(vis).total} claims` }]
    : isLeg ? (legRole === "successor"
        ? [{ label:`${mirrorProgress(leg).suc} of ${mirrorProgress(leg).total} answered` }]
        : legRole === "compare"
        ? [{ label: compareUnlocked(leg) ? "unlocked" : "locked" }]
        : [{ label: READINESS_TIERS[legacyTier(leg)].label }])
    : [{ label:`${riskProg.done} of ${riskProg.total} steps done` }];

  let backLabel = "← Back"; let backDisabled = (isRisk && risk.stage===1) || (isLeg && leg.stage===1) || (isVis && vis.stage===1);
  const onBack = () => { if (isAe) { if (aeStage>1) goAdoption(aeStage-1); else setModule("profile"); return; } if (isTs) { if (tsStage>1) goTeam(tsStage-1); else setModule("profile"); return; } if (isVis) { if (vis.stage>1) goVision(vis.stage-1); else setModule("profile"); } else if (isFA) { if (fa.stage===5 && ratioPageIndex(fa)>0) setFA(s => ({ ...s, ratioPage:RATIO_PAGES[ratioPageIndex(s)-1].key })); else if (fa.stage===6) setFA(s => ({ ...s, stage:5, ratioPage:RATIO_PAGES[RATIO_PAGES.length-1].key })); else if (fa.stage>1) goFA(fa.stage-1); else goVision(visTotal); } else if (isRD) { if (rd.stage>1) goRD(rd.stage-1); else goFA(FA_STAGES.length); } else if (isLeg) { if (leg.stage>1) goLegacy(leg.stage-1); else goRD(rdTotal); } else if (isRisk) { if (risk.stage>1) goRisk(risk.stage-1); else goLegacy(legTotal); } };
  if (isVis && vis.stage===1) backLabel = "← Start";
  if (isFA && fa.stage===1) backLabel = "← Strategic Vision";
  if (isRD && rd.stage===1) backLabel = "← Financial Analysis";
  if (isRisk && risk.stage===1) backLabel = "← Revenue Diversification";
  if (isLeg && leg.stage===1) backLabel = "← Farm Risk";

  let nextLabel = "Continue →";
  const onNext = () => {
    if (!canAdvance) return;
    if (isAe) { if (aeStage<aeTotal) goAdoption(aeStage+1); else setModule("profile"); return; }
    if (isTs) { if (tsStage<tsTotal) goTeam(tsStage+1); else setModule("profile"); return; }
    if (isVis) { if (vis.stage<visTotal) goVision(vis.stage+1); else goFA(1); }
    else if (isFA) {
      if (recordsViewOpen(fa)) { setFA(s => closeRecords(s)); if (typeof window!=="undefined") window.scrollTo({ top:0, behavior:"smooth" }); }
      else if (fa.stage===5 && ratioPageIndex(fa)<RATIO_PAGES.length-1) { setFA(s => ({ ...s, ratioPage:RATIO_PAGES[ratioPageIndex(s)+1].key })); if (typeof window!=="undefined") window.scrollTo({ top:0, behavior:"smooth" }); }
      else if (fa.stage<faTotal) goFA(fa.stage+1); else goRD(1);
    }
else if (isRD) { if (rd.stage<rdTotal) goRD(rd.stage+1); else goLegacy(1); }
  else if (isLeg) { if (leg.stage<legTotal) goLegacy(leg.stage+1); else goRisk(1); }
  else if (isRisk) { if (risk.stage<riskTotal) goRisk(risk.stage+1); else setRisk(s=>({...s,stage:1})); }
  };
  if (isVis && vis.stage===visTotal) nextLabel = "Financial Analysis →";
  if (isFA && fa.stage===faTotal) nextLabel = "Revenue Diversification →";
  if (isRD && rd.stage===rdTotal) nextLabel = "Legacy →";
  if (isLeg && leg.stage===legTotal) nextLabel = "Risk Ready →";
  if (isRisk && risk.stage===riskTotal) nextLabel = "Start over ↺";
  if (isTs && tsStage===1) backLabel = "← Farm Profile";
  if (isTs && tsStage===1) nextLabel = "Start →";
  if (isTs && tsStage===tsTotal) nextLabel = "Farm Profile →";
  if (isAe && aeStage===1) backLabel = "← Farm Profile";
  if (isAe && aeStage===1) nextLabel = "Start →";
  if (isAe && aeStage===aeTotal) nextLabel = "Farm Profile →";

  function FADocuments({ fa, setFA }) {
    const docs = fa.documents || [];
    const { uploading, errors: uploadErrors } = faUpload;
    const setUploading = busy => setFaUpload(u => ({ ...u, uploading:busy }));
    const setUploadErrors = errors => setFaUpload(u => ({ ...u, errors }));
    const uploadOne = uploadFaDocument;
    const isCsv = file => /\.csv$/i.test(file.name) || /csv/i.test(file.type || "");
    const describeImport = ({ summary, filled, ratioFilled, balance }) => {
      if (balance) {
        const sn = balance.twoColumn ? balance.end : balance.single;
        const bits = [sn?.totalAssets ? `assets $${Math.round(sn.totalAssets).toLocaleString()}` : null, sn?.totalLiab ? `liabilities $${Math.round(sn.totalLiab).toLocaleString()}` : null].filter(Boolean).join(", ");
        return `Read as a balance sheet${balance.twoColumn ? " with beginning and end-of-year columns" : ""} (${bits || "totals not found"}). Open the Ratio deep dive to review it and confirm before it is used.`;
      }
      if (!summary.amountCol) return `Stored. No figures recognized: columns found were ${summary.headers.length ? summary.headers.map(h => `“${h}”`).join(", ") : "empty"}.`;
      const kind = summary.layout === "budget" ? "budget" : "transaction export";
      const totals = summary.layout === "budget" ? `income $${Math.round(summary.inflow).toLocaleString()}, expenses $${Math.round(summary.outflow).toLocaleString()}` : `in $${Math.round(summary.inflow).toLocaleString()}, out $${Math.round(summary.outflow).toLocaleString()}`;
      const target = filled.includes("annualIncome") || filled.includes("annualExpenses") ? "Annual operating budget and working capital filled in Stage 4." : filled.length ? "Working capital filled in Stage 4." : "Stage 4 already had hand-entered figures, so nothing was overwritten; use the buttons there to replace them.";
      const ratio = ratioFilled?.length ? ` ${ratioFilled.length} financial inputs filled in the Ratio deep dive.` : "";
      return `Read as a ${kind} (${totals}). ${target}${ratio}`;
    };
    // CSVs are read in the browser as well as stored, so a budget or bank export dropped here
    // populates Stage 4 even if the storage call fails.
    const addDocs = async (files, input) => {
      const selected = Array.from(files || []); if (!selected.length) return;
      setUploading(true); setUploadErrors([]);
      const parsed = await Promise.all(selected.map(async file => isCsv(file) ? readFinancialCsv(await file.text().catch(() => ""), file.name) : null));
      const results = await Promise.all(selected.map(uploadOne));
      const errors = results.map((r, i) => r.error ? (parsed[i] && !parsed[i].error ? `${r.error} The figures were still read into Stage 4.` : r.error) : null).filter(Boolean);
      setFA(s => {
        let state = s; const docs = [];
        results.forEach((r, i) => {
          const tx = parsed[i];
          let status = r.doc?.status;
          if (tx) {
            if (tx.error) status = `Stored. ${tx.error}`;
            else { const absorbed = absorbCsvIntoFA(state, tx); state = absorbed.state; status = describeImport(absorbed); }
          }
          if (r.doc) docs.push({ ...r.doc, status });
        });
        return docs.length ? { ...state, documents:[...(state.documents||[]), ...docs] } : state;
      });
      setUploadErrors(errors);
      setUploading(false);
      if (input) input.value = "";
    };
    const remove = id => setFA(s => ({ ...s, documents:(s.documents||[]).filter(doc=>doc.id!==id) }));
    const needed = recordItems(fa).filter(it => it.id !== "budget");
    const missingCount = needed.filter(it => it.status !== "verified").length;
    const neededCard = <div style={cardStyle({ borderTop:`4px solid ${missingCount ? T.amber || T.blue : T.green}` })}>
      <div style={cardLblStyle()}>What your ratios need</div>
      <p style={{ color:T.fgM, fontSize:13.5, lineHeight:1.6, marginTop:0 }}>{missingCount ? `${missingCount} of ${needed.length} items are still missing or unconfirmed. Your ratio scorecard and peer comparison can only be as complete as these documents, so add what you have below.` : "Everything your ratios need has been supplied. You can replace any of it below if you get newer documents."}</p>
      <div style={{ display:"grid", gap:10 }}>{needed.map(it => { const ok = it.status === "verified"; return <div key={it.id} style={{ border:`1px solid ${T.border}`, borderRadius:8, padding:"12px 14px", background:ok ? T.greenL : T.bgAlt }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline", gap:10, flexWrap:"wrap" }}><strong style={{ color:T.navy, fontSize:13.5 }}>{it.full}</strong><span style={{ fontSize:11, fontWeight:700, textTransform:"uppercase", letterSpacing:".05em", color:ok ? T.green : T.red }}>{ok ? "Provided" : it.chip}</span></div>
        <div style={{ marginTop:4, fontSize:12.5, color:T.fgM, lineHeight:1.55 }}>{it.why}</div>
        {!ok && <div style={{ marginTop:6, fontSize:12, color:T.fgS }}>Upload it below as a CSV or PDF, or <button type="button" onClick={() => setFA(s => openRecords(s, it.id))} style={{ background:"none", border:0, padding:0, color:T.blue, textDecoration:"underline", cursor:"pointer", font:"inherit" }}>open Records to see where to get it</button>.</div>}
      </div>; })}</div>
    </div>;
    return <div><Head eyebrow="Financial Analysis · Stage 4" title="Documents needed for your ratios" sub="See exactly which documents are still missing, and add them here so your scorecard has real figures behind it." />{neededCard}{fa.returnTo && <div style={{ ...cardStyle({ borderTop:`4px solid ${T.blue}` }), display:"flex", justifyContent:"space-between", alignItems:"center", gap:12, flexWrap:"wrap" }}><span style={{ fontSize:13, color:T.fgM }}>Upload your statements here, then go back to the Ratio deep dive where you left off. They will be read there for you to review.</span><button type="button" onClick={()=>setFA(s=>({ ...s, stage:s.returnTo.stage }))} style={btnStyle("primary")}>Back to the Ratio deep dive →</button></div>}<div style={cardStyle({ borderTop:`4px solid ${T.blue}` })}><div style={cardLblStyle()}>Choose files to review</div><p style={{ color:T.fgM, fontSize:13.5, lineHeight:1.6, marginTop:0 }}>Upload statements, enterprise reports, tax summaries, budgets, or CSV exports. PDF, CSV, XLS, XLSX, and common image files up to {MAX_DOC_MB} MB each are supported.</p><input type="file" multiple accept=".pdf,.csv,.xls,.xlsx,.png,.jpg,.jpeg" onChange={e=>addDocs(e.target.files, e.target)} disabled={uploading} style={{ width:"100%", padding:16, border:`1px dashed ${T.blue}`, borderRadius:8, background:T.blueL }} /><div style={{ marginTop:10, color:T.fgS, fontSize:12 }}>{uploading?"Storing documents securely…":"Documents are stored privately and remain associated with this analysis."}</div>{uploadErrors.length>0 && <div style={{ marginTop:12 }}><Flag type="warn"><strong>Not stored.</strong>{uploadErrors.map((m,i)=><div key={i} style={{ marginTop:4 }}>{m}</div>)}</Flag></div>}</div>{docs.length===0?<div style={cardStyle({ background:T.bgAlt })}><div style={{ color:T.fgM, fontSize:13.5 }}>No documents uploaded yet. You can continue with estimates, or add the records you trust most.</div></div>:<div style={cardStyle()}><div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}><div style={cardLblStyle()}>Documents in this analysis</div><span style={{ fontSize:12, color:T.fgS }}>{docs.length} file{docs.length===1?"":"s"}</span></div>{docs.map(doc=><div key={doc.id} style={{ display:"flex", justifyContent:"space-between", gap:12, alignItems:"center", padding:"11px 0", borderBottom:`1px solid ${T.div}` }}><div><strong style={{ color:T.navy, fontSize:13 }}>{doc.name}</strong><div style={{ color:T.fgS, fontSize:12, marginTop:3 }}>{doc.type} · {Math.max(1,Math.round(doc.size/1024))} KB · {doc.status}</div></div><button type="button" onClick={()=>remove(doc.id)} style={btnStyle("ghost")}>Remove</button></div>)}</div>}<div style={cardStyle({ background:T.blueL, borderColor:"#c8d9e8" })}><strong>Review before using</strong><p style={{ margin:"5px 0 0", color:T.fgM, fontSize:13, lineHeight:1.5 }}>A document can be accurate and still use a different period, allocation method, or accounting basis. The next steps keep source and assumption visible.</p></div></div>;
  }
  function FABudget({ fa, setFA }) {
    const [budgetTab, setBudgetTab] = useState("annual");
    const [annualBasis, setAnnualBasis] = useState("cash");
    const b=fa.budget||{}; const sources=b.sources||{};
    // A hand edit owns the field again: drop the "from import" marker for that key.
    const set=(key,value)=>setFA(s=>{ const cur=s.budget||{}; const nextSources={...(cur.sources||{})}; delete nextSources[key]; return {...s,budget:{...cur,[key]:value,sources:nextSources}}; });
    const n=k=>Number(b[k])||0;
    // Money out becomes committed bills, money in becomes expected receipts. Applied on
    // import only where the field is still empty; the buttons replace on purpose.
    const applyImport=(summary, keys, s, fileName)=>applyImportToBudget(s, summary, keys, fileName);
    const importCSV=e=>{ const file=e.target.files?.[0]; e.target.value=""; if(!file) return; const reader=new FileReader();
      const saveBudgetFile=(info)=>setFA(s=>({...s,budget:{...(s.budget||{}),annualFile:info}}));
      reader.onload=()=>{ const tx=readFinancialCsv(reader.result, file.name); const summary=summarizeTransactions(tx);
        if(tx.error){ saveBudgetFile({name:file.name,error:tx.error,importedAt:tx.importedAt}); return; }
        if(summary.layout!=="budget"){ saveBudgetFile({name:file.name,error:summary.amountCol?"This looks like a bank or transaction export, not a budget. Upload it in Document upload instead, or choose a budget with line items and a Total or monthly columns.":"We could not find a money column in this file. A budget needs line items down the side and a Total, Budget or Annual column, or one column per month.",importedAt:tx.importedAt}); return; }
        setFA(s=>{ const withTotals=applyImportToBudget(s,summary,["annualIncome","annualExpenses"],file.name); const applied=applyToS3(withTotals,budgetToS3(summary.lines),`budget:${file.name}`); return {...applied.state,budget:{...applied.state.budget,annualFile:{name:file.name,importedAt:tx.importedAt,income:summary.inflow,expenses:summary.outflow,lineCount:summary.lines.length}}}; }); };
      reader.onerror=()=>saveBudgetFile({name:file.name,error:"That file could not be read.",importedAt:new Date().toISOString()}); reader.readAsText(file); };
    const txSummary=summarizeTransactions(fa.transactions);
    const budgetFile=b.annualFile||null; const hasBudgetUpload=!!(budgetFile && !budgetFile.error && Array.isArray(b.annualLines) && b.annualLines.length);
    const useImport=(keys)=>setFA(s=>applyImport(txSummary,keys,s,fa.transactions?.name));
    const hasAnnual=String(b.annualIncome||"").trim()!==""||String(b.annualExpenses||"").trim()!=="";
    const annualIncome=hasAnnual?n("annualIncome"):n("receipts");
    const annualExpenses=hasAnnual?n("annualExpenses"):n("committed")+n("debt");
    const annualLines=Array.isArray(b.annualLines)?b.annualLines:[]; const available=n("cash")+n("line")-n("committed")-n("debt"); const gap=Math.max(0,-available); const fields=[["cash","Cash available today","0"],["line","Available operating line","0"],["committed","Committed bills and inputs","0"],["debt","Debt service due before next receipts","0"],["receipts","Expected receipts before next major payment","0"]];
    const annualRows = [["Revenue", annualIncome], ["Operating expenses", annualExpenses], ["Net operating cash", annualIncome-annualExpenses]];
    const accrualRows = [["Revenue earned", annualIncome], ["Expenses incurred", annualExpenses], ["Net farm income", annualIncome-annualExpenses]];
    return <div><Head eyebrow="Financial Analysis · Stage 7" title="Budgeting and working capital" sub="Separate profit from timing: what arrives, what is committed, and what remains available." showFinancialVisual={false} /><div style={{ display:"flex", gap:8, flexWrap:"wrap", borderBottom:`1px solid ${T.border}`, marginBottom:20 }}><button type="button" onClick={()=>setBudgetTab("annual")} style={{ ...btnStyle(budgetTab==="annual"?"primary":"outline"), borderRadius:8, marginBottom:8 }}>Annual operating budget</button><button type="button" onClick={()=>setBudgetTab("working")} style={{ ...btnStyle(budgetTab==="working"?"primary":"outline"), borderRadius:8, marginBottom:8 }}>Working capital</button></div><div style={{ display:budgetTab==="annual"?"block":"none" }}><div style={cardStyle({ borderTop:`4px solid ${T.green}` })}><div style={cardLblStyle()}>{hasBudgetUpload?"Operating budget on file":"Bring in your operating budget"}</div>{hasBudgetUpload ? <p style={{ color:T.fgM, fontSize:13, lineHeight:1.5, marginTop:0 }}><b>{budgetFile.name}</b> is on file and saved with your farm record. Choose a new CSV below to replace it.</p> : <p style={{ color:T.fgM, fontSize:13, lineHeight:1.5, marginTop:0 }}>Upload the budget as CSV: line items down the side with a Total, Budget or Annual column, or one column per month. Income and expenses can be separate sections, a Type column, or just the line-item names.</p>}{hasBudgetUpload && <div style={{ fontSize:12, fontWeight:700, color:T.navy, marginBottom:6 }}>Replace with a new upload</div>}<input type="file" accept=".csv,text/csv" onChange={importCSV} style={{ width:"100%", padding:14, border:`1px dashed ${T.green}`, borderRadius:8, background:T.greenL }} />{budgetFile?.error ? <div style={{ marginTop:12 }}><Flag type="warn"><strong>{budgetFile.name}</strong>: {budgetFile.error}</Flag></div> : hasBudgetUpload ? <div style={{ marginTop:10, fontSize:12.5, color:T.fgM }}>Read <b>{budgetFile.name}</b> as a budget: income <b style={{ color:T.green }}>${Math.round(budgetFile.income??n("annualIncome")).toLocaleString()}</b>, expenses <b style={{ color:T.red }}>${Math.round(budgetFile.expenses??n("annualExpenses")).toLocaleString()}</b>, {budgetFile.lineCount??b.annualLines.length} line items. Totals are filled in below.</div> : <div style={{ marginTop:10, color:T.fgS, fontSize:12 }}>No budget imported yet.</div>}</div><div style={cardStyle({ borderTop:`4px solid ${T.blue}` })}><div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:12, flexWrap:"wrap" }}><div><div style={cardLblStyle()}>Annual operating budget</div><p style={{ margin:"4px 0 0", color:T.fgM, fontSize:13, lineHeight:1.5 }}>Plan the year in the same cash and accrual views used by Legacy Acres.</p></div><div style={{ display:"flex", gap:6 }}><button type="button" onClick={()=>setAnnualBasis("cash")} style={btnStyle(annualBasis==="cash"?"primary":"outline")}>Cash view</button><button type="button" onClick={()=>setAnnualBasis("accrual")} style={btnStyle(annualBasis==="accrual"?"primary":"outline")}>Accrual view</button></div></div><div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(210px,1fr))", gap:12, marginTop:18 }}>{(annualBasis==="cash"?annualRows:accrualRows).map(([label,value],i)=><div key={label} style={{ padding:16, borderRadius:10, background:i===2?T.greenL:T.bgAlt, border:`1px solid ${i===2?T.green:T.border}` }}><div style={{ fontSize:11, color:T.fgS, textTransform:"uppercase", letterSpacing:".06em", fontWeight:700 }}>{label}</div><div style={{ marginTop:8, fontSize:25, color:i===2?T.green:T.navy, fontWeight:800 }}>${value.toLocaleString()}</div><div style={{ marginTop:5, fontSize:12, color:T.fgS }}>{annualBasis==="cash"?"Timing based on money received and paid":"Economic activity earned or incurred during the year"}</div></div>)}</div>{!hasAnnual && <div style={{ marginTop:12, fontSize:12.5, color:T.fgS, fontStyle:"italic" }}>Showing working-capital figures as a stand-in. Import a budget CSV or enter annual totals below to see the year.</div>}<div style={{ marginTop:18, padding:14, background:T.blueL, borderRadius:10, color:T.fgM, fontSize:13, lineHeight:1.55 }}><strong>{annualBasis==="cash"?"Cash view:" : "Accrual view:"}</strong> {annualBasis==="cash"?"Shows liquidity and when receipts and payments move through the operation.":"Shows the operating result after matching revenue and expenses to the period they belong to, regardless of payment timing."}</div></div>
      <div style={cardStyle()}><div style={cardLblStyle()}>Annual totals</div><div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))", gap:12 }}>{[["annualIncome","Annual income (revenue)"],["annualExpenses","Annual operating expenses"]].map(([key,label])=><label key={key} style={labelStyle}>{label}{sources[key]==="import" && <span style={{ marginLeft:6, fontSize:10.5, fontWeight:700, color:T.green, textTransform:"uppercase", letterSpacing:".04em" }}>From import</span>}<input type="number" min="0" step="1000" placeholder="0" value={b[key]||""} onChange={e=>set(key,e.target.value)} style={inputStyle(sources[key]==="import"?{ borderColor:T.green, background:T.greenL }:undefined)} /></label>)}</div>{b.annualSource && annualLines.length>0 && <div style={{ marginTop:16 }}><div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline", gap:10, flexWrap:"wrap" }}><div style={{ fontSize:12.5, fontWeight:700, color:T.navy }}>Line items from {b.annualSource}</div><span style={{ fontSize:11.5, color:T.fgS }}>{annualLines.length} lines · subtotal rows skipped</span></div><div style={{ marginTop:8, maxHeight:320, overflowY:"auto", border:`1px solid ${T.border}`, borderRadius:8 }}>{["in","out"].map(dir=>{ const rows=annualLines.filter(l=>l.dir===dir); if(!rows.length) return null; return <div key={dir}><div style={{ padding:"7px 12px", fontSize:11, fontWeight:700, textTransform:"uppercase", letterSpacing:".06em", color:dir==="in"?T.green:T.red, background:T.bgAlt }}>{dir==="in"?"Income":"Expenses"}</div>{rows.map((l,i)=><div key={i} style={{ display:"flex", justifyContent:"space-between", gap:12, padding:"7px 12px", borderTop:`1px solid ${T.div}`, fontSize:12.5 }}><span style={{ color:T.fg, minWidth:0, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{l.label}</span><span style={{ fontVariantNumeric:"tabular-nums", color:T.navy, fontWeight:600, flexShrink:0 }}>${Math.round(l.amount).toLocaleString()}</span></div>)}</div>; })}</div></div>}</div></div><div style={{ display:budgetTab==="working"?"block":"none" }}><img src="/financial-analysis-dashboard.png" alt="Financial analysis dashboard connecting cash flow, budgets, working capital, and benchmarking" style={{ width:"100%", maxHeight:140, objectFit:"cover", borderRadius:16, marginBottom:22, opacity:.85 }} /><div style={cardStyle({ borderTop:`4px solid ${T.green}` })}><div style={cardLblStyle()}>Import ongoing transactions</div><p style={{ color:T.fgM, fontSize:13, lineHeight:1.5, marginTop:0 }}>Bring in a bank or accounting CSV to support the budget and working-capital view. The imported rows stay available in this analysis session.</p><input type="file" accept=".csv,text/csv" onChange={importCSV} style={{ width:"100%", padding:14, border:`1px dashed ${T.green}`, borderRadius:8, background:T.greenL }} />{fa.transactions?.error ? <div style={{ marginTop:12 }}><Flag type="warn"><strong>{fa.transactions.name}</strong>: {fa.transactions.error}</Flag></div> : fa.transactions?.rows?.length ? <div style={{ marginTop:10 }}><div style={{ color:T.green, fontSize:12, fontWeight:600 }}>{fa.transactions.name} · {fa.transactions.rows.length} rows imported{txSummary.span ? ` · ${txSummary.span}` : ""}</div>{txSummary.amountCol ? <div style={{ display:"flex", gap:18, flexWrap:"wrap", marginTop:8, fontSize:12.5, color:T.fgM }}><span>{txSummary.layout==="budget"?"Budgeted income":"Money in"} <b style={{ color:T.green }}>${Math.round(txSummary.inflow).toLocaleString()}</b></span><span>{txSummary.layout==="budget"?"Budgeted expenses":"Money out"} <b style={{ color:T.red }}>${Math.round(txSummary.outflow).toLocaleString()}</b></span><span>Net <b style={{ color:T.navy }}>{txSummary.net<0?"-":""}${Math.abs(Math.round(txSummary.net)).toLocaleString()}</b></span><span style={{ color:T.fgS }}>{txSummary.layout==="budget"?`read as a budget, line items by “${txSummary.amountCol}”`:`from the “${txSummary.amountCol}” column`}</span></div> : <div style={{ marginTop:6, fontSize:12, color:T.fgS }}>Could not tell which column holds the money. Bank exports need an Amount or Debit/Credit column; budgets need a Total, Budget or Annual column, or one column per month. Columns found: {txSummary.headers.length ? txSummary.headers.map(h=>`“${h}”`).join(", ") : "none"}.</div>}{txSummary.amountCol && <div style={{ display:"flex", gap:8, flexWrap:"wrap", alignItems:"center", marginTop:10 }}><button type="button" onClick={()=>useImport(["committed"])} style={{ ...btnStyle("outline"), fontSize:12, padding:"6px 12px" }}>{txSummary.layout==="budget"?"Use budgeted expenses as committed bills":"Use money out as committed bills"}</button><button type="button" onClick={()=>useImport(["receipts"])} style={{ ...btnStyle("outline"), fontSize:12, padding:"6px 12px" }}>{txSummary.layout==="budget"?"Use budgeted income as expected receipts":"Use money in as expected receipts"}</button>{txSummary.layout==="budget" && <button type="button" onClick={()=>{ useImport(["annualIncome","annualExpenses"]); setBudgetTab("annual"); }} style={{ ...btnStyle("outline"), fontSize:12, padding:"6px 12px" }}>Use as annual operating budget</button>}<span style={{ fontSize:11.5, color:T.fgS }}>{sources.committed==="import"||sources.receipts==="import" ? "Filled from this file. Editing a field by hand keeps your figure." : "Replaces what is in the field now."}</span></div>}</div> : <div style={{ marginTop:10, color:T.fgS, fontSize:12 }}>No CSV imported yet.</div>}</div><div style={cardStyle()}><div style={cardLblStyle()}>Near-term cash position</div><div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))", gap:12 }}>{fields.map(([key,label,placeholder])=><label key={key} style={labelStyle}>{label}{sources[key]==="import" && <span style={{ marginLeft:6, fontSize:10.5, fontWeight:700, color:T.green, textTransform:"uppercase", letterSpacing:".04em" }}>From import</span>}<input type="number" min="0" step="100" placeholder={placeholder} value={b[key]||""} onChange={e=>set(key,e.target.value)} style={inputStyle(sources[key]==="import"?{ borderColor:T.green, background:T.greenL }:undefined)} /></label>)}</div></div><div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))", gap:14 }}><div style={cardStyle({ borderTop:`4px solid ${available>=0?T.green:T.red}`, marginBottom:0 })}><div style={cardLblStyle()}>Working capital before receipts</div><div style={{ fontSize:30, fontWeight:800, color:available>=0?T.green:T.red }}>{available<0?"-":""}${Math.abs(available).toLocaleString()}</div><div style={{ color:T.fgM, fontSize:13, marginTop:5 }}>{available>=0?"Positive room after committed obligations.":`Potential shortfall of $${gap.toLocaleString()} before the next receipts.`}</div></div><div style={cardStyle({ borderTop:`4px solid ${T.blue}`, marginBottom:0 })}><div style={cardLblStyle()}>Receipts to plan against</div><div style={{ fontSize:30, fontWeight:800, color:T.blue }}>${n("receipts").toLocaleString()}</div><div style={{ color:T.fgM, fontSize:13, marginTop:5 }}>Use confirmed timing where possible; estimates should be labeled.</div></div></div><div style={cardStyle({ background:T.blueL, borderColor:"#c8d9e8" })}><strong>What this is for</strong><p style={{ margin:"5px 0 0", color:T.fgM, fontSize:13, lineHeight:1.5 }}>This is a planning screen, not a borrowing recommendation. It highlights when to ask your accountant, lender, or advisor to review timing, terms, and contingency options.</p></div></div>
</div>
  }
  const FA_BODY = [
  <FAIntro profile={profile} total={faTotal} onStart={()=>goFA(2)} />, <FA0 fa={fa} setFA={setFA} />, <FA1Registry fa={fa} setFA={setFA} />,
  <FADocuments fa={fa} setFA={setFA} />, <FA3 fa={fa} setFA={setFA} />, <FA4 fa={fa} setFA={setFA} />, <FABudget fa={fa} setFA={setFA} />,
  ];
  const recordsUi = { T, cardStyle, cardLblStyle, btnStyle, inputStyle, Flag, Head };
  const faBody = recordsViewOpen(fa) ? <RecordsView fa={fa} setFA={setFA} ui={recordsUi} /> : <>
    {fa.stage >= 4 && fa.stage <= 7 && <RecordsFlag fa={fa} setFA={setFA} ui={recordsUi} />}
    {(fa.stage === 5 || fa.stage === 6) && <ReliabilityChip fa={fa} ui={recordsUi} />}
    {FA_BODY[fa.stage-1]}
  </>;
  const RD_BODY = [
    <RD0 profile={profile} total={rdTotal} onStart={()=>goRD(2)} />, <RD1 rd={rd} setRData={setRData} fa={fa} profile={profile} />, <RD2 rd={rd} setRData={setRData} />, <RD3 rd={rd} setRData={setRData} fa={fa} setFA={setFA} goFA={goFA} />,
    <RD4 rd={rd} setRData={setRData} fa={fa} />, <RD5 rd={rd} setRData={setRData} />, <RDPolicyEnablers rd={rd} setRData={setRData} />,
    <RD6 rd={rd} setRData={setRData} profile={profile} />, <RD7 rd={rd} setRData={setRData} fa={fa} />, <RD8 rd={rd} fa={fa} />,
  ];
  const riskBody = <RiskReadyModule risk={risk} setRisk={setRisk} profile={profile} fa={fa} team={teamForRisk} adoption={adoptionForRisk} />;
  const tsBody = isTs ? (() => {
    const R = faRatiosOf(fa, rd.data);
    const band = R.laborEfficiency === null ? null : peerBand(R.laborEfficiency, "laborEfficiency", R.peerClass);
    const labor = R.hasData && R.laborEfficiency !== null ? {
      value: R.laborEfficiency,
      basis: laborTargetFor(fa).basis,
      peerText: peerBenchText("laborEfficiency", R.peerClass, (x) => `${Number(x).toFixed(1)}%`),
      classLabel: R.peerClass?.label || (R.peerClass?.known ? R.peerClass.key : "row-crop, mid-size, mixed tenure (stand-in)"),
      better: band?.better ?? null,
    } : null;
    return <TeamStructureModule ts={ts} setTs={setTs} profile={profile}
      vision={visionContract(vis, { totalStages: VIS_STAGES.length, verdictOf: visVerdictOf })}
      financial={financialContract(fa, { totalStages: FA_STAGES.length })}
      labor={labor} laborSaving={adoptionForRisk.laborSavingAdoptions}
      ui={{ T, cardStyle, cardLblStyle, btnStyle, inputStyle, Flag, Head }} />;
  })() : null;
  const aeBody = isAe ? <AdoptionEfficiencyModule ae={ae} setAe={setAe} {...adoptionInputs}
    setOwnersThreshold={setOwnersThreshold} goFA={() => goFA(1)}
    ui={{ T, cardStyle, cardLblStyle, btnStyle, inputStyle, Flag, Head }} /> : null;
  const legCompareActive = isLeg && legRole === "compare";
  const LEG_BODY = [
  <LEG0 leg={leg} setLegData={setLegData} />,
  <LEG1 leg={leg} setLegData={setLegData} />, <LEG2 leg={leg} setLegData={setLegData} />,
  <LEG3 leg={leg} setLegData={setLegData} />, <LEG4 leg={leg} setLegData={setLegData} />,
  <LEG5 leg={leg} setLegData={setLegData} />, <LEG6 leg={leg} setLegData={setLegData} fa={fa} />,
  <LEG7 leg={leg} setLegData={setLegData} />, <LEG8 leg={leg} setLegData={setLegData} />,
  <LEG9 leg={leg} setLegData={setLegData} />, <LEG10 leg={leg} setLegData={setLegData} />,
  <LEG11 leg={leg} setLegData={setLegData} />, <LEG12 leg={leg} setLegData={setLegData} profile={profile} />,
  <LEG13 leg={leg} profile={profile} />,
  ];
  const SUCC_BODY = [
    <SUCC1 leg={leg} setSucc={setSucc} />, <SUCC2 leg={leg} setSucc={setSucc} />,
    <SUCC3 leg={leg} setSucc={setSucc} />, <SUCC4 leg={leg} setSucc={setSucc} />,
    <SUCC5 leg={leg} setSucc={setSucc} />, <SUCC6 leg={leg} setSucc={setSucc} />,
  ];
  const legBodyForRole = legRole === "successor" ? SUCC_BODY[stage-1]
    : legRole === "compare" ? <LegCompare leg={leg} setLegData={setLegData} setSucc={setSucc} />
    : LEG_BODY[stage-1];
  const VIS_BODY = [
  <VIS_INTRO profile={profile} onStart={()=>goVision(2)} />,
  <VIS1 vis={vis} setVis={setVis} profile={profile} setProfile={setProfile} goProfile={()=>setModule("eagle-eye")} />,
  <VIS2 vis={vis} setVis={setVis} kind="advantage" />,
  <VIS_VALUES vis={vis} setVis={setVis} profile={profile} />,
  <VIS2 vis={vis} setVis={setVis} kind="value" />,
  <VIS3 vis={vis} setVis={setVis} />, <VIS4 vis={vis} setVis={setVis} />,
    <VIS6 vis={vis} setVis={setVis} />, <VIS7 vis={vis} setVis={setVis} profile={profile} />,
    <VIS8 vis={vis} setVis={setVis} profile={profile} setProfile={setProfile} goProfile={()=>setModule("eagle-eye")} />,
    <VIS_ROLLOUT vis={vis} setVis={setVis} goLegacy={()=>{ setModule("legacy"); setLeg(s=>({...s, role:"compare"})); }} />,
  ];
  const body = isAe ? aeBody : isTs ? tsBody : isFA ? faBody : isRD ? (rdUnlocked ? RD_BODY[stage-1] : <div style={cardStyle({ borderTop:`4px solid ${T.blue}` })}><div style={cardLblStyle()}>Complete the foundation modules first</div><p style={{ color:T.fgM, lineHeight:1.6, marginTop:0 }}>Revenue Diversification uses your Strategic Vision and Financial Analysis results. Complete both modules before starting this flow so multiple farm types, revenue tier, financial health, and SWOT signals are grounded in your farm&apos;s work.</p><div style={{ display:"flex", gap:10, flexWrap:"wrap" }}><button type="button" onClick={()=>setModule("vision")} style={btnStyle("outline")}>Go to Strategic Vision</button><button type="button" onClick={()=>setModule("fa")} style={btnStyle("primary")}>Go to Financial Analysis</button></div></div>) : isLeg ? <div>{legBodyForRole}</div> : isVis ? VIS_BODY[stage-1] : riskBody;
  const moduleName = isAe ? "Adoption and Efficiency" : isTs ? "Team and Structure" : isVis ? "Strategic Vision" : isFA ? "Financial Analysis" : isLeg ? "Legacy" : isRD ? "Revenue Diversification" : "Risk Ready";
  const moduleSupport = isAe
    ? "Review what the farm already adopted, then run every new investment through two questions: does it pay, and can the farm carry it."
    : isTs
    ? "Who is here, who decides what, and who does the work in three years. Plain words, your people, and amounts you agree on."
    : isVis
    ? "Start with what you want this farm to make possible. We will work from your reality, not a textbook answer."
    : isFA
      ? (stage <= 3 ? "First we build the intake together, one question at a time. Your answers determine what the numbers can and cannot tell us." : stage <= 6 ? "Use the scorecard to compare performance and understand which ratios deserve attention." : "Use your records to build an ongoing view of cash flow, accrual adjustments, budgets, and actuals.")
      : isRD
        ? "New income only helps if it fits your people, equipment, market, and appetite for more complexity. We will test the fit before chasing an idea."
        : isRisk
          ? "Risk is not a failure to eliminate. It is the weather, markets, health, people, and surprises you plan around so one hard season does not decide everything."
          : "Legacy is about people and a workable handoff, not just assets. We will make room for difficult conversations and practical next steps.";
  const flowLabels = isFA ? ["Books","Enterprises","Records","Ratios","Benchmarking","Budget"] : [];
  const stageVisual = flowLabels.length ? <div aria-label={`${moduleName} progress map`} style={{ display:"flex", alignItems:"center", gap:0, marginBottom:26, padding:"14px 18px", background:T.bgAlt, borderRadius:16, border:`1px solid ${T.div}`, overflowX:"auto" }}>{flowLabels.map((label,i)=>{ const n=Math.min(i+1, total); const [from,to]=(flowLabels.length===6 && total===7 ? [[1,1],[2,3],[4,4],[5,5],[6,6],[7,7]][i] : null) || [n,n]; const active=stage>=from && stage<=to; const done=stage>to; return <Fragment key={label}><div style={{ minWidth:78, display:"flex", flexDirection:"column", alignItems:"center", gap:6, color:active?T.navy:done?T.green:T.fgS }}><div style={{ width:28, height:28, borderRadius:"50%", display:"grid", placeItems:"center", background:active?T.blue:done?T.green:"#fff", color:active||done?"#fff":T.fgS, fontSize:11, fontWeight:800, border:`1px solid ${active?T.blue:done?T.green:T.border}` }}>{done?<IconCheckSm size={12}/>:i+1}</div><span style={{ fontSize:10.5, fontWeight:active?750:550, whiteSpace:"nowrap" }}>{label}</span></div>{i<flowLabels.length-1&&<div style={{ minWidth:18, height:2, background:done?T.green:T.border, marginBottom:22 }} />}</Fragment>})}</div> : null;
  const stageCard = (
  <section className={isRisk ? "mfp-risk-stage" : "mfp-stage-card"} aria-label={isVis ? `${moduleName} step ${visStepIndex(stage)+1} of ${VIS_STEPS.length}` : `${moduleName} question ${stage} of ${total}`}>
  {!isFA && stageVisual}
  {isFA && <div style={{ display:"flex", flexDirection:"column", gap:4, marginBottom:14, paddingBottom:14, borderBottom:`1px solid ${T.div}` }}>
    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:12, flexWrap:"wrap" }}>
      <span style={{ fontSize:11.5, fontWeight:700, letterSpacing:"0.08em", textTransform:"uppercase", color:T.blue }}>Step {stage} of {total}</span>
      <div style={{ display:"flex", gap:6, alignItems:"center" }}><RecordsHelpLink setFA={setFA} ui={recordsUi} />{chips.map((c,i) => (<span key={i} style={{ fontSize:11, fontWeight:600, padding:"3px 10px", borderRadius:999, background:T.greenL, color:"#2F6E28", whiteSpace:"nowrap" }}>{c.label}</span>))}</div>
    </div>
    <h2 style={{ fontSize:26, fontWeight:750, color:T.navy, margin:0, lineHeight:1.2, textWrap:"balance" }}>{stage === 1 ? "Before you start" : stageDefs[stage-1]?.label}</h2>
    <span style={{ fontSize:14, color:T.fgM, lineHeight:1.5 }}>{stage === 1 ? "Why financial analysis matters, and how this module works" : moduleSupport}</span>
  </div>}
  {isVis && <div style={{ display:"flex", flexDirection:"column", gap:4, marginBottom:14, paddingBottom:14, borderBottom:`1px solid ${T.div}` }}>
    <span style={{ fontSize:11.5, fontWeight:700, letterSpacing:"0.08em", textTransform:"uppercase", color:T.blue }}>Step {visStepIndex(stage)+1} of {VIS_STEPS.length}</span>
    <h2 style={{ fontSize:26, fontWeight:750, color:T.navy, margin:0, lineHeight:1.2, textWrap:"balance" }}>{stage === 1 ? "Before you start" : VIS_STEPS[visStepIndex(stage)].label}</h2>
    <span style={{ fontSize:14, color:T.fgM, lineHeight:1.5 }}>{stage === 1 ? "Why a strategic vision matters, and how this module works" : VIS_STEPS[visStepIndex(stage)].sub}</span>
  </div>}
  {false && <div style={{ marginBottom:26, borderRadius:16, overflow:"hidden", border:`1px solid ${T.div}`, background:T.bgAlt }}><img src="/strategic-vision-roadmap.png" alt="Strategic vision roadmap from capabilities and values to a statement, profile, and final document" style={{ display:"block", width:"100%", height:150, objectFit:"cover" }} /><div style={{ display:"flex", justifyContent:"space-between", gap:10, padding:"10px 14px", color:T.fgS, fontSize:11.5 }}><span>Build the next decision-ready layer</span><span style={{ color:T.green, fontWeight:700 }}>Stage {stage} of {total}</span></div></div>}
  {!isVis && !isFA && <div style={{ maxWidth:900, marginBottom:26, color:T.fgS, fontSize:14, lineHeight:1.6 }}>{moduleSupport}</div>}
  {isVis && <VisSequence n={stage} />}
  {body}
  </section>
  );

  const tabBase = { display:"flex", alignItems:"center", gap:11, padding:"8px 14px", borderRadius:8, cursor:"pointer", transition:"all .15s", border:"1.5px solid transparent" };
  const faTabStyle = isFA ? { ...tabBase, order:2, background:T.blueL, border:`1.5px solid ${T.blue}` } : { ...tabBase, order:2, background:"transparent" };
  const rdTabStyle = isRD ? { ...tabBase, order:3, background:T.blueL, border:`1.5px solid ${T.blue}` } : { ...tabBase, order:3, background:"transparent" };
  const riskTabStyle = isRisk ? { ...tabBase, order:5, background:T.blueL, border:`1.5px solid ${T.blue}` } : { ...tabBase, order:5, background:"transparent" };
  const profileTabStyle = isProfile ? { ...tabBase, order:1, background:T.blueL, border:`1.5px solid ${T.blue}` } : { ...tabBase, order:1, background:"transparent" };
  const visTabStyle = isVis ? { ...tabBase, order:0, background:T.blueL, border:`1.5px solid ${T.blue}` } : { ...tabBase, order:0, background:"transparent" };
  const legTabStyle = isLeg ? { ...tabBase, order:4, background:T.blueL, border:`1.5px solid ${T.blue}` } : { ...tabBase, order:4, background:"transparent" };
  const lblOn = { fontSize:14.5, fontWeight:700, color:T.navy, letterSpacing:"0.01em" };
  const lblOff = { ...lblOn, fontWeight:600, color:T.fgS };
  const tabFor = (tabModule, style) => !HOME_MODULE || HOME_MODULE === tabModule ? style : { ...style, display:"none" };

  return (
    <div className="mfp-root mfp-turbotax-flow" style={{ display:"flex", flexDirection:"column", height:"100vh", overflow:"hidden", background:T.bgAlt }}>
      <FontStyles />

      {/* Header */}
      <header className="mfp-flow-header" style={{ background:"#fff", borderBottom:`1px solid ${T.border}`, minHeight:66, display:"flex", alignItems:"center", gap:18, padding:"0 22px", flexShrink:0, zIndex:5, overflowX:"auto" }}>
        <div style={{ display:"flex", alignItems:"center", gap:8 }}>
          <div style={{ width:30, height:30, borderRadius:"50% 50% 45% 45%", background:"linear-gradient(150deg,#0c4477,#1ca8c9)", display:"grid", placeItems:"center", color:"#fff", fontWeight:800, fontSize:13, letterSpacing:"-.08em" }}>MFP</div>
          <div style={{ display:"flex", flexDirection:"column", lineHeight:1.05 }}>
            <span style={{ fontFamily:"'Open Sans', system-ui, sans-serif", fontWeight:800, fontSize:16, color:T.navy, letterSpacing:".01em", whiteSpace:"nowrap" }}>MAXIMUM FARM POTENTIAL</span>
            <span style={{ fontSize:9, color:T.blue, letterSpacing:".18em", fontWeight:700 }}>POWERED BY IDEALYST INNOVATION</span>
          </div>
        </div>
        <div style={{ width:1, height:30, background:T.border }} />
          <div style={{ display:"flex", gap:8, alignItems:"center", minWidth:0, overflowX:"auto" }}>
          <div onClick={()=>setModule("eagle-eye")} style={tabFor("eagle-eye", { ...profileTabStyle, background:isEagleEye?T.blueL:"transparent" })}>
            <IconShield />
            <div><div style={{ ...lblOff, color:isEagleEye?T.blue:T.fgM, fontWeight:isEagleEye?700:600 }}>Eagle Eye Intelligence{lockTag("eagle-eye")}</div><div style={{ fontSize:10.5, color:T.fgS, marginTop:2 }}>Farm signals & source watch</div></div>
          </div>
          <div onClick={()=>setModule("vision")} style={tabFor("vision", visTabStyle)}>
            <IconProfile />
            <div>
              <div style={isVis?lblOn:lblOff}>Strategic Vision</div>
              <div style={{ display:"flex", alignItems:"center", gap:7, marginTop:3 }}>
                <div style={{ width:62, height:4, background:T.border, borderRadius:2, overflow:"hidden" }}><div style={{ height:"100%", width:`${visPct}%`, background:T.green, borderRadius:2 }} /></div>
                <span style={{ fontSize:11, color:T.fgS, whiteSpace:"nowrap" }}>{visPct}%</span>
              </div>
            </div>
          </div>
          <div onClick={()=>setModule("fa")} style={tabFor("fa", faTabStyle)}>
            <IconChart />
            <div>
              <div style={isFA?lblOn:lblOff}>Financial Analysis{lockTag("financial")}</div>
              <div style={{ display:"flex", alignItems:"center", gap:7, marginTop:3 }}>
                <div style={{ width:62, height:4, background:T.border, borderRadius:2, overflow:"hidden" }}><div style={{ height:"100%", width:`${faPct}%`, background:T.green, borderRadius:2 }} /></div>
                <span style={{ fontSize:11, color:T.fgS, whiteSpace:"nowrap" }}>{faPct}%</span>
              </div>
            </div>
          </div>
          <div onClick={()=>setModule("legacy")} style={tabFor("legacy", legTabStyle)}>
            <img src="/legacy-acres-logo.png" alt="Legacy Acres" style={{ width:34, height:28, objectFit:"contain", flexShrink:0 }} />
            <div>
              <div style={isLeg?lblOn:lblOff}>Legacy{lockTag("legacy")}</div>
              <div style={{ display:"flex", alignItems:"center", gap:7, marginTop:3 }}>
                <div style={{ width:62, height:4, background:T.border, borderRadius:2, overflow:"hidden" }}><div style={{ height:"100%", width:`${legPct}%`, background:T.green, borderRadius:2 }} /></div>
                <span style={{ fontSize:11, color:T.fgS, whiteSpace:"nowrap" }}>{legPct}%</span>
              </div>
            </div>
          </div>
          <div title={rdUnlocked?"Start Revenue Diversification":"Complete Strategic Vision and Financial Analysis first"} onClick={()=>rdUnlocked&&setModule("rd")} style={tabFor("rd", { ...rdTabStyle, opacity:rdUnlocked?1:0.5, cursor:rdUnlocked?"pointer":"not-allowed" })}>
            <IconSprout />
            <div>
              <div style={isRD?lblOn:lblOff}>Revenue Diversification{lockTag("revenue")}</div>
              <div style={{ display:"flex", alignItems:"center", gap:7, marginTop:3 }}>
                <div style={{ width:62, height:4, background:T.border, borderRadius:2, overflow:"hidden" }}><div style={{ height:"100%", width:`${rdPct}%`, background:T.green, borderRadius:2 }} /></div>
                <span style={{ fontSize:11, color:T.fgS, whiteSpace:"nowrap" }}>{rd.stage===1 && Object.keys(rd.data).length===0 ? "Continues from FA" : `${rdPct}%`}</span>
              </div>
            </div>
          </div>
          <div onClick={()=>setModule("risk")} style={tabFor("risk", riskTabStyle)}>
            <img src="/nationwide-logo.svg" alt="Nationwide" style={{ width:26, height:28, objectFit:"contain", flexShrink:0 }} />
            <div>
              <div style={isRisk?lblOn:lblOff}>Risk Ready{lockTag("risk")}</div>
              <div style={{ display:"flex", alignItems:"center", gap:7, marginTop:3 }}>
                <div style={{ width:62, height:4, background:T.border, borderRadius:2, overflow:"hidden" }}><div style={{ height:"100%", width:`${riskPct}%`, background:T.green, borderRadius:2 }} /></div>
                <span style={{ fontSize:11, color:T.fgS, whiteSpace:"nowrap" }}>{riskPct}%</span>
              </div>
            </div>
          </div>
          <div onClick={()=>setModule("ts")} style={tabFor("ts", isTs ? { ...tabBase, order:6, background:T.blueL, border:`1.5px solid ${T.blue}` } : { ...tabBase, order:6, background:"transparent" })}>
            <div>
              <div style={isTs?lblOn:lblOff}>Team and Structure{lockTag("team")}</div>
              <div style={{ display:"flex", alignItems:"center", gap:7, marginTop:3 }}>
                <div style={{ width:62, height:4, background:T.border, borderRadius:2, overflow:"hidden" }}><div style={{ height:"100%", width:`${tsPct}%`, background:T.green, borderRadius:2 }} /></div>
                <span style={{ fontSize:11, color:T.fgS, whiteSpace:"nowrap" }}>{tsPct}%</span>
              </div>
            </div>
          </div>
          <div onClick={()=>setModule("ae")} style={tabFor("ae", isAe ? { ...tabBase, order:7, background:T.blueL, border:`1.5px solid ${T.blue}` } : { ...tabBase, order:7, background:"transparent" })}>
            <div>
              <div style={isAe?lblOn:lblOff}>Adoption and Efficiency{lockTag("adoption")}</div>
              <div style={{ display:"flex", alignItems:"center", gap:7, marginTop:3 }}>
                <div style={{ width:62, height:4, background:T.border, borderRadius:2, overflow:"hidden" }}><div style={{ height:"100%", width:`${aePct}%`, background:T.green, borderRadius:2 }} /></div>
                <span style={{ fontSize:11, color:T.fgS, whiteSpace:"nowrap" }}>{aePct}%</span>
              </div>
            </div>
          </div>
        </div>
        <div style={{ marginLeft:"auto", flexShrink:0 }}>
          <DataControls
            state={{ module, profile, fa, rd, risk, leg, vis, ts, ae }}
            savedAt={savedAt}
            storageOk={storageOk}
            signedIn={!!accountId}
            onImport={applyRecord}
            onImportProfile={(importedProfile) => setProfile(current => ({ ...current, ...importedProfile }))}
            onClear={resetAll} />
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:16, flexShrink:0 }}>
          <AccountMenu ui={{ T, btnStyle, inputStyle, labelStyle, Flag }} session={session} pending={sessionPending} syncState={syncState} />
        </div>
      </header>
      <SsoNotice ui={{ T, Flag }} signedIn={!!accountId} />

      <div style={{ display:"flex", flex:1, overflow:"hidden" }}>

        {moduleLocked ? (
          <div className="mfp-flow-main" style={{ flex:1, overflowY:"auto" }}>
            <UnlockPanel ui={{ T, btnStyle, Flag }} product={moduleProduct} signedIn={!!accountId} entitlements={entitlements} onUnlocked={setEntitlements} />
          </div>
        ) : isEagleEye ? <EagleEye profile={profile} vision={vis} onBack={() => setModule("vision")} profileSection={<VIS_PROFILE vis={vis} profile={profile} setProfile={setProfile} goFA={goFA} fa={fa} embedded />} /> : isProfile ? (
          <>
            <aside className="mfp-flow-rail" style={{ width:240, background:"#0b5577", borderRight:`1px solid #062f4b`, display:"flex", flexDirection:"column", flexShrink:0, overflowY:"auto" }}>
              <div style={{ padding:"22px 18px 14px" }}>
                <div style={{ fontWeight:700, fontSize:11, letterSpacing:"0.16em", textTransform:"uppercase", color:T.green, display:"flex", alignItems:"center", gap:7, marginBottom:4 }}>Farm Profile</div>
                <div style={{ fontSize:12, color:"rgba(255,255,255,0.55)" }}>360° farm business view</div>
              </div>
  <div style={{ height:1, background:"rgba(255,255,255,0.09)", margin:"0 0 8px" }} />
  <div style={{ padding:"10px 16px", fontSize:12.5, color:T.fgM, lineHeight:1.6 }}>Fill this in once — Financial Analysis and Revenue Diversification each pull matching fields from here instead of asking twice.</div>
              <div style={{ padding:"14px 16px 0" }}>
  <button type="button" onClick={() => window.dispatchEvent(new Event("mfp:open-profile-import"))} style={{ width:"100%", boxSizing:"border-box", ...btnStyle("outline"), borderColor:"rgba(255,255,255,0.35)", color:"#fff", background:"rgba(255,255,255,0.08)", fontSize:12, padding:"9px 10px", display:"block", textAlign:"center" }}>
  Import MFP profile JSON
  </button>
                <div style={{ marginTop:7, fontSize:10.5, color:"rgba(255,255,255,0.5)", lineHeight:1.4 }}>Load a profile exported from Maximum Farm Potential.</div>
              </div>
              <div style={{ marginTop:"auto", padding:"14px 18px 20px" }}>
                <div style={{ display:"flex", justifyContent:"space-between", fontSize:10, color:"rgba(255,255,255,0.4)", marginBottom:5 }}><span>Profile completeness</span><span>{profilePct}%</span></div>
                <div style={{ height:4, background:"rgba(255,255,255,0.12)", borderRadius:2, overflow:"hidden" }}><div style={{ height:"100%", width:`${profilePct}%`, background:T.green, borderRadius:2, transition:"width .4s" }} /></div>
              </div>
            </aside>
            <div className="mfp-flow-main" style={{ flex:1, overflowY:"auto", display:"flex", flexDirection:"column" }}>
              <div style={{ background:"#fff", borderBottom:`1px solid ${T.border}`, padding:"0 28px", height:50, display:"flex", alignItems:"center", flexShrink:0 }}>
                <div style={{ fontSize:13, fontWeight:700, letterSpacing:"0.06em", textTransform:"uppercase", color:T.fgM }}>Farm Profile</div>
              </div>
              <div style={{ height:3, background:T.div, flexShrink:0 }}><div style={{ height:"100%", width:`${profilePct}%`, background:T.green, transition:"width .4s" }} /></div>
<div style={{ flex:1, padding:"46px 58px", maxWidth:"none", width:"100%", margin:0, boxSizing:"border-box" }}>
                <div key="profile" className="mfp-body-anim"><FarmProfilePage profile={profile} setProfile={setProfile} fa={fa} rd={rd} goFA={goFA} goRD={goRD} goRisk={goRisk} goLegacy={goLegacy} goTeam={goTeam} goAdoption={goAdoption} goRecords={goRecords} /></div>
                <div style={{ display:"flex", justifyContent:"flex-end", alignItems:"center", paddingTop:22, borderTop:`1px solid ${T.border}`, marginTop:26 }}>
                  <button onClick={()=>goVision(1)} style={btnStyle("primary")}>Continue to Strategic Vision →</button>
                </div>
              </div>
            </div>
          </>
        ) : (
        <>
        {/* Rail */}
        <aside className="mfp-flow-rail" style={{ width:240, background:"#0b5577", borderRight:`1px solid #062f4b`, display:"flex", flexDirection:"column", flexShrink:0, overflowY:"auto" }}>
          <div style={{ padding:"22px 18px 14px" }}>
<div style={{ fontWeight:700, fontSize:11, letterSpacing:"0.16em", textTransform:"uppercase", color:T.blue, display:"flex", alignItems:"center", gap:7, marginBottom:isVis?0:4 }}>{isVis?"Strategic Vision":isFA?"Financial Analysis":isLeg?"Legacy":isRD?"Revenue Diversification":isTs?"Team and Structure":isAe?"Adoption and Efficiency":"Risk Ready"}</div>
  {!isVis && <div style={{ fontSize:12, color:T.fgM }}>{isFA?"7-stage analysis":isLeg?`${legTotal}-stage transition plan`:isRD?"9-stage planning":(isTs||isAe)?`${total}-step plan`:`${riskTotal}-step plan builder`}</div>}
          </div>
          <div style={{ height:1, background:"rgba(255,255,255,0.09)", margin:"0 0 8px" }} />
          <nav style={{ flex:1, paddingTop:4 }}>
            {isFA ? <>
              {[{ label:"Before you start", sub:"Records first, then analysis", start:1, end:1 }, { label:"Financial profile", sub:"Accounting, enterprises & goals", start:2, end:3 }, { label:"Documents needed", sub:"Upload, confirm and save", start:4, end:5 }, { label:"Peer benchmarking", sub:"Performance context", start:6, end:6 }, { label:"Budget & working capital", sub:"Cash flow and accrual planning", start:7, end:7 }].map((item,i) => { const active=stage>=item.start&&stage<=item.end; const done=stage>item.end; return <Fragment key={item.label}>{i===1 && <RecordsRailRow fa={fa} setFA={setFA} ui={recordsUi} />}<div onClick={()=>goFA(item.start)} style={{ display:"flex", alignItems:"flex-start", gap:11, padding:"13px 16px", cursor:"pointer", background:active?"rgba(123,191,50,0.14)":"transparent", borderLeft:active?`3px solid ${T.green}`:"3px solid transparent" }}><div style={{ width:23, height:23, borderRadius:"50%", flexShrink:0, display:"flex", alignItems:"center", justifyContent:"center", fontSize:11, fontWeight:700, background:done?T.green:active?T.blue:"rgba(255,255,255,0.12)", color:done||active?"#fff":"rgba(255,255,255,0.58)" }}>{done?<IconCheckSm size={11}/>:i+1}</div><div><div style={{ fontSize:12.5, fontWeight:active?700:600, color:active?"#fff":done?T.green:"rgba(255,255,255,0.72)", lineHeight:1.35 }}>{item.label}</div><div style={{ fontSize:10.5, color:"rgba(255,255,255,0.45)", lineHeight:1.35, marginTop:3 }}>{item.sub}</div></div></div></Fragment>; })}
            </> : isVis ? <>
              {VIS_STEPS.map(s => ({ label:s.label, sub:s.sub, start:s.from, end:s.to })).map((item,i) => { const active=stage>=item.start&&stage<=item.end; const done=stage>item.end; return <div key={item.label} onClick={()=>goVision(item.start)} style={{ display:"flex", alignItems:"flex-start", gap:11, padding:"13px 16px", cursor:"pointer", background:active?"rgba(123,191,50,0.14)":"transparent", borderLeft:active?`3px solid ${T.green}`:"3px solid transparent" }}><div style={{ width:23, height:23, borderRadius:"50%", flexShrink:0, display:"flex", alignItems:"center", justifyContent:"center", fontSize:11, fontWeight:700, background:done?T.green:active?T.blue:"rgba(255,255,255,0.12)", color:done||active?"#fff":"rgba(255,255,255,0.58)" }}>{done?<IconCheckSm size={11}/>:i+1}</div><div><div style={{ fontSize:12.5, fontWeight:active?700:600, color:active?"#fff":done?T.green:"rgba(255,255,255,0.72)", lineHeight:1.35 }}>{item.label}</div><div style={{ fontSize:10.5, color:"rgba(255,255,255,0.45)", lineHeight:1.35, marginTop:3 }}>{item.sub}</div></div></div>; })}
            </> : isAe ? <AdoptionEfficiencyRail ae={ae} setAe={setAe} ui={{ T }} /> : isTs ? <TeamStructureRail ts={ts} setTs={setTs} ui={{ T }} /> : isRisk ? <RiskReadyRail risk={risk} setRisk={setRisk} profile={profile} fa={fa} team={teamForRisk} adoption={adoptionForRisk} /> : stageDefs.map(s => {
              const active = s.n===stage, done = s.n<stage;
              return <div key={s.n} onClick={()=>{ if (s.n<=stage) { isVis?goVision(s.n):isLeg?goLegacy(s.n):isRD?goRD(s.n):goRisk(s.n); } }} style={{ display:"flex", alignItems:"flex-start", gap:11, padding:"10px 16px", cursor:s.n<=stage?"pointer":"default", background:active?"rgba(123,191,50,0.12)":"transparent", borderLeft:active?`3px solid ${T.green}`:"3px solid transparent" }}><div style={{ width:21, height:21, borderRadius:"50%", flexShrink:0, marginTop:1, display:"flex", alignItems:"center", justifyContent:"center", fontSize:11, fontWeight:700, background:done?T.green:active?T.blue:"rgba(255,255,255,0.12)", color:done||active?"#fff":"rgba(255,255,255,0.5)" }}>{done?<IconCheckSm size={11}/>:s.n}</div><div style={{ fontSize:12.5, fontWeight:active?600:400, color:done?T.green:active?"#fff":"rgba(255,255,255,0.65)", lineHeight:1.4 }}>{s.label}</div></div>;
            })}
          </nav>
          {isRD && (
            <div style={{ margin:"8px 12px", background:"rgba(123,191,50,0.10)", border:"1px solid rgba(123,191,50,0.22)", borderRadius:8, padding:"11px 13px" }}>
              <div style={{ fontWeight:700, fontSize:10, letterSpacing:"0.14em", color:T.green, marginBottom:6 }}>FINANCIAL ANALYSIS</div>
              <div style={{ fontSize:11, color:"rgba(255,255,255,0.7)", lineHeight:1.55 }}>{faSumEnt}<br/>Score {faScore.toFixed(1)}/5 · {faTier}</div>
              <div onClick={()=>setModule("fa")} style={{ marginTop:9, fontSize:11, fontWeight:600, color:T.green, cursor:"pointer", display:"inline-flex", alignItems:"center", gap:4 }}>← Back to Financial Analysis</div>
            </div>
          )}
          <div style={{ padding:"14px 18px 20px" }}>
            <div style={{ display:"flex", justifyContent:"space-between", fontSize:10, color:"rgba(255,255,255,0.4)", marginBottom:5 }}><span>{isVis?"Strategic Vision":isFA?"Financial Analysis":isLeg?"Legacy":isRD?"Revenue Diversification":isTs?"Team and Structure":isAe?"Adoption and Efficiency":"Risk Ready"} progress</span><span>{pct}%</span></div>
            <div style={{ height:4, background:"rgba(255,255,255,0.12)", borderRadius:2, overflow:"hidden" }}><div style={{ height:"100%", width:`${pct}%`, background:T.green, borderRadius:2, transition:"width .4s" }} /></div>
          </div>
        </aside>

        {/* Main */}
        <div className="mfp-flow-main" style={{ flex:1, overflowY:"auto", display:"flex", flexDirection:"column" }}>
          <div style={{ background:"#fff", borderBottom:`1px solid ${T.border}`, padding:"0 28px", height:50, display:(isVis||isFA)?"none":"flex", alignItems:"center", justifyContent:"space-between", flexShrink:0 }}>
            <div style={{ fontSize:14, fontWeight:700, letterSpacing:"0.04em", color:T.navy }}>{!isVis && <>{isFA?"Financial Analysis":isRD?"Revenue Diversification":isRisk?"Risk Ready":isTs?"Team and Structure":isAe?"Adoption and Efficiency":"Maximum Farm Potential"} <span style={{ color:T.fgS, fontWeight:500 }}>· Stage {stage} of {total}</span><span style={{ color:T.fgS, fontWeight:500 }}> / {stageDefs[stage-1]?.label}</span></>}</div>
            <div style={{ display:"flex", gap:6, alignItems:"center" }}>{isFA && <RecordsHelpLink setFA={setFA} ui={recordsUi} />}{chips.map((c,i) => (<span key={i} style={{ fontSize:11, fontWeight:600, padding:"3px 10px", borderRadius:999, background:T.greenL, color:"#2F6E28", whiteSpace:"nowrap" }}>{c.label}</span>))}</div>
          </div>
          <div style={{ height:3, background:T.div, flexShrink:0 }}><div style={{ height:"100%", width:`${pct}%`, background:T.green, transition:"width .4s" }} /></div>

          <div style={{ flex:1, padding:"30px 32px", maxWidth:"none", width:"100%", margin:"0 auto", boxSizing:"border-box" }}>
            {isLeg && (
              <div style={{ display:"flex", gap:8, alignItems:"center", borderBottom:`1px solid ${T.border}`, marginBottom:20, flexWrap:"wrap" }}>
                {[["senior","Senior generation"],["successor","Successor"],["compare","Blind compare"]].map(([k,lab]) => {
                  const on = legRole === k;
                  const locked = k === "compare" && !compareUnlocked(leg);
                  return (
                    <button key={k} onClick={()=>setLegRole(k)} style={{ background:"none", border:"none", borderBottom:`2px solid ${on?T.navy:"transparent"}`, padding:"9px 4px", marginBottom:-1, marginRight:14, cursor:"pointer", font:"inherit", fontSize:14, fontWeight:on?600:500, color:on?T.navy:T.fgS, display:"flex", alignItems:"center", gap:7 }}>
                      {lab}
                      {locked && <span style={{ ...pillStyle("blank"), fontSize:8.5 }}>locked</span>}
                    </button>
                  );
                })}
              </div>
            )}
            {schemaWarn && (
              <div style={{ marginBottom:16 }}>
                <Flag type="warn">A saved record from a different version of MFP was found. It has been loaded, but some fields may not line up. If anything looks wrong, export a copy and then start over.</Flag>
              </div>
            )}
            <div key={isRisk ? "risk-ready" : `${module}-${legRole}-${stage}`} className="mfp-body-anim">{stageCard}</div>
            {!isRisk && !legCompareActive && (
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", paddingTop:22, borderTop:`1px solid ${T.border}`, marginTop:26 }}>
                <button onClick={onBack} style={{ ...btnStyle("outline"), opacity:backDisabled?0.4:1, pointerEvents:backDisabled?"none":"auto" }}>{backLabel}</button>
                <div style={{ display:"flex", alignItems:"center", gap:12 }}>
                  {!canAdvance && <span style={{ fontSize:12, color:T.fgM }}>{advanceBlock}</span>}
                  <button onClick={onNext} aria-disabled={!canAdvance} style={{ ...btnStyle("primary"), opacity:canAdvance?1:0.4, pointerEvents:canAdvance?"auto":"none" }}>{nextLabel}</button>
                </div>
              </div>
            )}
          </div>
        </div>
        </>
        )}

      </div>
    </div>
  );
}

