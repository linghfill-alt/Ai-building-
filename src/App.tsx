import { Component, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  Home, ListChecks, Plus, BookOpen, Settings, Search, Trash2, ChevronDown,
  Trophy, Save, ArrowLeft, Check, AlertTriangle, Palette, Type, Shield,
  Target, Activity, Flag, Zap, Eye, RotateCcw, CircleDot, ArrowRight, Scale, Clock,
  Download, Upload, KeyRound, Calculator, TrendingUp, Radio, BarChart3, Link2, Wallet,
  RefreshCw, Globe, Database, Send, Bot, Swords, Mic, ArrowUp, Square, Menu, X, PenLine,
  Copy, ThumbsUp, ThumbsDown, Volume2, AudioLines,
} from "lucide-react";

/* ---------------- Framework data (user's v1.0, verbatim labels) ---------------- */

const RULES = [
  'No guessing statistics. If reliable data isn\'t available, we write "No reliable data" and move on.',
  'No forcing a prediction. "Too volatile / not enough evidence" is a valid conclusion.',
  "No blindly following other people's predictions, AI previews, or codes. We test their claim.",
  "No confusing high odds / big name with high probability. Probability comes from evidence.",
  "Always review after the match. Prediction without review is just opinion.",
];

const MODES = [
  { name: "Pre-match", detail: "Phases 1 to 9", icon: Target },
  { name: "Live", detail: "Phase 3 turning points log + updated Phase 5 data", icon: Activity },
  { name: "Post-match", detail: "Phase 10 + tactical review", icon: RotateCcw },
] as const;

type Mode = (typeof MODES)[number]["name"];

type FieldDef = {
  key: string; label: string; hint?: string; rows?: number;
  kind?: "text" | "number" | "select"; options?: string[]; placeholder?: string;
  shared?: boolean; // match-level field, not split per team
};
type PhaseDef = { n: number; title: string; note?: string; fields: FieldDef[] };

const ta = (key: string, label: string, hint?: string, rows = 2): FieldDef => ({ key, label, hint, rows });
const sh = (key: string, label: string, hint?: string, rows = 2): FieldDef => ({ ...ta(key, label, hint, rows), shared: true });
const num = (key: string, label: string, placeholder = "%"): FieldDef => ({ key, label, kind: "number", placeholder });
const sel = (key: string, label: string, options: string[]): FieldDef => ({ key, label, kind: "select", options });

const PHASES: PhaseDef[] = [
  {
    n: 1, title: "Match Context",
    fields: [
      sh("p1_competition_stage", "Competition and stage"),
      sh("p1_date_venue_home", "Date, venue, home advantage"),
      ta("p1_positions", "League positions, points, goal difference"),
      ta("p1_motivation", "Motivation", "Title, Europe, relegation, derby, dead rubber"),
      ta("p1_managerial", "Managerial change", "New manager, interim, manager under pressure — since when?"),
      ta("p1_pressure", "Title / Europe / Relegation / Qualification pressure"),
      ta("p1_financial", "Financial or organisational problems", "Only where relevant and evidenced — otherwise \"No reliable data\""),
      ta("p1_rotation", "Squad rotation", "Expected rotation and why"),
      ta("p1_travel", "Travel fatigue", "Distance, time zones, return time"),
      ta("p1_upcoming", "Upcoming important fixture", "Bigger game ahead that could affect selection/effort?"),
      ta("p1_congestion", "Fixture congestion", "Matches in last 7/14 days"),
      ta("p1_injuries", "Injuries and suspensions", undefined, 3),
      ta("p1_rest", "Rest days and fixture congestion"),
      ta("p1_lineups", "Expected / confirmed lineups", undefined, 3),
      sh("p1_weather", "Weather, pitch, referee style where relevant"),
      sh("p1_referee", "Referee information", "Cards/fouls tendency where reliably known"),
    ],
  },
  {
    n: 2, title: "Team Form & Statistics",
    note: 'No reliable data? Write: "No reliable data"',
    fields: [
      ta("p2_last5", "Last 5 matches", undefined, 3),
      ta("p2_last10", "Last 10 matches", undefined, 3),
      ta("p2_home_away", "Home record / Away record", "Separate, never mixed"),
      ta("p2_scored", "Goals scored", "Total, mean per match, median"),
      ta("p2_conceded", "Goals conceded", "Total, mean per match, median"),
      ta("p2_clean_failed", "Clean sheets, failed to score"),
      ta("p2_halves", "First-half performance, second-half performance"),
      ta("p2_stability", "Stability check: standard deviation / spread", "Low = consistent, High = volatile. Can we trust the mean?"),
    ],
  },
  {
    n: 3, title: "Head-to-Head",
    note: "Rule: H2H is context only. Old squads and managers don't determine today.",
    fields: [
      sh("p3_meetings", "Last 5 meetings, last 10 if available", undefined, 3),
      sh("p3_goals_btts_ou", "Average goals, BTTS frequency, Over/Under frequency"),
      ta("p3_pattern", "Home/away pattern in this fixture"),
      sh("p3_live_log", "Live turning points log", "Live mode: log turning points here as they happen", 4),
    ],
  },
  {
    n: 4, title: "Tactical Analysis",
    fields: [
      ta("p4_formation", "Formation", "In-possession shape and out-of-possession shape"),
      ta("p4_inposs", "In-possession shape"),
      ta("p4_outposs", "Out-of-possession shape"),
      sel("p4_press_type", "Press type", ["", "High press", "Mid-block", "Low block", "Mixed / situational"]),
      ta("p4_buildup", "Build-up", "Short or direct, wide or central, goalkeeper role"),
      ta("p4_attack", "Attacking structure", "Overloads, half-spaces, width"),
      ta("p4_defence", "Defensive structure", "Line height, compactness, man vs zonal"),
      ta("p4_def_weakness", "Defensive weakness", "Where exactly are they vulnerable?"),
      ta("p4_pressing", "Pressing", "High press / mid-block / low block, PPDA, pressing triggers"),
      ta("p4_transitions", "Transitions", "Counter-attack speed, counter-press, rest defence"),
      ta("p4_transition_sw", "Transition strength / weakness"),
      ta("p4_wing", "Wing overloads", "Which flank, who creates the overload?"),
      ta("p4_halfspace", "Half-space exploitation"),
      ta("p4_midfield", "Midfield control"),
      ta("p4_setpieces", "Set pieces", "Attacking strength, defensive weakness"),
      ta("p4_setpiece_sw", "Set-piece strength / weakness"),
      sh("p4_mismatch", "Tactical mismatch", "Where exactly can one team hurt the other?", 3),
    ],
  },
  {
    n: 5, title: "Advanced Statistics",
    note: 'Per match, for both teams. No reliable data? Write: "No reliable data"',
    fields: [
      ta("p5_xg", "xG — quality of chances created"),
      ta("p5_xga", "xGA — quality of chances conceded"),
      ta("p5_shots", "Shots / Shots on target"),
      ta("p5_bigchances", "Big chances created / conceded"),
      ta("p5_possession", "Possession", "We do NOT confuse possession with effectiveness"),
      ta("p5_ppda", "PPDA — pressing intensity", "Lower = more intense"),
      ta("p5_corners", "Corners / final-third entries", "Attacking pressure"),
      ta("p5_conversion", "Conversion rate — goals vs xG", "Finishing over/under-performing?"),
      ta("p5_distribution", "Distribution check", "Is the mean skewed by one crazy game? Compare mean vs median."),
    ],
  },
  {
    n: 6, title: "Individual Player Analysis",
    fields: [
      ta("p6_attackers", "Key attackers", undefined, 3),
      ta("p6_creators", "Key creators"),
      ta("p6_midfielders", "Key midfielders"),
      ta("p6_weaklink", "Defensive weak link"),
      ta("p6_goalkeeper", "Goalkeeper", "Shot-stopping and distribution"),
      ta("p6_missing", "Missing important players", "How big is the drop to the replacement?", 3),
      ta("p6_availability", "Player availability, fitness doubts"),
      ta("p6_bench", "Bench impact", "Who can change the game as a substitute?"),
    ],
  },
  {
    n: 7, title: "Probability Estimation",
    note: "We turn evidence into numbers. P(Home win) + P(Draw) + P(Away win) must add to 100%.",
    fields: [
      { ...num("p7_xg_a", "Expected goals — Team A", "e.g. 1.40"), shared: true },
      { ...num("p7_xg_b", "Expected goals — Team B", "e.g. 0.90"), shared: true },
      { ...num("p7_home", "P(Home win) %"), shared: true },
      { ...num("p7_draw", "P(Draw) %"), shared: true },
      { ...num("p7_away", "P(Away win) %"), shared: true },
      { ...num("p7_btts", "P(Both teams score) %"), shared: true },
      { ...num("p7_a_scores", "P(Team A scores) %"), shared: true },
      { ...num("p7_b_scores", "P(Team B scores) %"), shared: true },
      { ...num("p7_total0", "P(Total goals 0) %"), shared: true },
      { ...num("p7_total1", "P(Total goals 1) %"), shared: true },
      { ...num("p7_total2", "P(Total goals 2) %"), shared: true },
      { ...num("p7_total3", "P(Total goals 3+) %"), shared: true },
      { ...num("p7_first_half", "P(Goal in first half) %"), shared: true },
      sh("p7_outside_claim", "Compare our estimate to any outside claim", "Test their claim — don't follow it blindly (Rule 3)", 3),
    ],
  },
  {
    n: 8, title: "Risk & Confidence Assessment",
    note: "Never 100% safe.",
    fields: [
      sh("p8_probability", "Estimated probability"),
      { key: "p8_confidence", label: "Confidence level", kind: "select", options: ["", "Low", "Medium", "High"], shared: true },
      sh("p8_confidence_why", "Confidence — why?"),
      ta("p8_supporting", "Supporting evidence (list)", undefined, 4),
      ta("p8_contradicting", "Contradicting evidence (list)", undefined, 4),
      ta("p8_risks", "Main risks", "Red card, early goal, injury return, volatility / high SD", 3),
      sh("p8_change_mind", "What would change our mind?", "e.g. confirmed lineup news", 3),
    ],
  },
  {
    n: 9, title: "Final Match Verdict",
    note: "We finish every pre-match analysis with this exact table.",
    fields: [
      sh("p9_outcome", "Most likely outcome"),
      sh("p9_xg", "Expected goals A vs B"),
      sh("p9_btts", "BTTS assessment"),
      sh("p9_total", "Total goals assessment"),
      sh("p9_first_half", "First-half assessment"),
      { key: "p9_confidence", label: "Confidence", kind: "select", options: ["", "Low", "Medium", "High"], shared: true },
      sh("p9_risk", "Biggest risk"),
      sh("p9_verdict_a", "One-sentence verdict — Team A"),
      sh("p9_verdict_b", "One-sentence verdict — Team B"),
    ],
  },
  {
    n: 10, title: "Post-Match Review",
    note: "Always review after the match. Prediction without review is just opinion. (Rule 5)",
    fields: [
      sh("p10_final_score", "Final score vs our expected goals and probabilities", undefined, 3),
      sh("p10_turning_points", "Turning points", "Goals, how created/conceded, red cards, penalties, subs, momentum shifts — with timestamps", 5),
      ta("p10_data", "Performance data table", "Possession, xG/xGA, shots, big chances, PPDA, set-piece xG", 4),
      ta("p10_right", "What we got right", undefined, 3),
      ta("p10_wrong", "What we got wrong", undefined, 3),
      sh("p10_variance", "Bad analysis or just variance?", "A 65% event still fails 35% of the time."),
      ta("p10_manager", "Manager decisions", "Starting XI, adjustments, substitution timing and impact", 3),
      ta("p10_strengths", "Strengths / Weaknesses", "What worked, what failed — for both teams", 4),
      sh("p10_lesson", "Lesson to carry to the next match", undefined, 3),
    ],
  },
];

/* ---------------- Themes ---------------- */

type Theme = {
  id: string; name: string; bg: string; swatch: string; surface: string; surface2: string;
  input: string; text: string; muted: string; border: string; light?: boolean;
  pageText: string; pageMuted: string;
};
const THEMES: Theme[] = [
  { id: "obsidian", name: "Obsidian", bg: "radial-gradient(ellipse 120% 55% at 50% -5%,rgba(99,102,241,.13),transparent 60%),linear-gradient(180deg,#0C0D12,#0A0B0F 40%)", swatch: "linear-gradient(135deg,#1B1D26,#0A0B0F 70%)", surface: "rgba(255,255,255,.045)", surface2: "rgba(255,255,255,.075)", input: "rgba(0,0,0,.3)", text: "#F4F4F6", muted: "#9CA3AF", border: "rgba(255,255,255,.08)", pageText: "#F4F4F6", pageMuted: "#9CA3AF" },
  { id: "midnight-indigo", name: "Midnight Indigo", bg: "radial-gradient(ellipse 120% 55% at 50% -5%,rgba(139,92,246,.2),transparent 62%),linear-gradient(180deg,#0D0F1F,#090A16 45%)", swatch: "linear-gradient(135deg,#2A2E5C,#0B0D1E 72%)", surface: "rgba(148,155,255,.06)", surface2: "rgba(148,155,255,.1)", input: "rgba(0,0,0,.3)", text: "#F2F3FA", muted: "#A3A8C3", border: "rgba(165,170,255,.13)", pageText: "#F2F3FA", pageMuted: "#A3A8C3" },
  { id: "graphite-light", name: "Graphite Light", bg: "linear-gradient(180deg,#FAFAFB,#F1F1F4)", swatch: "linear-gradient(135deg,#ffffff,#E4E4EA)", surface: "#FFFFFF", surface2: "#F0F0F3", input: "#F6F6F8", text: "#111318", muted: "#6B7280", border: "rgba(17,19,24,.09)", light: true, pageText: "#111318", pageMuted: "#6B7280" },
  { id: "deep-slate", name: "Deep Slate", bg: "radial-gradient(ellipse 120% 55% at 50% -5%,rgba(100,140,190,.14),transparent 60%),linear-gradient(180deg,#101722,#0C1119 45%)", swatch: "linear-gradient(135deg,#26364C,#0D141F 72%)", surface: "rgba(170,195,230,.055)", surface2: "rgba(170,195,230,.09)", input: "rgba(0,0,0,.3)", text: "#EEF2F7", muted: "#97A6B8", border: "rgba(170,195,230,.12)", pageText: "#EEF2F7", pageMuted: "#97A6B8" },
  { id: "pure-black", name: "Pure Black", bg: "#000000", swatch: "linear-gradient(135deg,#161616,#000 70%)", surface: "rgba(255,255,255,.04)", surface2: "rgba(255,255,255,.07)", input: "rgba(255,255,255,.045)", text: "#F5F5F5", muted: "#9A9A9A", border: "rgba(255,255,255,.09)", pageText: "#F5F5F5", pageMuted: "#9A9A9A" },
];
const ACCENTS = [
  { name: "Indigo", value: "#6366F1", text: "#ffffff" },
  { name: "Violet", value: "#8B5CF6", text: "#ffffff" },
  { name: "Azure", value: "#4F7CF0", text: "#ffffff" },
  { name: "Slate", value: "#8A93A6", text: "#0A0B0F" },
];

/* ---------------- Model ---------------- */

type Analysis = {
  id: string; teamA: string; teamB: string; competition: string; date: string;
  venue: string; mode: Mode; fields: Record<string, string>; savedAt?: number;
};
const blank = (): Analysis => ({
  id: Math.random().toString(36).slice(2, 10), teamA: "", teamB: "", competition: "",
  date: "", venue: "", mode: "Pre-match", fields: {},
});
const verdictKey = (phaseN: number, side: "a" | "b") => `verdict_p${phaseN}_${side}`;
const phaseKeys = (p: PhaseDef) =>
  [...p.fields.flatMap((f) => (f.shared ? [f.key] : [`${f.key}_a`, `${f.key}_b`])),
   verdictKey(p.n, "a"), verdictKey(p.n, "b")];
const phaseStarted = (a: Analysis, p: PhaseDef) =>
  phaseKeys(p).some((k) => (a.fields[k] || "").trim() !== "");
const startedCount = (a: Analysis) => PHASES.filter((p) => phaseStarted(a, p)).length;
const verdictCount = (a: Analysis) => PHASES.filter((p) =>
  (a.fields[verdictKey(p.n, "a")] || "").trim() || (a.fields[verdictKey(p.n, "b")] || "").trim()).length;
const titleOf = (a: Analysis) => `${a.teamA.trim() || "Team A"} vs ${a.teamB.trim() || "Team B"}`;
const numVal = (a: Analysis, k: string) => {
  const v = parseFloat(a.fields[k] || "");
  return Number.isFinite(v) ? v : null;
};
const fmtSaved = (ts?: number) => ts
  ? new Date(ts).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })
  : "";
const fmtTime = (ts?: number) => ts
  ? new Date(ts).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : "";

/* ---------------- Prediction engine (real maths, user inputs only) ---------------- */
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const pct = (p: number | null | undefined, d = 1) =>
  p === null || p === undefined || !Number.isFinite(p) ? "—" : `${(p * 100).toFixed(d)}%`;
const f2 = (v: number | null | undefined, d = 2) =>
  v === null || v === undefined || !Number.isFinite(v) ? "—" : v.toFixed(d);
function poissonPmf(k: number, lambda: number): number {
  if (lambda <= 0) return k === 0 ? 1 : 0;
  let logP = -lambda + k * Math.log(lambda);
  for (let i = 2; i <= k; i++) logP -= Math.log(i);
  return Math.exp(logP);
}
/** Dixon-Coles tau correction for low scores. */
function dcTau(x: number, y: number, la: number, lb: number, rho: number): number {
  if (x === 0 && y === 0) return 1 - la * lb * rho;
  if (x === 0 && y === 1) return 1 + la * rho;
  if (x === 1 && y === 0) return 1 + lb * rho;
  if (x === 1 && y === 1) return 1 - rho;
  return 1;
}
export type EngineResult = {
  la: number; lb: number; home: number; draw: number; away: number; btts: number;
  over: Record<string, number>; aScores: number; bScores: number;
  total: number[]; scores: { score: string; p: number }[]; matrix: number[][];
};
function runEngine(laIn: number, lbIn: number, rho = -0.13): EngineResult {
  const la = clamp(laIn, 0.01, 6), lb = clamp(lbIn, 0.01, 6);
  const MAX = 10; // matrix computed 0..10, displayed 0..6; tail included in totals
  const matrix: number[][] = [];
  let sum = 0;
  for (let x = 0; x <= MAX; x++) {
    matrix.push([]);
    for (let y = 0; y <= MAX; y++) {
      const p = Math.max(0, poissonPmf(x, la) * poissonPmf(y, lb) * dcTau(x, y, la, lb, rho));
      matrix[x].push(p); sum += p;
    }
  }
  for (let x = 0; x <= MAX; x++) for (let y = 0; y <= MAX; y++) matrix[x][y] /= sum;
  let home = 0, draw = 0, away = 0, btts = 0, aScores = 0, bScores = 0;
  const total = [0, 0, 0, 0];
  const over: Record<string, number> = { "0.5": 0, "1.5": 0, "2.5": 0, "3.5": 0 };
  const scores: { score: string; p: number }[] = [];
  for (let x = 0; x <= MAX; x++) for (let y = 0; y <= MAX; y++) {
    const p = matrix[x][y];
    if (x > y) home += p; else if (x === y) draw += p; else away += p;
    if (x > 0 && y > 0) btts += p;
    if (x > 0) aScores += p;
    if (y > 0) bScores += p;
    total[Math.min(x + y, 3)] += p;
    for (const line of [0.5, 1.5, 2.5, 3.5]) if (x + y > line) over[String(line)] += p;
    if (x <= 6 && y <= 6) scores.push({ score: `${x}-${y}`, p });
  }
  scores.sort((a, b) => b.p - a.p);
  return { la, lb, home, draw, away, btts, over, aScores, bScores, total, scores, matrix };
}
function eloProbs(eloA: number, eloB: number, homeAdv: number) {
  const diff = eloA + homeAdv - eloB;
  const expectancy = 1 / (1 + Math.pow(10, -diff / 400));
  // Draw share peaks for evenly matched teams (~28%) and shrinks as the gap grows.
  const draw = clamp(0.28 * Math.exp(-Math.pow(diff / 350, 2)), 0.05, 0.32);
  let home = Math.max(0.01, expectancy - draw / 2);
  let away = Math.max(0.01, 1 - expectancy - draw / 2);
  const s = home + draw + away;
  home /= s; away /= s;
  return { expectancy, home, draw: draw / s, away, diff };
}
const EVIDENCE: Record<string, { priorK: number; poissonWeight: number; label: string }> = {
  weak: { priorK: 4, poissonWeight: 0.5, label: "Weak evidence (prior-heavy)" },
  medium: { priorK: 2, poissonWeight: 0.7, label: "Medium evidence" },
  strong: { priorK: 0.5, poissonWeight: 0.85, label: "Strong evidence (data-heavy)" },
};
/** Bayesian shrinkage of lambda toward a league-average prior of 1.35 goals. */
const shrinkLambda = (lambda: number, priorK: number) =>
  (lambda * 5 + 1.35 * priorK) / (5 + priorK);

type EngineBundle = {
  rawLa: number; rawLb: number; la: number; lb: number; rho: number;
  poisson: EngineResult; elo: ReturnType<typeof eloProbs> | null;
  blended: { home: number; draw: number; away: number }; poissonWeight: number;
  firstHalfGoal: number; evidence: string;
};
function engineFromFields(fields: Record<string, string>): EngineBundle | null {
  const rawLa = parseFloat(fields.p7_xg_a || ""), rawLb = parseFloat(fields.p7_xg_b || "");
  if (!Number.isFinite(rawLa) || !Number.isFinite(rawLb) || rawLa < 0 || rawLb < 0) return null;
  const evidence = EVIDENCE[fields.eng_evidence] ? fields.eng_evidence : "medium";
  const ev = EVIDENCE[evidence];
  const la = shrinkLambda(rawLa, ev.priorK), lb = shrinkLambda(rawLb, ev.priorK);
  const rhoRaw = parseFloat(fields.eng_rho ?? "");
  const rho = Number.isFinite(rhoRaw) ? clamp(rhoRaw, -0.3, 0.3) : -0.13;
  const poisson = runEngine(la, lb, rho);
  const eloA = parseFloat(fields.eng_elo_a || ""), eloB = parseFloat(fields.eng_elo_b || "");
  const homeAdvRaw = parseFloat(fields.eng_home_adv ?? "");
  const homeAdv = Number.isFinite(homeAdvRaw) ? homeAdvRaw : 60;
  const elo = Number.isFinite(eloA) && Number.isFinite(eloB) ? eloProbs(eloA, eloB, homeAdv) : null;
  const w = elo ? ev.poissonWeight : 1;
  const blended = elo
    ? { home: w * poisson.home + (1 - w) * elo.home, draw: w * poisson.draw + (1 - w) * elo.draw, away: w * poisson.away + (1 - w) * elo.away }
    : { home: poisson.home, draw: poisson.draw, away: poisson.away };
  const h1a = parseFloat(fields.eng_h1_la || ""), h1b = parseFloat(fields.eng_h1_lb || "");
  const firstHalfGoal = Number.isFinite(h1a) && Number.isFinite(h1b)
    ? 1 - Math.exp(-(Math.max(0, h1a) + Math.max(0, h1b)))
    : 1 - Math.exp(-0.45 * (la + lb)); // assumes 45% of goals arrive in the 1st half
  return { rawLa, rawLb, la, lb, rho, poisson, elo, blended, poissonWeight: w, firstHalfGoal, evidence };
}
function poissonSample(lambda: number): number {
  // Knuth's algorithm — fine for football-sized lambdas.
  const L = Math.exp(-lambda); let k = 0, p = 1;
  do { k++; p *= Math.random(); } while (p > L && k < 20);
  return k - 1;
}

/* Betting rows stored as JSON inside the analysis fields */
type BetRow = { id: string; market: string; odds: string; model: string; opening: string; current: string };
function betRows(a: Analysis): BetRow[] {
  try {
    const parsed = JSON.parse(a.fields.betting_rows || "[]");
    return Array.isArray(parsed) ? parsed.filter((r) => r && typeof r.id === "string") : [];
  } catch { return []; }
}
function betMath(row: BetRow, confidence: string) {
  const odds = parseFloat(row.odds), modelPct = parseFloat(row.model);
  if (!Number.isFinite(odds) || odds <= 1 || !Number.isFinite(modelPct) || modelPct <= 0 || modelPct >= 100) return null;
  const model = modelPct / 100;
  const implied = 1 / odds;
  const edge = model - implied;
  const ev = model * (odds - 1) - (1 - model);
  const fairOdds = 1 / model;
  const kelly = clamp(ev / (odds - 1), 0, 0.25); // full Kelly, capped at 25% of bankroll
  const verdict = confidence === "Low" ? "Too uncertain — NO BET"
    : edge < 0.03 ? "No value — NO BET (edge under 3%)"
    : ev > 0 ? "Potential value" : "No value — NO BET";
  const opening = parseFloat(row.opening), current = parseFloat(row.current);
  const movement = Number.isFinite(opening) && Number.isFinite(current) && opening > 0
    ? ((current - opening) / opening) * 100 : null;
  return { odds, model, implied, edge, ev, fairOdds, kelly, verdict, movement };
}
const confidenceOf = (a: Analysis) => a.fields.p9_confidence || a.fields.p8_confidence || "";
const hasFinalScore = (a: Analysis) =>
  Number.isFinite(parseFloat(a.fields.p10_final_a ?? "")) && Number.isFinite(parseFloat(a.fields.p10_final_b ?? ""));
function predictedProbs(a: Analysis) {
  const h = numVal(a, "p7_home"), d = numVal(a, "p7_draw"), aw = numVal(a, "p7_away");
  if (h !== null && d !== null && aw !== null && h + d + aw > 0)
    return { home: h / 100, draw: d / 100, away: aw / 100, source: "manual Phase 7" };
  const eng = engineFromFields(a.fields);
  if (eng) return { ...eng.blended, source: "prediction engine" };
  return null;
}
type PerfStats = ReturnType<typeof performanceStats>;
function performanceStats(list: Analysis[]) {
  const reviewed = list.filter(hasFinalScore);
  let outcomeCorrect = 0, outcomeN = 0, bttsCorrect = 0, bttsN = 0, overCorrect = 0, overN = 0;
  let homePredSum = 0, homeActual = 0, goalsPredSum = 0, goalsActualSum = 0, goalsN = 0;
  const byComp = new Map<string, { n: number; correct: number; outcomeN: number }>();
  for (const a of reviewed) {
    const fa = parseFloat(a.fields.p10_final_a), fb = parseFloat(a.fields.p10_final_b);
    const actual = fa > fb ? "home" : fa === fb ? "draw" : "away";
    const pred = predictedProbs(a);
    const comp = a.competition.trim() || "No competition entered";
    const bucket = byComp.get(comp) || { n: 0, correct: 0, outcomeN: 0 };
    bucket.n++;
    if (pred) {
      const pick = pred.home >= pred.draw && pred.home >= pred.away ? "home" : pred.draw >= pred.away ? "draw" : "away";
      outcomeN++; bucket.outcomeN++;
      if (pick === actual) { outcomeCorrect++; bucket.correct++; }
      homePredSum += pred.home; if (actual === "home") homeActual++;
    }
    const eng = engineFromFields(a.fields);
    const bttsPred = numVal(a, "p7_btts") !== null ? (numVal(a, "p7_btts") as number) / 100 : eng?.poisson.btts;
    if (bttsPred !== undefined && bttsPred !== null) {
      bttsN++; if ((bttsPred >= 0.5) === (fa > 0 && fb > 0)) bttsCorrect++;
    }
    const overPred = eng?.poisson.over["2.5"] ?? (numVal(a, "p7_total3") !== null ? (numVal(a, "p7_total3") as number) / 100 : undefined);
    if (overPred !== undefined) { overN++; if ((overPred >= 0.5) === (fa + fb > 2.5)) overCorrect++; }
    if (eng) { goalsPredSum += eng.rawLa + eng.rawLb; goalsActualSum += fa + fb; goalsN++; }
    byComp.set(comp, bucket);
  }
  return {
    reviewed: reviewed.length, outcomeCorrect, outcomeN, bttsCorrect, bttsN, overCorrect, overN,
    avgHomePred: outcomeN ? homePredSum / outcomeN : null,
    homeWinRate: outcomeN ? homeActual / outcomeN : null,
    avgGoalsPred: goalsN ? goalsPredSum / goalsN : null,
    avgGoalsActual: goalsN ? goalsActualSum / goalsN : null, goalsN,
    byComp: [...byComp.entries()].map(([name, v]) => ({ name, ...v })),
  };
}
function evidenceChain(a: Analysis | null) {
  const has = (keys: string[]) => !!a && keys.some((k) => (a.fields[k] || "").trim() !== "");
  const phaseHas = (n: number) => !!a && phaseStarted(a, PHASES[n - 1]);
  return [
    { label: "Fundamental situation", done: has(["p1_managerial_a", "p1_managerial_b", "p1_pressure_a", "p1_pressure_b", "p1_financial_a", "p1_financial_b", "p1_positions_a", "p1_positions_b"]) },
    { label: "Team motivation", done: has(["p1_motivation_a", "p1_motivation_b", "p1_pressure_a", "p1_pressure_b"]) },
    { label: "Tactical setup", done: phaseHas(4) },
    { label: "Statistical performance", done: phaseHas(5) || phaseHas(2) },
    { label: "Matchup analysis", done: has(["p4_exploit_a", "p4_exploit_b", "p4_mismatch", "matchup_verdict"]) },
    { label: "Probability estimation", done: !!a && !!engineFromFields(a.fields) || has(["p7_home", "p7_draw", "p7_away"]) },
    { label: "Betting value", done: !!a && betRows(a).length > 0 },
    { label: "Final verdict", done: phaseHas(9) },
  ];
}
function downloadFile(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url; link.download = name;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
const csvCell = (v: string) => `"${String(v ?? "").replaceAll('"', '""')}"`;

/* Generate a phase verdict from ONLY what the user typed in that phase. */
function generateVerdict(a: Analysis, p: PhaseDef, side: "a" | "b"): string {
  const teamA = a.teamA.trim() || "Team A";
  const teamB = a.teamB.trim() || "Team B";
  const team = side === "a" ? teamA : teamB;
  const clean = (s: string) => s.trim().replace(/\s+/g, " ").replace(/[.。]+$/, "");
  const isNoData = (s: string) => /^no reliable data\.?$/i.test(s.trim());
  const label = (f: FieldDef) => f.label
    .replaceAll("Team A", teamA).replaceAll("Team B", teamB)
    .replace("Expected goals A vs B", `Expected goals ${teamA} vs ${teamB}`);
  const parts: string[] = [];
  const noData: string[] = [];
  const add = (f: FieldDef, raw: string, prefix = "") => {
    const v = (raw || "").trim();
    if (!v) return;
    if (isNoData(v)) { noData.push(label(f).toLowerCase()); return; }
    const suffix = f.kind === "number" && f.label.includes("%") && !v.endsWith("%") ? "%" : "";
    parts.push(`${prefix}${label(f)}: ${clean(v)}${suffix}.`);
  };
  if (p.n === 7) {
    const byKey = Object.fromEntries(p.fields.map((f) => [f.key, f]));
    const mine = side === "a"
      ? [["p7_xg_a", `Expected goals — ${team}`], ["p7_home", `P(${team} win)`], ["p7_a_scores", `P(${team} scores)`]]
      : [["p7_xg_b", `Expected goals — ${team}`], ["p7_away", `P(${team} win)`], ["p7_b_scores", `P(${team} scores)`]];
    for (const [k, lab] of mine) {
      const v = (a.fields[k] || "").trim();
      if (v && !isNoData(v)) parts.push(`${lab}: ${clean(v)}${lab.startsWith("P(") && !v.endsWith("%") ? "%" : ""}.`);
      else if (v) noData.push(lab.toLowerCase());
    }
    for (const k of ["p7_draw", "p7_btts", "p7_total0", "p7_total1", "p7_total2", "p7_total3", "p7_first_half", "p7_outside_claim"])
      add(byKey[k], a.fields[k] || "", "Match: ");
  } else if (p.n === 9) {
    for (const f of p.fields) {
      if (f.key === "p9_verdict_a" || f.key === "p9_verdict_b") {
        if (f.key.endsWith(`_${side}`)) add(f, a.fields[f.key] || "");
      } else add(f, a.fields[f.key] || "", "Match: ");
    }
  } else {
    for (const f of p.fields) {
      if (f.shared) add(f, a.fields[f.key] || "", "Match: ");
      else add(f, a.fields[`${f.key}_${side}`] || "");
    }
  }
  if (parts.length === 0 && noData.length === 0)
    return `${team}: No information filled in for Phase ${p.n} (${p.title}) yet, so no verdict can be drawn from evidence. Too volatile / not enough evidence.`;
  let out = `${team} — Phase ${p.n} (${p.title}) verdict: ${parts.join(" ")}`;
  if (noData.length) out += ` No reliable data for: ${noData.join(", ")}.`;
  if (parts.length === 0) out += " Not enough evidence for a verdict in this phase yet.";
  return out;
}

/* ---------------- Persistence (user asked to save & keep analyses) ---------------- */
const LS_ANALYSES = "football-analysis-record-v1";
const LS_SETTINGS = "football-analysis-settings-v1";
function loadAnalyses(): Analysis[] {
  try {
    const raw = localStorage.getItem(LS_ANALYSES);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x) => x && typeof x.id === "string" && x.fields && typeof x.fields === "object")
      .map((x) => ({ competition: "", date: "", venue: "", mode: "Pre-match" as Mode, teamA: "", teamB: "", ...x }));
  } catch { return []; }
}
function storeAnalyses(list: Analysis[]) {
  try { localStorage.setItem(LS_ANALYSES, JSON.stringify(list)); } catch { /* storage full/blocked */ }
}
function loadSettings(): { themeId?: string; accentName?: string; fontSize?: string; apiProvider?: string; apiKey?: string; footballDataToken?: string; apiFootballKey?: string } {
  try { return JSON.parse(localStorage.getItem(LS_SETTINGS) || "{}"); } catch { return {}; }
}

/* ---------------- Reliable-source auto-fill (main app) ----------------
   Real fetch() only. TheSportsDB free public API (test key 3, no signup),
   OpenLigaDB as a German-league backup, plus optional user keys.
   Nothing is invented: fields a source does not return are left as
   "No reliable data from connected source — enter manually". */
const TSDB = "https://www.thesportsdb.com/api/v1/json/3";
const NO_DATA = "No reliable data from connected source — enter manually";
type ApiKeys = { footballDataToken: string; apiFootballKey: string };
function loadApiKeys(): ApiKeys {
  const s = loadSettings();
  if (s.footballDataToken || s.apiFootballKey)
    return { footballDataToken: s.footballDataToken || "", apiFootballKey: s.apiFootballKey || "" };
  // Migrate keys saved by older versions of this app on this device.
  if (s.apiKey)
    return s.apiProvider === "football-data.org"
      ? { footballDataToken: s.apiKey, apiFootballKey: "" }
      : { footballDataToken: "", apiFootballKey: s.apiKey };
  try {
    const p = JSON.parse(localStorage.getItem("recreatedApiKeys") || "{}");
    return { footballDataToken: p.footballDataToken || "", apiFootballKey: p.apiFootballKey || "" };
  } catch { return { footballDataToken: "", apiFootballKey: "" }; }
}
async function fetchJson(url: string, init?: RequestInit): Promise<any> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 14000);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally { clearTimeout(timer); }
}
type SourceTeam = {
  idTeam?: string; strTeam: string; strLeague?: string; strCountry?: string;
  strStadium?: string; intFormedYear?: string; strManager?: string; idLeague?: string;
  strSport?: string; source: string;
};
type SourceEvent = {
  idEvent?: string; strEvent?: string; dateEvent?: string; strTime?: string; strVenue?: string;
  strLeague?: string; strSeason?: string; intHomeScore?: string | null; intAwayScore?: string | null;
  strHomeTeam?: string; strAwayTeam?: string; idHomeTeam?: string; idAwayTeam?: string;
};
type TeamBundle = {
  team: SourceTeam; last: SourceEvent[]; next: SourceEvent[];
  players: { strPlayer?: string; strPosition?: string }[];
  tableRow: Record<string, string> | null; fetchedAt: string; notes: string[];
};
async function searchSportsDb(query: string): Promise<SourceTeam[]> {
  const data = await fetchJson(`${TSDB}/searchteams.php?t=${encodeURIComponent(query.trim())}`);
  const teams: any[] = Array.isArray(data?.teams) ? data.teams : [];
  return teams
    .filter((t) => !t.strSport || /soccer/i.test(t.strSport))
    .map((t) => ({ ...t, source: "TheSportsDB" }));
}
async function searchOpenLiga(query: string): Promise<SourceTeam[]> {
  // Backup for German leagues only (free, no key).
  const q = query.trim().toLowerCase();
  const out: SourceTeam[] = [];
  for (const [league, label] of [["bl1", "Bundesliga"], ["bl2", "2. Bundesliga"]] as const) {
    for (const season of [2025, 2024]) {
      try {
        const data = await fetchJson(`https://api.openligadb.de/getavailableteams/${league}/${season}`);
        if (!Array.isArray(data)) continue;
        for (const t of data) {
          const name = String(t.teamName || "");
          if (name.toLowerCase().includes(q) || q.includes(name.toLowerCase()))
            out.push({ strTeam: name, strLeague: `${label} (OpenLigaDB ${season})`, strCountry: "Germany", source: "OpenLigaDB" });
        }
        if (out.length) return out;
      } catch { /* try next */ }
    }
  }
  return out;
}
async function fetchTeamBundle(team: SourceTeam): Promise<TeamBundle> {
  const fetchedAt = new Date().toLocaleString();
  const notes: string[] = [];
  if (!team.idTeam) return { team, last: [], next: [], players: [], tableRow: null, fetchedAt, notes: ["Source returned the team name only — no fixtures/results endpoint for it."] };
  const safe = async (label: string, url: string) => {
    try { return await fetchJson(url); }
    catch { notes.push(`${label}: source error — check internet / CORS.`); return null; }
  };
  const [lastData, nextData, playersData] = await Promise.all([
    safe("Last results", `${TSDB}/eventslast.php?id=${encodeURIComponent(team.idTeam)}`),
    safe("Next fixtures", `${TSDB}/eventsnext.php?id=${encodeURIComponent(team.idTeam)}`),
    safe("Squad", `${TSDB}/lookup_all_players.php?id=${encodeURIComponent(team.idTeam)}`),
  ]);
  const last: SourceEvent[] = Array.isArray(lastData?.results) ? lastData.results : [];
  const next: SourceEvent[] = Array.isArray(nextData?.events) ? nextData.events : [];
  const players = Array.isArray(playersData?.player) ? playersData.player : [];
  let tableRow: Record<string, string> | null = null;
  if (team.idLeague) {
    const now = new Date();
    const y = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
    const seasons = [...new Set([
      last.find((e) => e.strSeason)?.strSeason || "",
      next.find((e) => e.strSeason)?.strSeason || "",
      `${y}-${y + 1}`, "2025-2026", `${y - 1}-${y}`, "2024-2025",
    ].filter(Boolean))];
    for (const season of seasons) {
      const tableData = await safe("League table", `${TSDB}/lookuptable.php?l=${encodeURIComponent(team.idLeague)}&s=${encodeURIComponent(season)}`);
      const rows: any[] = Array.isArray(tableData?.table) ? tableData.table : [];
      tableRow = rows.find((r) => String(r.idTeam) === String(team.idTeam) ||
        String(r.strTeam || "").toLowerCase() === team.strTeam.toLowerCase()) || null;
      if (tableRow) break;
    }
    if (!tableRow) notes.push("League table not returned for this team/season — position left as no reliable data.");
  }
  return { team, last, next, players, tableRow, fetchedAt, notes };
}
function resultLines(bundle: TeamBundle) {
  const id = String(bundle.team.idTeam || "");
  return bundle.last
    .filter((e) => e.intHomeScore !== null && e.intHomeScore !== undefined && e.intAwayScore !== null && e.intAwayScore !== undefined)
    .map((e) => {
      const isHome = String(e.idHomeTeam) === id || (e.strHomeTeam || "").toLowerCase() === bundle.team.strTeam.toLowerCase();
      const gf = parseInt(String(isHome ? e.intHomeScore : e.intAwayScore), 10);
      const ga = parseInt(String(isHome ? e.intAwayScore : e.intHomeScore), 10);
      const opp = isHome ? e.strAwayTeam : e.strHomeTeam;
      return { e, isHome, gf, ga, opp: opp || "Opponent", outcome: gf > ga ? "W" : gf === ga ? "D" : "L" };
    })
    .filter((r) => Number.isFinite(r.gf) && Number.isFinite(r.ga));
}
const mean = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
const sdOf = (xs: number[]) => {
  const m = mean(xs);
  return m === null || xs.length < 2 ? null : Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / xs.length);
};
/** Build auto-filled fields from two fetched bundles. Only returned data is used. */
function buildAutoFields(a: TeamBundle, b: TeamBundle): Record<string, string> {
  const f: Record<string, string> = {};
  const src = (bundle: TeamBundle) => `Source: ${bundle.team.source}, fetched ${bundle.fetchedAt}`;
  const bothSrc = `Source: ${a.team.source}${b.team.source !== a.team.source ? ` + ${b.team.source}` : ""}, fetched ${a.fetchedAt}`;
  const bundles: [TeamBundle, "a" | "b"][] = [[a, "a"], [b, "b"]];
  const stats: Record<"a" | "b", { gfMean: number | null; gaMean: number | null }> = {
    a: { gfMean: null, gaMean: null }, b: { gfMean: null, gaMean: null },
  };
  // Phase 1 shared
  const nextA = a.next[0];
  f.p1_competition_stage = [a.team.strLeague, b.team.strLeague && b.team.strLeague !== a.team.strLeague ? b.team.strLeague : ""]
    .filter(Boolean).join(" / ") || NO_DATA;
  f.p1_date_venue_home = nextA
    ? `Next ${a.team.strTeam} fixture from source: ${nextA.dateEvent || "date not returned"}${nextA.strTime ? ` ${nextA.strTime}` : ""} — ${nextA.strEvent || ""}${nextA.strVenue ? ` at ${nextA.strVenue}` : ""}. Home stadium: ${a.team.strStadium || NO_DATA}.`
    : `Home stadium: ${a.team.strStadium || NO_DATA}. Upcoming fixture: ${NO_DATA}.`;
  f.p1_weather = NO_DATA + " (weather is not returned by the connected source)";
  f.p1_referee = NO_DATA + " (referee is not returned by the connected source)";
  f.source_p1 = bothSrc;
  for (const [bundle, side] of bundles) {
    const t = bundle.team;
    const rows = resultLines(bundle);
    const gf = rows.map((r) => r.gf), ga = rows.map((r) => r.ga);
    stats[side] = { gfMean: mean(gf), gaMean: mean(ga) };
    const upcoming = bundle.next.slice(0, 3).map((e) =>
      `${e.dateEvent || "?"} ${e.strEvent || ""}${e.strVenue ? ` (${e.strVenue})` : ""}`).join("\n");
    // Phase 1 per team
    f[`p1_positions_${side}`] = bundle.tableRow
      ? `Position ${bundle.tableRow.intRank || "?"} in ${t.strLeague || "league"} — ${bundle.tableRow.intPoints || "?"} pts, GD ${bundle.tableRow.intGoalDifference || "?"}, played ${bundle.tableRow.intPlayed || "?"}. Country: ${t.strCountry || "not returned"}. Founded: ${t.intFormedYear || "not returned"}. Stadium: ${t.strStadium || "not returned"}.`
      : `League: ${t.strLeague || "not returned"}. Country: ${t.strCountry || "not returned"}. Founded: ${t.intFormedYear || "not returned"}. Stadium: ${t.strStadium || "not returned"}. League position/points: ${NO_DATA}.`;
    f[`p1_managerial_${side}`] = t.strManager ? `Manager returned by source: ${t.strManager}.` : NO_DATA;
    f[`p1_upcoming_${side}`] = upcoming || NO_DATA;
    f[`p1_injuries_${side}`] = NO_DATA + " (injuries/suspensions are not returned)";
    f[`p1_lineups_${side}`] = NO_DATA + " (lineups are not returned)";
    f[`p1_congestion_${side}`] = rows.length
      ? `Last result dates from source: ${rows.map((r) => r.e.dateEvent).filter(Boolean).join(", ")}. Count congestion from these dates.`
      : NO_DATA;
    // Phase 2
    const line = (r: ReturnType<typeof resultLines>[number]) =>
      `${r.e.dateEvent || ""} ${r.outcome} ${r.gf}-${r.ga} vs ${r.opp} (${r.isHome ? "home" : "away"})${r.e.strLeague ? ` — ${r.e.strLeague}` : ""}`;
    f[`p2_last5_${side}`] = rows.length ? rows.slice(0, 5).map(line).join("\n") : NO_DATA;
    f[`p2_last10_${side}`] = rows.length > 5 ? rows.slice(0, 10).map(line).join("\n")
      : rows.length ? `Source returned only ${rows.length} recent result(s) — see Last 5. More: ${NO_DATA}.` : NO_DATA;
    const home = rows.filter((r) => r.isHome), away = rows.filter((r) => !r.isHome);
    const split = (rs: typeof rows, label: string) => rs.length
      ? `${label}: ${rs.map((r) => r.outcome).join("")} (${rs.length} matches, GF ${rs.reduce((s, r) => s + r.gf, 0)}, GA ${rs.reduce((s, r) => s + r.ga, 0)})`
      : `${label}: no ${label.toLowerCase()} matches in returned results`;
    f[`p2_home_away_${side}`] = rows.length ? `${split(home, "Home")}\n${split(away, "Away")}` : NO_DATA;
    f[`p2_scored_${side}`] = rows.length
      ? `From ${rows.length} returned results: total ${gf.reduce((s, x) => s + x, 0)}, mean ${f2(mean(gf))}/match, median ${f2(median(gf), 1)}. Calculated from real scores above.`
      : NO_DATA;
    f[`p2_conceded_${side}`] = rows.length
      ? `From ${rows.length} returned results: total ${ga.reduce((s, x) => s + x, 0)}, mean ${f2(mean(ga))}/match, median ${f2(median(ga), 1)}. Calculated from real scores above.`
      : NO_DATA;
    f[`p2_clean_failed_${side}`] = rows.length
      ? `Clean sheets: ${rows.filter((r) => r.ga === 0).length}/${rows.length}. Failed to score: ${rows.filter((r) => r.gf === 0).length}/${rows.length}. BTTS: ${rows.filter((r) => r.gf > 0 && r.ga > 0).length}/${rows.length}. Over 2.5 goals: ${rows.filter((r) => r.gf + r.ga > 2.5).length}/${rows.length}. Calculated from returned results.`
      : NO_DATA;
    f[`p2_halves_${side}`] = NO_DATA + " (half-by-half scores are not returned)";
    f[`p2_stability_${side}`] = rows.length >= 2
      ? `SD of goals scored ${f2(sdOf(gf))}, SD of goals conceded ${f2(sdOf(ga))} across ${rows.length} returned results. ${((sdOf(gf) ?? 0) > 1.4) ? "High spread — volatile, trust the mean less." : "Read with the mean/median above."}`
      : NO_DATA;
    // Phase 5 — honest: no xG/PPDA from this source
    for (const k of ["p5_xg", "p5_xga", "p5_shots", "p5_bigchances", "p5_possession", "p5_ppda", "p5_corners"])
      f[`${k}_${side}`] = NO_DATA + " (TheSportsDB does not provide this)";
    f[`p5_conversion_${side}`] = stats[side].gfMean !== null
      ? `Goals mean ${f2(stats[side].gfMean)}/match from returned results. This is goals, NOT xG — conversion vs xG needs real xG entered manually.`
      : NO_DATA;
    f[`p5_distribution_${side}`] = rows.length
      ? `Goals scored per returned match: ${gf.join(", ")} (mean ${f2(mean(gf))}, median ${f2(median(gf), 1)}). Conceded: ${ga.join(", ")} (mean ${f2(mean(ga))}, median ${f2(median(ga), 1)}).`
      : NO_DATA;
    if (stats[side].gfMean !== null) f[`p5n_goals_for_${side}`] = stats[side].gfMean!.toFixed(2);
    if (stats[side].gaMean !== null) f[`p5n_goals_against_${side}`] = stats[side].gaMean!.toFixed(2);
    if (sdOf(gf) !== null) f[`p5n_sd_${side}`] = sdOf(gf)!.toFixed(2);
    // Phase 6 squad
    const byPos = (words: string[]) => bundle.players
      .filter((p) => words.some((w) => (p.strPosition || "").toLowerCase().includes(w)))
      .map((p) => p.strPlayer).filter(Boolean).slice(0, 10).join(", ");
    if (bundle.players.length) {
      f[`p6_attackers_${side}`] = byPos(["forward", "striker", "wing"]) || `Squad returned (${bundle.players.length} players) but no forward positions labelled.`;
      f[`p6_midfielders_${side}`] = byPos(["midfield"]) || "No midfield positions labelled in returned squad.";
      f[`p6_goalkeeper_${side}`] = byPos(["goalkeeper", "keeper"]) || "No goalkeeper labelled in returned squad.";
      f[`p6_creators_${side}`] = `Squad from source: ${bundle.players.filter((p) => p.strPlayer).slice(0, 24).map((p) => `${p.strPlayer}${p.strPosition ? ` (${p.strPosition})` : ""}`).join(", ")}. Judge key players/creators yourself — source returns names/positions only.`;
    } else {
      for (const k of ["p6_attackers", "p6_creators", "p6_midfielders", "p6_goalkeeper"])
        f[`${k}_${side}`] = NO_DATA + " (squad not returned)";
    }
    f[`p6_missing_${side}`] = NO_DATA + " (missing players/injuries are not returned)";
    f[`p6_availability_${side}`] = NO_DATA;
  }
  f.source_p2 = bothSrc; f.source_p5 = bothSrc; f.source_p6 = bothSrc;
  f.source_p4 = `${bothSrc}. Formation/tactics are not returned by the connected source — use the Chrome search buttons in Phase 4, then enter verified info. Nothing invented.`;
  // Phase 3 H2H from returned last events of both teams
  const seen = new Set<string>();
  const meetings = [...a.last, ...b.last].filter((e) => {
    const ids = [String(e.idHomeTeam || ""), String(e.idAwayTeam || "")];
    const isMeeting = ids.includes(String(a.team.idTeam)) && ids.includes(String(b.team.idTeam));
    const key = String(e.idEvent || `${e.dateEvent}-${e.strEvent}`);
    if (!isMeeting || seen.has(key)) return false;
    seen.add(key); return true;
  });
  if (meetings.length) {
    f.p3_meetings = meetings.map((e) =>
      `${e.dateEvent || ""} ${e.strHomeTeam} ${e.intHomeScore ?? "?"}-${e.intAwayScore ?? "?"} ${e.strAwayTeam}${e.strLeague ? ` — ${e.strLeague}` : ""}`).join("\n");
    const scored = meetings.filter((e) => e.intHomeScore != null && e.intAwayScore != null);
    if (scored.length) {
      const totalGoals = scored.reduce((s, e) => s + parseInt(String(e.intHomeScore), 10) + parseInt(String(e.intAwayScore), 10), 0);
      const btts = scored.filter((e) => parseInt(String(e.intHomeScore), 10) > 0 && parseInt(String(e.intAwayScore), 10) > 0).length;
      const over = scored.filter((e) => parseInt(String(e.intHomeScore), 10) + parseInt(String(e.intAwayScore), 10) > 2.5).length;
      f.p3_goals_btts_ou = `From ${scored.length} returned meeting(s): avg goals ${f2(totalGoals / scored.length)}, BTTS ${btts}/${scored.length}, Over 2.5 ${over}/${scored.length}. H2H is context only.`;
    }
  } else {
    f.p3_meetings = "No reliable data from connected source — no meeting between these two teams was in the returned recent results. Enter H2H manually if you have it.";
    f.p3_goals_btts_ou = NO_DATA;
  }
  f.source_p3 = bothSrc;
  // Phase 7 lambda suggestion from goals (explicitly not xG)
  if (stats.a.gfMean !== null && stats.b.gaMean !== null && stats.b.gfMean !== null && stats.a.gaMean !== null) {
    const la = (stats.a.gfMean + stats.b.gaMean) / 2;
    const lb = (stats.b.gfMean + stats.a.gaMean) / 2;
    f.p7_xg_a = la.toFixed(2); f.p7_xg_b = lb.toFixed(2);
    f.auto_lambda_note = `Starting λ suggested from goals in returned results, NOT xG: λ ${a.team.strTeam} = (${f2(stats.a.gfMean)} scored + ${f2(stats.b.gaMean)} conceded by ${b.team.strTeam}) / 2 = ${f2(la)}; λ ${b.team.strTeam} = (${f2(stats.b.gfMean)} + ${f2(stats.a.gaMean)}) / 2 = ${f2(lb)}. Edit freely — small samples are volatile.`;
    f.p7_outside_claim = f.auto_lambda_note;
  } else {
    f.auto_lambda_note = "No λ suggested — source did not return enough scored/conceded results for both teams. Enter λ manually.";
  }
  f.source_p7 = bothSrc;
  f.auto_team_a_id = String(a.team.idTeam || "");
  f.auto_team_b_id = String(b.team.idTeam || "");
  f.auto_source_info = `${bothSrc}. ${[...a.notes, ...b.notes].join(" ")}`.trim();
  f.auto_fetched_at = a.fetchedAt;
  return f;
}
const AUTO_FIELD_PREFIXES = ["p1_", "p2_", "p3_", "p5_", "p5n_", "p6_", "source_p", "auto_"];

/** Search one team: TheSportsDB first, OpenLigaDB backup. Never invents a match. */
async function searchTeamSource(query: string): Promise<{ teams: SourceTeam[]; status: string }> {
  if (!query.trim()) return { teams: [], status: "Type a team name first." };
  try {
    const teams = await searchSportsDb(query);
    if (teams.length) return { teams, status: "" };
    const backup = await searchOpenLiga(query);
    if (backup.length) return { teams: backup, status: "Not on TheSportsDB — found via OpenLigaDB backup (German leagues, name/league only)." };
    return { teams: [], status: "Not found on TheSportsDB or OpenLigaDB. Check spelling, or fill manually — nothing will be invented." };
  } catch {
    return { teams: [], status: "Source error — check internet / CORS. In some previews fetch is blocked; on the live website it can work. Manual filling and Chrome search still work." };
  }
}
/** Try the user's own optional keys; report honestly, keep free-source data either way. */
async function optionalKeyNote(query: string, keys: ApiKeys): Promise<string> {
  const notes: string[] = [];
  if (keys.apiFootballKey.trim()) {
    try {
      const data = await fetchJson(
        `https://v3.football.api-sports.io/teams?search=${encodeURIComponent(query.trim())}`,
        { headers: { "x-apisports-key": keys.apiFootballKey.trim() } });
      const n = Array.isArray(data?.response) ? data.response.length : 0;
      notes.push(n ? `API-Football also returned ${n} team match(es).` : "API-Football returned no team match.");
    } catch { notes.push("API-Football error — check key / internet / CORS. Free-source result kept."); }
  }
  if (keys.footballDataToken.trim()) {
    try {
      await fetchJson("https://api.football-data.org/v4/competitions",
        { headers: { "X-Auth-Token": keys.footballDataToken.trim() } });
      notes.push("football-data.org responded to your token.");
    } catch { notes.push("football-data.org error — usually browser CORS blocking; your token may still be valid. Free-source result kept."); }
  }
  return notes.join(" ");
}
const googleSearchUrl = (query: string) => `https://www.google.com/search?q=${encodeURIComponent(query)}`;

/* ---- Warlord Gemini key persistence ----
   ONE stable primary key + one backup mirror, both in localStorage
   (never sessionStorage). The legacy name is read once for migration so a
   key saved by an older version is carried over, not lost. Nothing except
   the Remove Key button in Settings ever clears these. */
const WARLORD_KEY_STORAGE = "warlord_ai_gemini_key_v1";
const WARLORD_KEY_BACKUP = "warlord_ai_gemini_key_backup_v1";
const WARLORD_KEY_LEGACY = "warlord_gemini_key";
// The Gemini key lives on the server (Netlify env var GEMINI_API_KEY).
// The browser only needs to know whether the server is configured.
const GEMINI_PROXY = "/api/gemini";
const SERVER_KEY = "server";
let serverKeyConfigured = false; // set by the status check on load
function loadWarlordKey(): string {
  return serverKeyConfigured ? SERVER_KEY : "";
}
function storeWarlordKey(key: string) {
  const trimmed = key.trim();
  if (!trimmed) return; // never overwrite a saved key with empty
  try {
    localStorage.setItem(WARLORD_KEY_STORAGE, trimmed);
    localStorage.setItem(WARLORD_KEY_BACKUP, trimmed);
  } catch { /* storage blocked */ }
}
function clearWarlordKey() {
  try {
    localStorage.removeItem(WARLORD_KEY_STORAGE);
    localStorage.removeItem(WARLORD_KEY_BACKUP);
    localStorage.removeItem(WARLORD_KEY_LEGACY);
  } catch { /* ignore */ }
}

type View = "home" | "matches" | "create" | "edit" | "framework" | "settings" | "warlord";

export default function App() {
  const [view, setView] = useState<View>("home");
  const [analyses, setAnalyses] = useState<Analysis[]>(loadAnalyses);
  const [draft, setDraft] = useState<Analysis | null>(null);
  const [setup, setSetup] = useState<Analysis>(blank);
  const [setupError, setSetupError] = useState("");
  const [theme, setTheme] = useState<Theme>(() =>
    THEMES.find((t) => t.id === loadSettings().themeId) || THEMES[0]);
  const [accent, setAccent] = useState(() =>
    ACCENTS.find((a) => a.name === loadSettings().accentName) || ACCENTS[0]);
  const [fontSize, setFontSize] = useState<"Small" | "Medium" | "Large">(() => {
    const s = loadSettings().fontSize;
    return s === "Small" || s === "Large" ? s : "Medium";
  });
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [filterMode, setFilterMode] = useState("All modes");
  const [filterConf, setFilterConf] = useState("All confidence");
  const [filterComp, setFilterComp] = useState("");
  const [filterDate, setFilterDate] = useState("");
  const [apiKeys, setApiKeys] = useState<ApiKeys>(loadApiKeys);
  const [apiSaved, setApiSaved] = useState(false);
  const [dataNotice, setDataNotice] = useState("");
  const [openPhases, setOpenPhases] = useState<Record<number, boolean>>({ 1: true });
  const [openFw, setOpenFw] = useState<Record<string, boolean>>({ rules: true });
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [justSavedAt, setJustSavedAt] = useState<number | null>(null);
  // Warlord AI: key read from localStorage before first render, saved once
  // on this device, then hidden (Edit/Remove in Settings only).
  const [warlordKey, setWarlordKey] = useState<string>(loadWarlordKey);
  const [warlordModel, setWarlordModel] = useState(() => {
    try { return localStorage.getItem("warlord_gemini_model") || "gemini-2.5-flash"; }
    catch { return "gemini-2.5-flash"; }
  });
  const [warlordMessages, setWarlordMessages] = useState<WarlordMessage[]>([]);
  const saveWarlordKey = (key: string, model: string) => {
    const trimmed = key.trim();
    if (!trimmed) return; // an empty save must never wipe the saved key
    setWarlordKey(trimmed); setWarlordModel(model);
    storeWarlordKey(trimmed);
    try {
      localStorage.setItem("warlord_gemini_model", model);
    } catch { /* storage blocked */ }
  };
  const removeWarlordKey = () => {
    setWarlordKey("");
    clearWarlordKey();
  };
  const topRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    fetch(GEMINI_PROXY).then((r) => r.json()).then((d) => {
      serverKeyConfigured = !!d?.configured;
      setWarlordKey(serverKeyConfigured ? SERVER_KEY : "");
      if (serverKeyConfigured) clearWarlordKey(); // drop any key copies left in this browser
    }).catch(() => { serverKeyConfigured = false; setWarlordKey(""); }); // server unreachable: show not connected
  }, []);

  // Recovery guard: if state is ever empty but a key is saved on this
  // device (another tab, remount, navigation), restore it — never prompt
  // again. Only fills from storage; never clears state or storage.
  useEffect(() => {
    const stored = loadWarlordKey();
    if (stored && stored !== warlordKey) setWarlordKey(stored);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === WARLORD_KEY_STORAGE || e.key === WARLORD_KEY_BACKUP) {
        const stored = loadWarlordKey();
        if (stored) setWarlordKey(stored);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    try {
      const prev = loadSettings();
      localStorage.setItem(LS_SETTINGS, JSON.stringify(
        { ...prev, themeId: theme.id, accentName: accent.name, fontSize }));
    } catch { /* ignore */ }
  }, [theme, accent, fontSize]);
  const saveApiSettings = () => {
    try {
      localStorage.setItem(LS_SETTINGS, JSON.stringify(
        { ...loadSettings(), themeId: theme.id, accentName: accent.name, fontSize,
          footballDataToken: apiKeys.footballDataToken.trim(), apiFootballKey: apiKeys.apiFootballKey.trim() }));
      setApiSaved(true);
    } catch { setApiSaved(false); }
  };
  const importAnalyses = (file: File) => {
    file.text().then((text) => {
      try {
        const parsed = JSON.parse(text);
        const incoming: unknown[] = Array.isArray(parsed) ? parsed : [parsed];
        const valid = incoming.filter((x): x is Analysis =>
          !!x && typeof x === "object" && typeof (x as Analysis).id === "string" &&
          !!(x as Analysis).fields && typeof (x as Analysis).fields === "object")
          .map((x) => ({ competition: "", date: "", venue: "", mode: "Pre-match" as Mode, teamA: "", teamB: "", ...x }));
        if (valid.length === 0) { setDataNotice("No valid analyses found in that file."); return; }
        const merged = [...valid, ...analyses.filter((a) => !valid.some((v) => v.id === a.id))];
        storeAnalyses(merged); setAnalyses(merged);
        setDataNotice(`Imported ${valid.length} ${valid.length === 1 ? "analysis" : "analyses"}.`);
        setNotice(`Imported ${valid.length} ${valid.length === 1 ? "analysis" : "analyses"}.`);
      } catch { setDataNotice("That file could not be read as analysis JSON."); }
    }).catch(() => setDataNotice("That file could not be read."));
  };
  const exportCsv = () => {
    const rows = [["Team A", "Team B", "Competition", "Date", "Venue", "Mode", "Confidence", "Phases started", "Final score", "Last saved"]];
    for (const a of analyses) rows.push([a.teamA, a.teamB, a.competition, a.date, a.venue, a.mode,
      confidenceOf(a), `${startedCount(a)}/10`,
      hasFinalScore(a) ? `${a.fields.p10_final_a}-${a.fields.p10_final_b}` : "",
      a.savedAt ? new Date(a.savedAt).toISOString() : ""]);
    downloadFile("football-analyses.csv", rows.map((r) => r.map(csvCell).join(",")).join("\n"), "text/csv");
  };

  const go = (v: View) => { setView(v); topRef.current?.scrollIntoView(); window.scrollTo(0, 0); };

  // Step 1 of every new analysis: create the teams first.
  const startNew = () => {
    setSetup(blank()); setSetupError(""); setSaveError(""); go("create");
  };
  const createFromSetup = () => {
    if (!setup.teamA.trim() || !setup.teamB.trim()) {
      setSetupError("Add both team names first — e.g. Real Madrid and Barcelona.");
      window.scrollTo(0, 0); return;
    }
    setSetupError("");
    setDraft({ ...setup, teamA: setup.teamA.trim(), teamB: setup.teamB.trim(), fields: {} });
    setOpenPhases({ 1: true }); setJustSavedAt(null); go("edit");
  };
  const openAnalysis = (a: Analysis) => {
    setDraft({ ...a, fields: { ...a.fields } });
    setOpenPhases({ 1: true }); setSaveError(""); setJustSavedAt(null); go("edit");
  };
  const savedVersion = draft ? analyses.find((a) => a.id === draft.id) : undefined;
  const dirty = !!draft && (!savedVersion ||
    JSON.stringify({ ...draft, savedAt: savedVersion.savedAt }) !== JSON.stringify(savedVersion));
  const saveDraft = () => {
    if (!draft) return;
    if (!draft.teamA.trim() || !draft.teamB.trim()) {
      setSaveError("Both team names are needed before saving. Check the top of the analysis.");
      window.scrollTo(0, 0); return;
    }
    setSaveError("");
    const now = Date.now();
    const toSave: Analysis = { ...draft, fields: { ...draft.fields }, savedAt: now };
    const i = analyses.findIndex((a) => a.id === draft.id);
    const next = i >= 0
      ? analyses.map((a) => (a.id === draft.id ? toSave : a))
      : [toSave, ...analyses];
    // Manual save: this press is what writes to the record on this device.
    storeAnalyses(next);
    setAnalyses(next);
    setDraft(toSave);
    setJustSavedAt(now);
    setNotice(`Saved ✓ ${fmtTime(now)} — ${titleOf(toSave)} is in your Matches record.`);
  };
  const deleteAnalysis = (id: string) => {
    const next = analyses.filter((a) => a.id !== id);
    storeAnalyses(next); setAnalyses(next);
    if (draft?.id === id) setDraft(null);
    setConfirmDelete(null); setNotice("Analysis deleted.");
  };
  // Warlord AI hand-off: open as the working draft (manual Save still applies),
  // or save straight into the main Matches record when the user presses Save there.
  const openWarlordAnalysis = (a: Analysis) => {
    setDraft({ ...a, fields: { ...a.fields } });
    setOpenPhases({ 1: true }); setSaveError(""); setJustSavedAt(null); go("edit");
  };
  const saveWarlordAnalysis = (a: Analysis): Analysis => {
    const toSave: Analysis = { ...a, fields: { ...a.fields }, savedAt: Date.now() };
    const i = analyses.findIndex((x) => x.id === a.id);
    const next = i >= 0 ? analyses.map((x) => (x.id === a.id ? toSave : x)) : [toSave, ...analyses];
    storeAnalyses(next); setAnalyses(next); setDraft(toSave); setJustSavedAt(toSave.savedAt ?? null);
    setNotice(`Saved ✓ ${fmtTime(toSave.savedAt)} — ${titleOf(toSave)} is in your Matches record.`);
    return toSave;
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return analyses.filter((a) =>
      (!q || [a.teamA, a.teamB, a.competition].join(" ").toLowerCase().includes(q)) &&
      (filterMode === "All modes" || a.mode === filterMode) &&
      (filterConf === "All confidence" || confidenceOf(a) === filterConf) &&
      (!filterComp.trim() || a.competition.toLowerCase().includes(filterComp.trim().toLowerCase())) &&
      (!filterDate || a.date === filterDate));
  }, [analyses, search, filterMode, filterConf, filterComp, filterDate]);

  const vars = {
    "--bg": theme.surface2, "--surface": theme.surface, "--surface2": theme.surface2,
    "--input": theme.input, "--text": theme.text, "--muted": theme.muted,
    "--border": theme.border, "--accent": accent.value, "--accent-text": accent.text,
    "--page-text": theme.pageText, "--page-muted": theme.pageMuted,
    background: view === "warlord" ? "#f7f7f5" : theme.bg, color: theme.pageText,
    fontSize: fontSize === "Small" ? 14.5 : fontSize === "Large" ? 18 : 16,
    paddingTop: "var(--safe-area-inset-top)",
  } as React.CSSProperties;

  const card = "rounded-[22px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-[0_1px_2px_rgba(0,0,0,.18),0_16px_40px_-24px_rgba(0,0,0,.55)] backdrop-blur-md";
  const accentBtn = "btn-primary rounded-full font-semibold";

  return (
    <div className={`min-h-dvh overflow-x-clip ${theme.light ? "light-theme" : ""}`} style={vars}>
      <div ref={topRef} className={view === "warlord" ? "" : `mx-auto w-full max-w-[580px] px-4 sm:px-5 ${view === "edit" ? "pb-56" : "pb-36"}`}>
        {/* Persistent top bar — Warlord AI entry on every page (Warlord itself is full-screen with its own header) */}
        {view !== "warlord" && (
        <header className="glass sticky z-50 -mx-4 flex items-center gap-2.5 px-4 py-2.5 sm:-mx-5 sm:px-5"
          style={{
            top: "var(--safe-area-inset-top)",
            background: theme.light ? "rgba(250,250,251,.94)" : "rgba(11,12,17,.94)",
            borderBottom: "1px solid var(--border)",
          }}>
              <span className="display min-w-0 flex-1 truncate text-[15px] font-semibold text-[var(--page-text)]">
                Football Intelligence
              </span>
              <button onClick={() => go("warlord")} aria-label="Open Warlord AI"
                className="flex shrink-0 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] py-1.5 pl-1.5 pr-3.5 text-[var(--text)] shadow-[0_6px_20px_-8px_rgba(99,102,241,.55)]">
                <span className="w-mark h-7 w-7 rounded-full text-[13px]">W</span>
                <span className="t-sm font-semibold">Warlord AI</span>
                {warlordKey && <span className="h-2 w-2 rounded-full bg-[#4CC38A]" aria-hidden />}
              </button>
        </header>
        )}
        {view === "home" && (
          <HomeView
            analyses={analyses} card={card} accentBtn={accentBtn}
            onNew={startNew} onFramework={() => go("framework")}
            onOpen={openAnalysis} onMatches={() => go("matches")}
            onWarlord={() => go("warlord")} warlordKey={warlordKey}
          />
        )}
        {view === "warlord" && (
          <WarlordErrorBoundary onBack={() => go("home")}>
          <WarlordView
            card={card} accentBtn={accentBtn}
            geminiKey={warlordKey} model={warlordModel}
            messages={warlordMessages} setMessages={setWarlordMessages}
            currentDraft={draft}
            onBack={() => go("home")} onGoSettings={() => go("settings")}
            onOpenAnalysis={openWarlordAnalysis} onSaveAnalysis={saveWarlordAnalysis}
            onDraftReady={(a) => setDraft({ ...a, fields: { ...a.fields } })}
          />
          </WarlordErrorBoundary>
        )}
        {view === "matches" && (
          <section className="pt-5">
            <h1 className="display text-[clamp(1.7rem,7vw,2.3rem)] font-black uppercase leading-none">My Analyses Record</h1>
            <p className="t-sm mt-2 text-[var(--page-muted)]">
              {analyses.length === 0 ? "Nothing saved yet. Your saved analyses will stay here." :
                `${analyses.length} saved on this device. Tap one to reopen it exactly as you left it.`}
            </p>
            {notice && (
              <p className="t-sm mt-3 flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 font-semibold text-[var(--text)]">
                <Check size={16} className="shrink-0 text-[var(--accent)]" /> {notice}
              </p>
            )}
            <label className="mt-4 flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--input)] px-4 py-1 text-[var(--text)]">
              <Search size={17} className="shrink-0 text-[var(--muted)]" />
              <input value={search} onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by team name…" aria-label="Search by team name"
                className="w-full bg-transparent py-2.5 outline-none placeholder:text-[var(--muted)]" />
              {search && <button onClick={() => setSearch("")} className="t-sm shrink-0 font-bold text-[var(--accent)]">Clear</button>}
            </label>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <select aria-label="Filter by mode" className="field t-sm" value={filterMode} onChange={(e) => setFilterMode(e.target.value)}>
                {["All modes", "Pre-match", "Live", "Post-match"].map((m) => <option key={m}>{m}</option>)}
              </select>
              <select aria-label="Filter by confidence" className="field t-sm" value={filterConf} onChange={(e) => setFilterConf(e.target.value)}>
                {["All confidence", "Low", "Medium", "High"].map((m) => <option key={m}>{m}</option>)}
              </select>
              <input aria-label="Filter by competition" className="field t-sm" placeholder="Competition…" value={filterComp} onChange={(e) => setFilterComp(e.target.value)} />
              <input aria-label="Filter by date" type="date" className="field t-sm" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} />
            </div>
            {(filterMode !== "All modes" || filterConf !== "All confidence" || filterComp || filterDate || search) && (
              <button className="t-sm mt-2 font-bold text-[var(--accent)]"
                onClick={() => { setSearch(""); setFilterMode("All modes"); setFilterConf("All confidence"); setFilterComp(""); setFilterDate(""); }}>
                Clear all filters — showing {filtered.length} of {analyses.length}
              </button>
            )}

            <div className={`${card} mt-4 p-4`}>
              <h2 className="t-body flex items-center gap-2 font-extrabold"><Download size={17} className="text-[var(--accent)]" /> Backup &amp; data</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                <button disabled={analyses.length === 0} className="t-sm rounded-full border border-[var(--border)] px-4 py-2 font-bold disabled:opacity-40"
                  onClick={() => downloadFile("football-analyses-backup.json", JSON.stringify(analyses, null, 2), "application/json")}>
                  Export all as JSON
                </button>
                <button disabled={analyses.length === 0} className="t-sm rounded-full border border-[var(--border)] px-4 py-2 font-bold disabled:opacity-40" onClick={exportCsv}>
                  Export list as CSV (Excel)
                </button>
                <label className="t-sm inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] px-4 py-2 font-bold">
                  <Upload size={15} /> Import JSON
                  <input type="file" accept="application/json,.json" className="hidden"
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) importAnalyses(f); e.target.value = ""; }} />
                </label>
              </div>
              {dataNotice && <p className="t-sm mt-2.5 font-semibold" role="status">{dataNotice}</p>}
            </div>

            <PerformanceTracker analyses={analyses} card={card} />

            <div className="mt-4 space-y-3">
              {filtered.map((a) => (
                <article key={a.id} className={`${card} p-4`}>
                  <button onClick={() => openAnalysis(a)} className="block w-full text-left">
                    <span className="t-lg block font-extrabold [overflow-wrap:anywhere]">{titleOf(a)}</span>
                    <span className="t-sm mt-1 block text-[var(--muted)] [overflow-wrap:anywhere]">
                      {[a.competition, a.date, a.venue].filter(Boolean).join(" · ") || "No competition / date filled yet"}
                    </span>
                    <span className="mt-3 flex flex-wrap gap-1.5">
                      <Chip>{a.mode}</Chip>
                      <Chip>{startedCount(a)}/10 phases started</Chip>
                      <Chip>{verdictCount(a)}/10 phase verdicts</Chip>
                      {(a.fields.p9_confidence || a.fields.p8_confidence) &&
                        <Chip>Confidence: {a.fields.p9_confidence || a.fields.p8_confidence}</Chip>}
                      {a.fields.p9_outcome?.trim() && <Chip>{a.fields.p9_outcome.trim()}</Chip>}
                    </span>
                    {a.savedAt && (
                      <span className="t-xs mt-2.5 flex items-center gap-1.5 font-semibold text-[var(--muted)]">
                        <Clock size={13} /> Last saved {fmtSaved(a.savedAt)}
                      </span>
                    )}
                  </button>
                  {confirmDelete === a.id ? (
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
                      <span className="t-sm font-semibold">Delete this analysis?</span>
                      <button onClick={() => deleteAnalysis(a.id)} className="t-sm rounded-full bg-[#c0392b] px-3.5 py-1.5 font-bold text-white">Yes, delete</button>
                      <button onClick={() => setConfirmDelete(null)} className="t-sm rounded-full border border-[var(--border)] px-3.5 py-1.5 font-bold">Keep it</button>
                    </div>
                  ) : (
                    <span className="mt-3 flex flex-wrap gap-4">
                      <button onClick={() => downloadFile(`${titleOf(a).replace(/[^\w-]+/g, "-")}.json`, JSON.stringify(a, null, 2), "application/json")}
                        className="t-sm inline-flex items-center gap-1.5 font-semibold text-[var(--accent)]">
                        <Download size={15} /> Export JSON
                      </button>
                      <button onClick={() => setConfirmDelete(a.id)}
                        className="t-sm inline-flex items-center gap-1.5 font-semibold text-[#c0392b]">
                        <Trash2 size={15} /> Delete
                      </button>
                    </span>
                  )}
                </article>
              ))}
              {analyses.length === 0 && (
                <div className={`${card} px-5 py-10 text-center`}>
                  <CircleDot size={34} className="mx-auto text-[var(--accent)]" />
                  <p className="t-body mt-3 font-semibold">No analyses yet. Tap + to start your first one.</p>
                  <button onClick={startNew} className={`${accentBtn} t-body mt-4 px-5 py-2.5`}>Start New Analysis</button>
                </div>
              )}
              {analyses.length > 0 && filtered.length === 0 && (
                <p className="t-body py-8 text-center text-[var(--page-muted)]">No analysis matches those filters.</p>
              )}
            </div>
          </section>
        )}

        {view === "create" && (
          <CreateTeams
            setup={setup} setSetup={setSetup} card={card} accentBtn={accentBtn}
            error={setupError} onContinue={createFromSetup}
            unsavedDraft={draft && dirty ? draft : null}
            onResume={() => go("edit")}
            analyses={analyses}
          />
        )}

        {view === "edit" && draft && (
          <Editor
            draft={draft} setDraft={setDraft} card={card} accentBtn={accentBtn}
            openPhases={openPhases} setOpenPhases={setOpenPhases}
            onSave={saveDraft} saveError={saveError}
            dirty={dirty} justSavedAt={justSavedAt}
            isSaved={analyses.some((a) => a.id === draft.id)}
            onDelete={() => { deleteAnalysis(draft.id); go("matches"); }}
            onBack={() => go("matches")}
            onMatches={() => go("matches")}
            apiKeys={apiKeys}
          />
        )}
        {view === "edit" && !draft && (
          <section className="pt-10 text-center">
            <h1 className="display text-2xl font-black uppercase">Create the Teams</h1>
            <button onClick={startNew} className={`${accentBtn} t-body mt-5 px-5 py-3`}>Start New Analysis</button>
          </section>
        )}

        {view === "framework" && (
          <FrameworkView card={card} open={openFw} setOpen={setOpenFw} onNew={startNew} accentBtn={accentBtn} />
        )}

        {view === "settings" && (
          <section className="pt-5">
            <h1 className="display text-[clamp(1.7rem,7vw,2.3rem)] font-black uppercase leading-none">Settings</h1>

            <h2 className="t-body mt-6 flex items-center gap-2 font-extrabold uppercase tracking-wide">
              <Palette size={18} className="text-[var(--accent)]" /> Background / Theme
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-2.5 min-[420px]:grid-cols-3">
              {THEMES.map((t) => (
                <button key={t.id} onClick={() => setTheme(t)} aria-pressed={theme.id === t.id}
                  className={`rounded-2xl border-2 p-2 text-left text-[var(--text)] ${theme.id === t.id ? "border-[var(--accent)]" : "border-[var(--border)]"}`}
                  style={{ background: "var(--surface)" }}>
                  <span className="block h-12 rounded-xl border border-black/20" style={{ background: t.swatch }} />
                  <span className="t-xs mt-2 flex items-center gap-1 font-bold leading-tight">
                    {theme.id === t.id && <Check size={13} className="shrink-0 text-[var(--accent)]" />}{t.name}
                  </span>
                </button>
              ))}
            </div>
            <p className="t-sm mt-2 text-[var(--page-muted)]">Now using: <b className="text-[var(--page-text)]">{theme.name}</b> — applied everywhere immediately.</p>

            <h2 className="t-body mt-8 flex items-center gap-2 font-extrabold uppercase tracking-wide">
              <Zap size={18} className="text-[var(--accent)]" /> Accent colour
            </h2>
            <div className="mt-3 flex flex-wrap gap-2.5">
              {ACCENTS.map((a) => (
                <button key={a.name} onClick={() => setAccent(a)} aria-label={`Accent ${a.name}`} aria-pressed={accent.name === a.name}
                  className={`flex items-center gap-2 rounded-full border-2 py-1.5 pl-1.5 pr-3.5 font-bold text-[var(--text)] ${accent.name === a.name ? "border-[var(--accent)]" : "border-[var(--border)]"}`}
                  style={{ background: "var(--surface)" }}>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full border border-black/20" style={{ background: a.value, color: a.text }}>
                    {accent.name === a.name && <Check size={15} />}
                  </span>
                  <span className="t-sm">{a.name}</span>
                </button>
              ))}
            </div>

            <h2 className="t-body mt-8 flex items-center gap-2 font-extrabold uppercase tracking-wide">
              <Type size={18} className="text-[var(--accent)]" /> Font size
            </h2>
            <div className="mt-3 grid grid-cols-3 gap-1 rounded-full border border-[var(--border)] bg-[var(--surface2)] p-1">
              {(["Small", "Medium", "Large"] as const).map((s) => (
                <button key={s} onClick={() => setFontSize(s)} aria-pressed={fontSize === s}
                  className={`t-sm rounded-full py-2.5 font-bold ${fontSize === s ? "bg-[var(--accent)] text-[var(--accent-text)]" : "text-[var(--muted)]"}`}>
                  {s}
                </button>
              ))}
            </div>
            <p className="t-body mt-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-[var(--text)]">
              Preview: Probability comes from evidence — never from a big name or high odds.
            </p>

            <h2 className="t-body mt-8 flex items-center gap-2 font-extrabold uppercase tracking-wide">
              <Bot size={18} strokeWidth={1.7} className="text-[var(--accent)]" /> Warlord AI
            </h2>
            <WarlordSettings
              card={card} accentBtn={accentBtn}
              savedKey={warlordKey} model={warlordModel}
              onSave={saveWarlordKey}
              onRemove={removeWarlordKey}
              onOpen={() => go("warlord")}
            />

            <h2 className="t-body mt-8 flex items-center gap-2 font-extrabold uppercase tracking-wide">
              <KeyRound size={18} className="text-[var(--accent)]" /> Football Data API
            </h2>
            <div className={`${card} mt-3 p-4`}>
              <p className="t-sm font-semibold">No key needed: Auto-Fill in a New/Edit Analysis uses TheSportsDB free source (OpenLigaDB backup for German leagues).</p>
              <p className="t-sm mt-1.5 text-[var(--muted)]">Optional: paste your own keys and Auto-Fill will also try them. Stored only in this browser (localStorage). If a provider blocks browser calls (CORS), the app says so and keeps the free-source data — nothing is simulated or invented.</p>
              <label className="mt-3 block">
                <span className="t-sm mb-1.5 block font-extrabold">football-data.org token (X-Auth-Token)</span>
                <input type="password" autoComplete="off" className="field" value={apiKeys.footballDataToken} placeholder="Paste your own token…" onChange={(e) => { setApiKeys({ ...apiKeys, footballDataToken: e.target.value }); setApiSaved(false); }} />
              </label>
              <label className="mt-3 block">
                <span className="t-sm mb-1.5 block font-extrabold">API-Football key (x-apisports-key)</span>
                <input type="password" autoComplete="off" className="field" value={apiKeys.apiFootballKey} placeholder="Paste your own key…" onChange={(e) => { setApiKeys({ ...apiKeys, apiFootballKey: e.target.value }); setApiSaved(false); }} />
              </label>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button onClick={saveApiSettings} className={`${accentBtn} t-sm px-4 py-2`}>Save API settings</button>
                {(apiKeys.footballDataToken || apiKeys.apiFootballKey) && <button onClick={() => { setApiKeys({ footballDataToken: "", apiFootballKey: "" }); setApiSaved(false); }} className="t-sm rounded-full border border-[var(--border)] px-4 py-2 font-bold">Clear keys</button>}
                {apiSaved && <span className="t-sm font-bold text-[#2e7d4f]" role="status">Saved ✓ on this device</span>}
              </div>
              <p className="t-sm mt-3 border-t border-[var(--border)] pt-3 text-[var(--muted)]">Cloud sync and user accounts need a backend and hosting. This version keeps analyses in localStorage with JSON export/import as your backup — no fake cloud.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button disabled={analyses.length === 0} className="t-sm rounded-full border border-[var(--border)] px-4 py-2 font-bold disabled:opacity-40" onClick={() => downloadFile("football-analyses-backup.json", JSON.stringify(analyses, null, 2), "application/json")}>Export all as JSON</button>
                <label className="t-sm inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] px-4 py-2 font-bold">
                  <Upload size={15} /> Import JSON
                  <input type="file" accept="application/json,.json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importAnalyses(f); e.target.value = ""; }} />
                </label>
              </div>
              {dataNotice && <p className="t-sm mt-2.5 font-semibold" role="status">{dataNotice}</p>}
            </div>

            <h2 className="t-body mt-8 flex items-center gap-2 font-extrabold uppercase tracking-wide">
              <Shield size={18} className="text-[var(--accent)]" /> About
            </h2>
            <div className={`${card} mt-3 p-4`}>
              <p className="t-body font-extrabold">Football Analysis Framework v1.0</p>
              <p className="t-sm mt-1 text-[var(--muted)]">Auto-Fill only uses data a connected source actually returns, with source labels. Missing info stays "No reliable data" — use the Chrome search buttons and enter verified info yourself.</p>
              <ol className="mt-3 space-y-2">
                {RULES.map((r, i) => (
                  <li key={i} className="t-sm flex gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[11px] font-black text-[var(--accent-text)]">{i + 1}</span>
                    <span>{r}</span>
                  </li>
                ))}
              </ol>
              <button onClick={() => go("framework")} className="t-sm mt-4 inline-flex items-center gap-1.5 font-bold text-[var(--accent)]">
                <BookOpen size={16} /> Read the full framework
              </button>
            </div>

            <h2 className="t-body mt-8 flex items-center gap-2 font-extrabold uppercase tracking-wide">
              <Trash2 size={18} className="text-[#ff8a7a]" /> Your analyses
            </h2>
            <div className={`${card} mt-3 p-4`}>
              <p className="t-sm text-[var(--muted)]">{analyses.length} saved in your record on this device.</p>
              {confirmClear ? (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="t-sm font-semibold">Delete all {analyses.length} analyses?</span>
                  <button onClick={() => { storeAnalyses([]); setAnalyses([]); setDraft(null); setConfirmClear(false); setNotice("All analyses cleared."); }}
                    className="t-sm rounded-full bg-[#c0392b] px-4 py-2 font-bold text-white">Yes, clear all</button>
                  <button onClick={() => setConfirmClear(false)} className="t-sm rounded-full border border-[var(--border)] px-4 py-2 font-bold">Cancel</button>
                </div>
              ) : (
                <button disabled={analyses.length === 0} onClick={() => setConfirmClear(true)}
                  className="t-sm mt-3 rounded-full border border-[#c0392b] px-4 py-2 font-bold text-[#c0392b] disabled:opacity-40">
                  Clear all analyses
                </button>
              )}
              {notice && <p className="t-sm mt-3 font-semibold">{notice}</p>}
            </div>
          </section>
        )}
      </div>

      {/* 5 fixed bottom nav buttons — hidden while Warlord chat is open */}
      {view !== "warlord" && (
      <nav aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 px-3"
        style={{ paddingBottom: "max(0.7rem, env(safe-area-inset-bottom))" }}>
        <div className="glass mx-auto grid w-full max-w-[520px] grid-cols-5 items-center rounded-[26px] border border-[var(--border)] px-1.5 py-1.5 shadow-[0_18px_44px_-12px_rgba(0,0,0,.6)]"
          style={{ background: theme.light ? "rgba(255,255,255,.78)" : "rgba(18,19,26,.72)" }}>
          <NavBtn label="Home" icon={<Home size={20} strokeWidth={1.7} />} active={view === "home"} onClick={() => go("home")} />
          <NavBtn label="Matches" icon={<ListChecks size={20} strokeWidth={1.7} />} active={view === "matches"} badge={analyses.length} onClick={() => { setNotice(""); go("matches"); }} />
          <div className="flex flex-col items-center">
            <button onClick={startNew} aria-label="New analysis"
              className="btn-primary flex h-11 w-11 items-center justify-center rounded-full">
              <Plus size={22} strokeWidth={2} />
            </button>
            <span className={`mt-0.5 text-[10px] font-medium ${(view === "edit" || view === "create") ? "text-[var(--text)]" : "text-[var(--muted)]"}`}>New</span>
          </div>
          <NavBtn label="Framework" icon={<BookOpen size={20} strokeWidth={1.7} />} active={view === "framework"} onClick={() => go("framework")} />
          <NavBtn label="Settings" icon={<Settings size={20} strokeWidth={1.7} />} active={view === "settings"} onClick={() => go("settings")} />
        </div>
      </nav>
      )}
    </div>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return <span className="t-xs max-w-full rounded-full border border-[var(--border)] bg-[var(--surface2)] px-2.5 py-1 font-bold [overflow-wrap:anywhere]">{children}</span>;
}
function NavBtn({ label, icon, active, onClick, badge }: {
  label: string; icon: React.ReactNode; active: boolean; onClick: () => void; badge?: number;
}) {
  return (
    <button onClick={onClick} aria-current={active ? "page" : undefined}
      className={`relative flex flex-col items-center gap-0.5 rounded-[18px] py-1.5 ${active ? "bg-[var(--surface2)] text-[var(--text)]" : "text-[var(--muted)]"}`}>
      <span className="relative">{icon}
        {!!badge && <span className="absolute -right-3 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[10px] font-semibold text-white">{badge}</span>}
      </span>
      <span className="text-[10px] font-medium leading-none">{label}</span>
    </button>
  );
}

/* ---------------- Step 1: create the teams ---------------- */

function CreateTeams({ setup, setSetup, card, accentBtn, error, onContinue, unsavedDraft, onResume, analyses }: {
  setup: Analysis; setSetup: (a: Analysis) => void; card: string; accentBtn: string;
  error: string; onContinue: () => void; unsavedDraft: Analysis | null; onResume: () => void;
  analyses: Analysis[];
}) {
  const set = (patch: Partial<Analysis>) => setSetup({ ...setup, ...patch });
  const recentTeams = [...new Set(analyses.flatMap((a) => [a.teamA.trim(), a.teamB.trim()]).filter(Boolean))].slice(0, 12);
  const pickRecent = (name: string) => {
    if (!setup.teamA.trim()) set({ teamA: name });
    else if (!setup.teamB.trim()) set({ teamB: name });
    else set({ teamA: name, teamB: "" });
  };
  return (
    <section className="pt-5">
      <p className="t-xs font-black uppercase tracking-[.18em] text-[var(--accent)]">Step 1 of your analysis</p>
      <h1 className="display mt-1.5 text-[clamp(1.9rem,8vw,2.6rem)] font-black uppercase leading-none">Create the Teams</h1>
      <p className="t-sm mt-2 text-[var(--page-muted)]">
        Name both teams first, then use the big Auto-Fill panel at the top of the analysis — no need to type everything manually.
      </p>

      {unsavedDraft && (
        <div className={`${card} mt-4 flex flex-wrap items-center gap-3 p-4`}>
          <p className="t-sm min-w-0 flex-1 font-semibold [overflow-wrap:anywhere]">
            You have unsaved changes on {titleOf(unsavedDraft)}.
          </p>
          <button onClick={onResume} className="t-sm shrink-0 rounded-full border border-[var(--border)] px-4 py-2 font-bold">
            Back to it
          </button>
        </div>
      )}

      <div className={`${card} mt-4 p-5`}>
        {recentTeams.length > 0 && (
          <div className="mb-4">
            <p className="t-xs font-black uppercase tracking-wide text-[var(--muted)]">Recent teams — tap to fill Team A, then Team B</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {recentTeams.map((name) => (
                <button key={name} onClick={() => pickRecent(name)}
                  className="t-sm rounded-full border border-[var(--border)] bg-[var(--surface2)] px-3 py-1.5 font-bold [overflow-wrap:anywhere]">{name}</button>
              ))}
            </div>
          </div>
        )}
        <Labeled label="Team A — home team name">
          <input className="field t-lg font-extrabold" value={setup.teamA} autoFocus
            placeholder="e.g. Real Madrid" onChange={(e) => set({ teamA: e.target.value })} />
        </Labeled>
        <div className="my-3 flex items-center gap-3" aria-hidden>
          <span className="h-px flex-1 bg-[var(--border)]" />
          <span className="display flex h-10 w-10 items-center justify-center rounded-full bg-[var(--accent)] font-black text-[var(--accent-text)]">VS</span>
          <span className="h-px flex-1 bg-[var(--border)]" />
        </div>
        <Labeled label="Team B — away team name">
          <input className="field t-lg font-extrabold" value={setup.teamB}
            placeholder="e.g. Barcelona" onChange={(e) => set({ teamB: e.target.value })} />
        </Labeled>

        <div className="mt-4 grid gap-3 min-[420px]:grid-cols-2">
          <Labeled label="Competition">
            <input className="field" value={setup.competition} placeholder="e.g. La Liga"
              onChange={(e) => set({ competition: e.target.value })} />
          </Labeled>
          <Labeled label="Date">
            <input type="date" className="field" value={setup.date}
              onChange={(e) => set({ date: e.target.value })} />
          </Labeled>
        </div>
        <div className="mt-3">
          <Labeled label="Venue">
            <input className="field" value={setup.venue} placeholder="Stadium / venue"
              onChange={(e) => set({ venue: e.target.value })} />
          </Labeled>
        </div>

        <p className="t-sm mt-4 font-extrabold uppercase tracking-wide text-[var(--muted)]">Mode</p>
        <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-full border border-[var(--border)] bg-[var(--surface2)] p-1">
          {MODES.map((m) => (
            <button key={m.name} onClick={() => set({ mode: m.name })} aria-pressed={setup.mode === m.name}
              className={`t-sm rounded-full px-1 py-2.5 font-bold ${setup.mode === m.name ? "bg-[var(--accent)] text-[var(--accent-text)]" : "text-[var(--muted)]"}`}>
              {m.name}
            </button>
          ))}
        </div>
        <p className="t-sm mt-2 text-[var(--muted)]">
          {MODES.find((m) => m.name === setup.mode)?.detail}
        </p>

        {(setup.teamA.trim() || setup.teamB.trim()) && (
          <p className="t-body mt-4 rounded-xl bg-[var(--surface2)] px-3.5 py-3 text-center font-extrabold [overflow-wrap:anywhere]">
            {setup.teamA.trim() || "Team A"} <span className="text-[var(--accent)]">vs</span> {setup.teamB.trim() || "Team B"}
          </p>
        )}
        {error && (
          <p className="t-sm mt-3 flex items-center gap-2 rounded-xl border border-[#c0392b] px-3 py-2.5 font-bold text-[#c0392b]">
            <AlertTriangle size={16} className="shrink-0" /> {error}
          </p>
        )}
        <button onClick={onContinue} className={`${accentBtn} t-lg mt-5 flex w-full items-center justify-center gap-2 py-4`}>
          Start Analysis <ArrowRight size={20} strokeWidth={2.6} />
        </button>
      </div>
    </section>
  );
}

/* ---------------- Shared intelligence UI ---------------- */

function ProbBar({ label, p, strong }: { label: string; p: number; strong?: boolean }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className={`t-sm ${strong ? "font-extrabold" : "font-semibold"}`}>{label}</span>
        <span className="t-sm font-black text-[var(--accent)]">{pct(p)}</span>
      </div>
      <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-[var(--surface2)]" aria-hidden>
        <div className="h-full rounded-full bg-[var(--accent)] transition-all" style={{ width: `${clamp(p * 100, 0, 100)}%` }} />
      </div>
    </div>
  );
}
function HdaBar({ home, draw, away, teamA, teamB }: { home: number; draw: number; away: number; teamA: string; teamB: string }) {
  return (
    <div>
      <div className="flex h-4 overflow-hidden rounded-full bg-[var(--surface2)]" aria-hidden>
        <div className="bg-[var(--accent)] transition-all" style={{ width: `${home * 100}%` }} />
        <div className="bg-[var(--muted)] transition-all" style={{ width: `${draw * 100}%` }} />
        <div className="bg-[var(--text)] opacity-55 transition-all" style={{ width: `${away * 100}%` }} />
      </div>
      <div className="t-xs mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 font-bold">
        <span className="[overflow-wrap:anywhere]">{teamA} {pct(home)}</span>
        <span>Draw {pct(draw)}</span>
        <span className="[overflow-wrap:anywhere]">{teamB} {pct(away)}</span>
      </div>
    </div>
  );
}
function NumInput({ label, value, onChange, placeholder, step }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; step?: string;
}) {
  return (
    <label className="block min-w-0">
      <span className="t-xs mb-1 block font-bold leading-snug [overflow-wrap:anywhere]">{label}</span>
      <input type="number" inputMode="decimal" step={step || "any"} className="field text-center font-bold"
        value={value} placeholder={placeholder || "—"} aria-label={label}
        onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}
function PerformanceTracker({ analyses, card }: { analyses: Analysis[]; card: string }) {
  const s = performanceStats(analyses);
  const acc = (c: number, n: number) => (n ? `${c}/${n} · ${pct(c / n, 0)}` : "No data yet");
  return (
    <div className={`${card} mt-4 p-4`}>
      <h2 className="t-body flex items-center gap-2 font-extrabold">
        <BarChart3 size={18} className="text-[var(--accent)]" /> Performance Tracker
      </h2>
      {s.reviewed === 0 ? (
        <p className="t-sm mt-2 text-[var(--muted)]">
          No completed reviews yet. Add a final score in Phase 10 and your accuracy, calibration and goals bias will appear here.
        </p>
      ) : (
        <>
          {s.reviewed < 10 && (
            <p className="t-sm mt-2 flex gap-2 rounded-xl bg-[var(--surface2)] px-3 py-2.5 font-semibold">
              <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" />
              Need more matches — {s.reviewed} reviewed so far. Treat these numbers as early signals, not proof.
            </p>
          )}
          <dl className="mt-3 space-y-2">
            {[
              ["Matches reviewed", String(s.reviewed)],
              ["H/D/A pick accuracy", acc(s.outcomeCorrect, s.outcomeN)],
              ["BTTS accuracy", acc(s.bttsCorrect, s.bttsN)],
              ["Over 2.5 accuracy", acc(s.overCorrect, s.overN)],
              ["Calibration: avg predicted home % vs actual home-win rate",
                s.avgHomePred !== null ? `${pct(s.avgHomePred, 0)} predicted · ${pct(s.homeWinRate, 0)} actual` : "No data yet"],
              ["Goals: avg predicted vs actual",
                s.avgGoalsPred !== null ? `${f2(s.avgGoalsPred)} predicted · ${f2(s.avgGoalsActual)} actual (${(s.avgGoalsPred ?? 0) > (s.avgGoalsActual ?? 0) ? "over-estimating goals" : "under-estimating goals"})` : "No data yet"],
            ].map(([k, v]) => (
              <div key={k} className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-[var(--border)] pb-2 last:border-0">
                <dt className="t-sm font-semibold text-[var(--muted)]">{k}</dt>
                <dd className="t-sm font-extrabold">{v}</dd>
              </div>
            ))}
          </dl>
          {s.byComp.length > 0 && (
            <div className="mt-3">
              <h3 className="t-sm font-extrabold uppercase tracking-wide text-[var(--muted)]">By competition</h3>
              <ul className="mt-1.5 space-y-1">
                {s.byComp.map((c) => (
                  <li key={c.name} className="t-sm flex flex-wrap justify-between gap-x-3">
                    <span className="font-semibold [overflow-wrap:anywhere]">{c.name}</span>
                    <span className="font-bold">{c.n} reviewed{c.outcomeN ? ` · H/D/A ${c.correct}/${c.outcomeN}` : ""}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}
function EvidenceChainView({ analysis, card, onOpen }: {
  analysis: Analysis | null; card: string; onOpen?: (a: Analysis) => void;
}) {
  const chain = evidenceChain(analysis);
  const doneCount = chain.filter((c) => c.done).length;
  return (
    <div className={`${card} mt-4 p-4`}>
      <h2 className="t-body flex items-center gap-2 font-extrabold">
        <Link2 size={18} className="text-[var(--accent)]" /> Evidence Chain
      </h2>
      <p className="t-sm mt-1 text-[var(--muted)] [overflow-wrap:anywhere]">
        {analysis ? `For your latest analysis: ${titleOf(analysis)}` : "Start an analysis and each stage will light up as you add evidence."}
      </p>
      <ol className="mt-3 space-y-0">
        {chain.map((stage, i) => (
          <li key={stage.label} className="flex gap-3">
            <span className="flex flex-col items-center">
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-black ${stage.done ? "bg-[var(--accent)] text-[var(--accent-text)]" : "bg-[var(--surface2)] text-[var(--muted)]"}`}>
                {stage.done ? <Check size={14} strokeWidth={3.5} /> : i + 1}
              </span>
              {i < chain.length - 1 && <span className={`w-0.5 flex-1 ${stage.done ? "bg-[var(--accent)]" : "bg-[var(--border)]"}`} aria-hidden />}
            </span>
            <span className="flex flex-1 flex-wrap items-baseline justify-between gap-x-3 pb-3">
              <span className={`t-sm ${stage.done ? "font-extrabold" : "font-semibold text-[var(--muted)]"}`}>{stage.label}</span>
              <span className={`t-xs font-black uppercase tracking-wide ${stage.done ? "text-[var(--accent)]" : "text-[var(--muted)]"}`}>
                {stage.done ? "Evidence in" : "Missing"}
              </span>
            </span>
          </li>
        ))}
      </ol>
      {analysis && doneCount < chain.length && (
        <p className="t-sm flex gap-2 rounded-xl border border-[var(--accent)] px-3 py-2.5 font-bold">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" />
          Not enough evidence yet — {doneCount}/{chain.length} stages filled. The system will not invent the missing stages.
        </p>
      )}
      {analysis && onOpen && (
        <button onClick={() => onOpen(analysis)} className="t-sm mt-3 font-bold text-[var(--accent)]">
          Continue this analysis →
        </button>
      )}
    </div>
  );
}

/* ---------------- Home ---------------- */

function HomeView({ analyses, card, accentBtn, onNew, onFramework, onOpen, onMatches, onWarlord, warlordKey }: {
  analyses: Analysis[]; card: string; accentBtn: string;
  onNew: () => void; onFramework: () => void; onOpen: (a: Analysis) => void; onMatches: () => void;
  onWarlord: () => void; warlordKey: string;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const counts = {
    today: analyses.filter((a) => a.date === today).length,
    upcoming: analyses.filter((a) => a.date > today && !hasFinalScore(a)).length,
    live: analyses.filter((a) => a.mode === "Live" && !hasFinalScore(a)).length,
    completed: analyses.filter((a) => hasFinalScore(a) || a.mode === "Post-match").length,
  };
  const bestSupported = analyses.filter((a) =>
    confidenceOf(a) === "High" && !!engineFromFields(a.fields) &&
    numVal(a, "p7_home") !== null && numVal(a, "p7_draw") !== null && numVal(a, "p7_away") !== null);
  const valueOpps = analyses.flatMap((a) =>
    betRows(a).map((row) => ({ a, row, math: betMath(row, confidenceOf(a)) }))
      .filter((x) => x.math && x.math.ev > 0 && x.math.edge >= 0.03 && confidenceOf(a) !== "Low"));
  const riskAlerts = analyses.filter((a) => !hasFinalScore(a) && (
    confidenceOf(a) === "Low" || startedCount(a) < 5 ||
    /volatile|high sd|high standard deviation/i.test(
      [a.fields.p2_stability_a, a.fields.p2_stability_b, a.fields.p8_risks_a, a.fields.p8_risks_b].join(" "))));
  const latest = analyses[0] || null;
  return (
    <section className="pt-7">
      <p className="micro text-[var(--page-muted)]">
        {new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })} · Framework v1.0
      </p>
      <h1 className="display mt-2 text-[clamp(2.2rem,10vw,3.1rem)] font-semibold leading-[1.02]">
        Football<br />Intelligence
      </h1>
      <p className="t-body mt-3 max-w-[38ch] text-[var(--page-muted)]">
        Evidence-led match analysis across ten phases, with a verdict for each team at every stage.
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        <button onClick={onNew} className={`${accentBtn} t-sm inline-flex items-center gap-2 px-5 py-3`}>
          <Plus size={17} strokeWidth={2} /> New analysis
        </button>
        <button onClick={onFramework} className="t-sm inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 py-3 font-medium text-[var(--text)]">
          <BookOpen size={16} strokeWidth={1.7} /> Framework
        </button>
      </div>

      {/* Warlord AI — top of Home/Dashboard */}
      <button onClick={onWarlord}
        className="pitch-lines mt-6 block w-full overflow-hidden rounded-[24px] border border-[var(--border)] bg-[var(--surface)] p-5 text-left text-[var(--text)] shadow-[0_20px_50px_-24px_rgba(99,102,241,.45)] backdrop-blur-md">
        <span className="flex items-center gap-3">
          <span className="w-mark h-10 w-10 text-[17px]">W</span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2">
              <span className="display text-xl font-semibold">Warlord AI</span>
              {warlordKey && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface2)] px-2.5 py-1 text-[11px] font-medium text-[var(--muted)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#4CC38A]" />
                  Connected
                </span>
              )}
            </span>
            <span className="t-sm mt-0.5 block text-[var(--muted)]">Ask anything — maths, learning, writing, coding or football.</span>
          </span>
          <ArrowRight size={19} strokeWidth={1.7} className="shrink-0 text-[var(--muted)]" />
        </span>
      </button>

      <h2 className="display mt-8 text-xl font-black uppercase">Intelligence Dashboard</h2>
      <p className="t-sm mt-1 text-[var(--page-muted)]">From your own saved analyses only — no invented fixtures or live scores.</p>
      <div className="mt-3 grid grid-cols-2 gap-2.5 min-[420px]:grid-cols-4">
        {([["Today", counts.today], ["Upcoming", counts.upcoming], ["Live mode", counts.live], ["Completed", counts.completed]] as const).map(([label, n]) => (
          <button key={label} onClick={onMatches} className={`${card} p-3.5 text-left`}>
            <span className="display block text-3xl font-black leading-none text-[var(--accent)]">{n}</span>
            <span className="t-xs mt-1 block font-black uppercase tracking-wide text-[var(--muted)]">{label}</span>
          </button>
        ))}
      </div>

      <EvidenceChainView analysis={latest} card={card} onOpen={onOpen} />

      <div className={`${card} mt-4 p-4`}>
        <h3 className="t-body flex items-center gap-2 font-extrabold"><Target size={18} className="text-[var(--accent)]" /> Best-supported predictions</h3>
        {bestSupported.length === 0 ? (
          <p className="t-sm mt-2 text-[var(--muted)]">None yet — needs High confidence plus a complete Phase 7 (engine lambdas and manual H/D/A).</p>
        ) : (
          <ul className="mt-2 space-y-2.5">
            {bestSupported.slice(0, 4).map((a) => {
              const eng = engineFromFields(a.fields)!;
              return (
                <li key={a.id}>
                  <button onClick={() => onOpen(a)} className="block w-full text-left">
                    <span className="t-sm block font-extrabold [overflow-wrap:anywhere]">{titleOf(a)}</span>
                    <span className="mt-1 block"><HdaBar home={eng.blended.home} draw={eng.blended.draw} away={eng.blended.away} teamA={a.teamA || "Team A"} teamB={a.teamB || "Team B"} /></span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className={`${card} mt-4 p-4`}>
        <h3 className="t-body flex items-center gap-2 font-extrabold"><TrendingUp size={18} className="text-[var(--accent)]" /> Value opportunities</h3>
        {valueOpps.length === 0 ? (
          <p className="t-sm mt-2 text-[var(--muted)]">None found in your saved betting rows (needs EV &gt; 0 and edge ≥ 3%). No-bet is a valid answer.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {valueOpps.slice(0, 5).map(({ a, row, math }) => (
              <li key={`${a.id}-${row.id}`}>
                <button onClick={() => onOpen(a)} className="t-sm block w-full text-left font-semibold [overflow-wrap:anywhere]">
                  <b>{row.market || "Market"}</b> — {titleOf(a)} · odds {row.odds} · EV {math!.ev >= 0 ? "+" : ""}{f2(math!.ev)} per unit · edge {pct(math!.edge)}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={`${card} mt-4 p-4`}>
        <h3 className="t-body flex items-center gap-2 font-extrabold"><AlertTriangle size={18} className="text-[var(--accent)]" /> Risk alerts</h3>
        {riskAlerts.length === 0 ? (
          <p className="t-sm mt-2 text-[var(--muted)]">No low-confidence, volatile or very incomplete analyses in your record.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {riskAlerts.slice(0, 5).map((a) => (
              <li key={a.id}>
                <button onClick={() => onOpen(a)} className="t-sm block w-full text-left font-semibold [overflow-wrap:anywhere]">
                  <b>{titleOf(a)}</b> — {confidenceOf(a) === "Low" ? "Low confidence" : `${startedCount(a)}/10 phases started`}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <PerformanceTracker analyses={analyses} card={card} />

      <h2 className="display mt-8 text-xl font-black uppercase">The 5 Rules</h2>
      <div className="mt-3 space-y-2.5">
        {RULES.map((r, i) => (
          <article key={i} className={`${card} flex gap-3.5 p-4`}>
            <span className="display flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-lg font-black text-[var(--accent-text)]">{i + 1}</span>
            <p className="t-body font-semibold">{r}</p>
          </article>
        ))}
      </div>

      <h2 className="display mt-8 text-xl font-black uppercase">Three Modes</h2>
      <div className="mt-3 grid gap-2.5 min-[420px]:grid-cols-3">
        {MODES.map((m) => (
          <article key={m.name} className={`${card} p-4`}>
            <m.icon size={22} className="text-[var(--accent)]" />
            <h3 className="t-body mt-2 font-extrabold">{m.name}</h3>
            <p className="t-sm mt-0.5 text-[var(--muted)]">{m.detail}</p>
          </article>
        ))}
      </div>

      <div className="mt-8 flex items-end justify-between gap-3">
        <h2 className="display text-xl font-black uppercase">My Analyses</h2>
        <span className="t-sm font-bold text-[var(--page-muted)]">{analyses.length} in your record</span>
      </div>
      {analyses.length === 0 ? (
        <p className="t-body mt-3 rounded-2xl border border-dashed border-[var(--border)] px-4 py-5 text-center text-[var(--page-muted)]">
          No analyses yet. Tap + to start your first one.
        </p>
      ) : (
        <>
          <div className="mt-3 space-y-2.5">
            {analyses.slice(0, 3).map((a) => (
              <button key={a.id} onClick={() => onOpen(a)} className={`${card} block w-full p-4 text-left`}>
                <span className="t-body block font-extrabold [overflow-wrap:anywhere]">{titleOf(a)}</span>
                <span className="t-sm mt-0.5 block text-[var(--muted)]">
                  {[a.competition, a.mode, `${startedCount(a)}/10 phases`, a.savedAt ? `Saved ${fmtSaved(a.savedAt)}` : ""].filter(Boolean).join(" · ")}
                </span>
              </button>
            ))}
          </div>
          <button onClick={onMatches} className="t-sm mt-3 font-bold text-[var(--accent)]">
            See all {analyses.length} in Matches →
          </button>
        </>
      )}
    </section>
  );
}

/* ---------------- Chrome / Google search for missing info ---------------- */
function PhaseSearchButtons({ phase, teamA, teamB }: { phase: number; teamA: string; teamB: string }) {
  const queries: Record<number, [string, string][]> = {
    1: [[`${teamA} vs ${teamB} injuries suspensions team news`, "Injuries & team news"],
        [`${teamA} vs ${teamB} predicted lineup`, "Predicted lineup"],
        [`${teamA} vs ${teamB} referee weather forecast`, "Referee & weather"]],
    2: [[`${teamA} last 10 results form`, `${teamA} form`], [`${teamB} last 10 results form`, `${teamB} form`]],
    3: [[`${teamA} vs ${teamB} head to head`, "Head to head"]],
    4: [[`${teamA} formation tactics pressing style`, `${teamA} tactics`],
        [`${teamB} formation tactics pressing style`, `${teamB} tactics`]],
    5: [[`${teamA} xG xGA stats this season`, `${teamA} xG`],
        [`site:fbref.com ${teamA} expected goals xG`, `${teamA} FBref xG`],
        [`${teamB} xG xGA stats this season`, `${teamB} xG`],
        [`site:fbref.com ${teamB} expected goals xG`, `${teamB} FBref xG`]],
    6: [[`${teamA} top scorers assists player stats`, `${teamA} player stats`],
        [`${teamB} top scorers assists player stats`, `${teamB} player stats`]],
    7: [[`${teamA} vs ${teamB} match preview prediction`, "Match preview"]],
    8: [[`${teamA} vs ${teamB} odds`, "Match odds"]],
    9: [[`${teamA} vs ${teamB} preview team news`, "Final check preview"]],
    10: [[`${teamA} vs ${teamB} match report stats xG`, "Match report & stats"]],
  };
  const list = queries[phase] || [];
  if (!list.length) return null;
  return (
    <div className="mb-4">
      <div className="flex flex-wrap gap-1.5">
        {list.map(([q, label]) => (
          <a key={q} href={googleSearchUrl(q)} target="_blank" rel="noopener noreferrer"
            className="t-xs inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface2)] px-3 py-1.5 font-bold [overflow-wrap:anywhere]">
            <Search size={13} className="shrink-0 text-[var(--accent)]" /> Search in Chrome 🔍 {label}
          </a>
        ))}
      </div>
      <p className="t-xs mt-1.5 text-[var(--muted)]">Opens Google in a new tab. Read a reliable result, then paste/enter the verified info here — the app does not scrape Google.</p>
    </div>
  );
}

/* ---------------- Auto-Fill panel (top of New/Edit Analysis) ---------------- */
type AutoMode = "both" | "a" | "b" | "onetap" | "refresh";
function AutoFillPanel({ draft, setDraft, card, accentBtn, apiKeys }: {
  draft: Analysis; setDraft: (a: Analysis) => void; card: string; accentBtn: string; apiKeys: ApiKeys;
}) {
  const [busy, setBusy] = useState("");
  const [statusA, setStatusA] = useState(draft.fields.auto_team_a_id ? "Previously auto-filled — Refresh or Auto-Fill again to update." : "Not searched yet.");
  const [statusB, setStatusB] = useState(draft.fields.auto_team_b_id ? "Previously auto-filled — Refresh or Auto-Fill again to update." : "Not searched yet.");
  const [candidatesA, setCandidatesA] = useState<SourceTeam[]>([]);
  const [candidatesB, setCandidatesB] = useState<SourceTeam[]>([]);
  const [selA, setSelA] = useState<SourceTeam | null>(null);
  const [selB, setSelB] = useState<SourceTeam | null>(null);
  const [pending, setPending] = useState<AutoMode | null>(null);
  const [confirmRefresh, setConfirmRefresh] = useState(false);
  const [message, setMessage] = useState("");
  const teamA = draft.teamA.trim(), teamB = draft.teamB.trim();
  const foundLabel = (t: SourceTeam) =>
    `Found: ${t.strTeam}${t.strLeague ? `, ${t.strLeague}` : ""}${t.strCountry ? `, ${t.strCountry}` : ""} (${t.source}).`;

  const applyFill = async (mode: AutoMode, objA: SourceTeam | null, objB: SourceTeam | null) => {
    setBusy(mode); setMessage("Fetching fixtures, last results, league table and squad from the source…");
    try {
      const dummy = (name: string): TeamBundle => ({
        team: { strTeam: name || "Opponent", source: "TheSportsDB" },
        last: [], next: [], players: [], tableRow: null, fetchedAt: new Date().toLocaleString(), notes: [],
      });
      const [bundleA, bundleB] = await Promise.all([
        objA ? fetchTeamBundle(objA) : Promise.resolve(dummy(teamA)),
        objB ? fetchTeamBundle(objB) : Promise.resolve(dummy(teamB)),
      ]);
      const auto = buildAutoFields(bundleA, bundleB);
      const single = mode === "a" || mode === "b";
      const side = mode === "b" ? "b" : "a";
      const applied: Record<string, string> = {};
      for (const [k, v] of Object.entries(auto)) {
        if (single) {
          if (k.endsWith(`_${side}`) || k.startsWith("source_p") || k === `auto_team_${side}_id` ||
              k === "auto_source_info" || k === "auto_fetched_at") applied[k] = v;
        } else if (AUTO_FIELD_PREFIXES.some((p) => k.startsWith(p)) || k === "p7_xg_a" || k === "p7_xg_b") {
          applied[k] = v;
        }
      }
      if (!single && !draft.fields.p7_outside_claim?.trim() && auto.p7_outside_claim)
        applied.p7_outside_claim = auto.p7_outside_claim;
      const fieldEntries = Object.entries(applied).filter(([k]) => /^p\d/.test(k));
      const missing = fieldEntries.filter(([, v]) => /no reliable data/i.test(v));
      const filledCount = fieldEntries.length - missing.length;
      const missingLabels = missing.map(([k]) => k.replace(/_/g, " ")).slice(0, 14);
      const summary = `Auto-Fill Complete: ${filledCount} fields filled, ${missing.length} fields No reliable data` +
        (missingLabels.length ? `. Missing (use Chrome search buttons in each phase): ${missingLabels.join(", ")}${missing.length > 14 ? ", …" : ""}.` : ".");
      let next: Analysis = {
        ...draft,
        teamA: objA ? objA.strTeam : draft.teamA,
        teamB: objB ? objB.strTeam : draft.teamB,
        competition: (!single || mode === "a") && objA?.strLeague ? objA.strLeague : draft.competition,
        venue: mode !== "b" && (bundleA.next[0]?.strVenue || objA?.strStadium)
          ? (bundleA.next[0]?.strVenue || objA?.strStadium || draft.venue) : draft.venue,
        date: draft.date || (mode !== "b" ? bundleA.next[0]?.dateEvent || "" : ""),
        fields: { ...draft.fields, ...applied, auto_summary: summary },
      };
      let extra = "";
      if (mode === "onetap") {
        const fields = { ...next.fields };
        let verdicts = 0;
        for (const p of PHASES) {
          if (!phaseStarted(next, p)) continue;
          for (const s of ["a", "b"] as const) {
            const key = verdictKey(p.n, s);
            if (!fields[key]?.trim()) { fields[key] = generateVerdict(next, p, s); verdicts++; }
          }
        }
        const eng = engineFromFields(fields);
        if (eng) {
          const p = eng.poisson, b = eng.blended, top = p.scores[0];
          Object.assign(fields, {
            p7_home: (b.home * 100).toFixed(1), p7_draw: (b.draw * 100).toFixed(1), p7_away: (b.away * 100).toFixed(1),
            p7_btts: (p.btts * 100).toFixed(1), p7_a_scores: (p.aScores * 100).toFixed(1), p7_b_scores: (p.bScores * 100).toFixed(1),
            p7_total0: (p.total[0] * 100).toFixed(1), p7_total1: (p.total[1] * 100).toFixed(1),
            p7_total2: (p.total[2] * 100).toFixed(1), p7_total3: (p.total[3] * 100).toFixed(1),
            p7_first_half: (eng.firstHalfGoal * 100).toFixed(1),
            p9_outcome: `${b.home >= b.draw && b.home >= b.away ? next.teamA : b.draw >= b.away ? "Draw" : next.teamB} most likely (${pct(Math.max(b.home, b.draw, b.away), 0)}); most likely score ${top ? top.score : "—"}`,
            p9_xg: `${next.teamA} ${f2(eng.rawLa)} vs ${next.teamB} ${f2(eng.rawLb)} (λ from goals, not xG)`,
            p9_btts: `BTTS ${pct(p.btts, 0)} — ${p.btts >= 0.5 ? "leans yes" : "leans no"}`,
            p9_total: `Over 2.5 ${pct(p.over["2.5"], 0)} — ${p.over["2.5"] >= 0.5 ? "leans over 2.5" : "leans under 2.5"}`,
            p9_first_half: `Goal in 1st half ${pct(eng.firstHalfGoal, 0)}`,
          });
          extra = ` Generated ${verdicts} verdict draft(s) where empty and ran Phase 7 prediction: ${next.teamA} ${pct(b.home, 0)}, Draw ${pct(b.draw, 0)}, ${next.teamB} ${pct(b.away, 0)}.`;
        } else {
          extra = ` Generated ${verdicts} verdict draft(s). Phase 7 could not run — no λ could be suggested from returned results.`;
        }
        next = { ...next, fields };
      }
      setDraft(next);
      setPending(null);
      setMessage(`${summary}${extra} Everything is editable — press Save Analysis to keep it.`);
    } catch {
      setMessage("Source error — check internet / CORS. In some previews fetch is blocked; on the live website it can work. Nothing was changed; manual filling and Chrome search still work.");
    }
    setBusy("");
  };

  const start = async (mode: AutoMode) => {
    const needA = mode !== "b", needB = mode !== "a";
    if ((needA && !teamA) || (needB && !teamB)) {
      setMessage("Add the team name(s) above first, then Auto-Fill."); return;
    }
    setMessage(""); setCandidatesA([]); setCandidatesB([]);
    if (mode === "refresh" && draft.fields.auto_team_a_id && draft.fields.auto_team_b_id) {
      setBusy(mode); setStatusA("Refreshing…"); setStatusB("Refreshing…");
      try {
        const lookup = async (id: string): Promise<SourceTeam | null> => {
          const data = await fetchJson(`${TSDB}/lookupteam.php?id=${encodeURIComponent(id)}`);
          const t = Array.isArray(data?.teams) ? data.teams[0] : null;
          return t ? { ...t, source: "TheSportsDB" } : null;
        };
        const [objA, objB] = await Promise.all([lookup(draft.fields.auto_team_a_id), lookup(draft.fields.auto_team_b_id)]);
        if (!objA || !objB) throw new Error("lookup empty");
        setSelA(objA); setSelB(objB); setStatusA(foundLabel(objA)); setStatusB(foundLabel(objB));
        await applyFill(mode, objA, objB);
      } catch {
        setBusy("");
        setMessage("Source error on refresh — check internet / CORS. Nothing was changed.");
      }
      return;
    }
    setBusy("search");
    if (needA) setStatusA("Searching…");
    if (needB) setStatusB("Searching…");
    const [ra, rb] = await Promise.all([
      needA ? searchTeamSource(teamA) : Promise.resolve(null),
      needB ? searchTeamSource(teamB) : Promise.resolve(null),
    ]);
    const [extraA, extraB] = await Promise.all([
      needA ? optionalKeyNote(teamA, apiKeys) : Promise.resolve(""),
      needB ? optionalKeyNote(teamB, apiKeys) : Promise.resolve(""),
    ]);
    const resolve = (r: { teams: SourceTeam[]; status: string } | null, extra: string,
      setStatus: (s: string) => void, setCand: (t: SourceTeam[]) => void,
      setSel: (t: SourceTeam | null) => void): SourceTeam | null => {
      if (!r) return null;
      if (r.teams.length === 1) { setSel(r.teams[0]); setStatus(`${foundLabel(r.teams[0])} ${extra}`.trim()); return r.teams[0]; }
      setSel(null);
      if (r.teams.length > 1) { setCand(r.teams.slice(0, 8)); setStatus(`${r.teams.length} matches returned — tap the correct team below. ${extra}`.trim()); }
      else setStatus(`${r.status} ${extra}`.trim());
      return null;
    };
    const objA = resolve(ra, extraA, setStatusA, setCandidatesA, setSelA);
    const objB = resolve(rb, extraB, setStatusB, setCandidatesB, setSelB);
    setBusy("");
    if ((!needA || objA) && (!needB || objB)) await applyFill(mode, objA, objB);
    else { setPending(mode); setMessage("Pick the correct team from the list(s) below and auto-fill will continue. If a team was not found, check spelling or fill manually / use Chrome search."); }
  };
  const pick = (side: "a" | "b", t: SourceTeam) => {
    if (side === "a") { setSelA(t); setCandidatesA([]); setStatusA(foundLabel(t)); }
    else { setSelB(t); setCandidatesB([]); setStatusB(foundLabel(t)); }
    if (!pending) return;
    const objA = side === "a" ? t : selA;
    const objB = side === "b" ? t : selB;
    const needA = pending !== "b", needB = pending !== "a";
    if ((!needA || objA) && (!needB || objB)) void applyFill(pending, objA, objB);
  };
  const candidateList = (side: "a" | "b", list: SourceTeam[]) => list.length > 0 && (
    <div className="mt-2 space-y-1.5">
      {list.map((t, i) => (
        <button key={`${t.idTeam || t.strTeam}-${i}`} onClick={() => pick(side, t)}
          className="t-sm block w-full rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3.5 py-2.5 text-left font-bold [overflow-wrap:anywhere]">
          {t.strTeam}{t.strLeague ? ` — ${t.strLeague}` : ""}{t.strCountry ? `, ${t.strCountry}` : ""} <span className="text-[var(--muted)]">({t.source})</span>
        </button>
      ))}
    </div>
  );
  const quickSources: [string, string][] = [
    ["FBref", "site:fbref.com"], ["WhoScored", "site:whoscored.com"],
    ["Sofascore", "site:sofascore.com"], ["BBC Sport", "site:bbc.com/sport"],
  ];
  return (
    <div className="mt-4 rounded-[1.4rem] border-2 border-[var(--accent)] p-4 text-[var(--text)] shadow-[0_14px_34px_rgba(0,0,0,.22)]"
      style={{ background: "color-mix(in srgb, var(--accent) 14%, var(--surface))" }}>
      <h2 className="display flex items-center gap-2 text-[clamp(1.25rem,5.5vw,1.6rem)] font-black uppercase leading-none">
        <Globe size={22} className="shrink-0 text-[var(--accent)]" /> Auto-Fill from Sources
      </h2>
      <p className="t-sm mt-2 text-[var(--muted)]">
        Real fetch to TheSportsDB free source (OpenLigaDB backup; your Settings keys tried if added).
        Only returned data is filled, with source + date labels. xG, injuries, lineups, referee and weather
        are usually not returned — those stay "No reliable data" with Chrome search buttons in each phase.
      </p>
      <p className="t-sm mt-3 font-semibold" role="status"><span className="[overflow-wrap:anywhere]">{teamA || "Team A"}</span>: {statusA}</p>
      {candidateList("a", candidatesA)}
      <p className="t-sm mt-2 font-semibold" role="status"><span className="[overflow-wrap:anywhere]">{teamB || "Team B"}</span>: {statusB}</p>
      {candidateList("b", candidatesB)}
      <div className="mt-4 grid gap-2">
        <button disabled={busy !== ""} onClick={() => void start("onetap")}
          className={`${accentBtn} t-body flex items-center justify-center gap-2 px-4 py-3.5 disabled:opacity-50`}>
          <Zap size={19} /> {busy === "onetap" ? "Auto-filling + verdicts + prediction…" : "Auto-Fill + Generate All Verdicts + Run Prediction"}
        </button>
        <button disabled={busy !== ""} onClick={() => void start("both")}
          className="t-body flex items-center justify-center gap-2 rounded-full border-2 border-[var(--accent)] bg-[var(--surface)] px-4 py-3 font-black disabled:opacity-50">
          <Database size={18} /> {busy === "both" || busy === "search" ? "Searching / auto-filling…" : "Auto-Fill Both Teams"}
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button disabled={busy !== ""} onClick={() => void start("a")}
            className="t-sm rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 font-bold disabled:opacity-50 [overflow-wrap:anywhere]">
            {busy === "a" ? "Filling…" : `Auto-Fill ${teamA || "Team A"} only`}
          </button>
          <button disabled={busy !== ""} onClick={() => void start("b")}
            className="t-sm rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 font-bold disabled:opacity-50 [overflow-wrap:anywhere]">
            {busy === "b" ? "Filling…" : `Auto-Fill ${teamB || "Team B"} only`}
          </button>
        </div>
        {confirmRefresh ? (
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-[var(--surface)] p-3">
            <span className="t-sm font-bold">Refresh auto-filled fields? Your verdicts and notes are kept; edits inside auto-filled fields will be replaced.</span>
            <button disabled={busy !== ""} onClick={() => { setConfirmRefresh(false); void start("refresh"); }}
              className="t-sm rounded-full bg-[var(--accent)] px-4 py-2 font-black text-[var(--accent-text)] disabled:opacity-50">
              {busy === "refresh" ? "Refreshing…" : "Yes, refresh"}
            </button>
            <button onClick={() => setConfirmRefresh(false)} className="t-sm rounded-full border border-[var(--border)] px-4 py-2 font-bold">Cancel</button>
          </div>
        ) : (
          <button disabled={busy !== ""} onClick={() => setConfirmRefresh(true)}
            className="t-sm inline-flex items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 font-bold disabled:opacity-50">
            <RefreshCw size={15} /> Refresh Auto-Fill
          </button>
        )}
      </div>
      {message && <p className="t-sm mt-3 rounded-xl bg-[var(--surface)] px-3 py-2.5 font-semibold [overflow-wrap:anywhere]" role="status">{message}</p>}
      {!message && draft.fields.auto_summary && (
        <p className="t-sm mt-3 rounded-xl bg-[var(--surface)] px-3 py-2.5 font-semibold [overflow-wrap:anywhere]" role="status">{draft.fields.auto_summary}</p>
      )}
      {draft.fields.auto_source_info && (
        <p className="t-xs mt-2 font-semibold text-[var(--muted)] [overflow-wrap:anywhere]">{draft.fields.auto_source_info}</p>
      )}
      {draft.fields.auto_lambda_note && (
        <p className="t-xs mt-1 font-semibold text-[var(--muted)] [overflow-wrap:anywhere]">{draft.fields.auto_lambda_note}</p>
      )}
      {(teamA || teamB) && (
        <div className="mt-3 border-t border-[var(--border)] pt-3">
          <p className="t-xs font-black uppercase tracking-wide text-[var(--muted)]">Quick sources in Chrome 🔍</p>
          {[teamA, teamB].filter(Boolean).map((name) => (
            <div key={name} className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="t-sm font-extrabold [overflow-wrap:anywhere]">{name}:</span>
              {quickSources.map(([label, site]) => (
                <a key={label} href={googleSearchUrl(`${site} ${name}`)} target="_blank" rel="noopener noreferrer"
                  className="t-xs rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 font-bold">{label}</a>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- Editor ---------------- */

function Editor({ draft, setDraft, card, accentBtn, openPhases, setOpenPhases, onSave, saveError, dirty, justSavedAt, isSaved, onDelete, onBack, onMatches, apiKeys }: {
  draft: Analysis; setDraft: (a: Analysis) => void; card: string; accentBtn: string;
  openPhases: Record<number, boolean>; setOpenPhases: (v: Record<number, boolean>) => void;
  onSave: () => void; saveError: string; dirty: boolean; justSavedAt: number | null;
  isSaved: boolean; onDelete: () => void; onBack: () => void; onMatches: () => void;
  apiKeys: ApiKeys;
}) {
  const [confirmDel, setConfirmDel] = useState(false);
  const set = (patch: Partial<Analysis>) => setDraft({ ...draft, ...patch });
  const setField = (k: string, v: string) => setDraft({ ...draft, fields: { ...draft.fields, [k]: v } });
  const setFields = (patch: Record<string, string>) =>
    setDraft({ ...draft, fields: { ...draft.fields, ...patch } });
  const done = startedCount(draft);
  const teamA = draft.teamA.trim() || "Team A";
  const teamB = draft.teamB.trim() || "Team B";
  const status = dirty
    ? { text: isSaved ? "● Unsaved changes" : "● Not saved yet", cls: "text-[#e8b13c]" }
    : { text: `Saved ✓ ${fmtTime(justSavedAt || draft.savedAt)}`, cls: "text-[#3fae6a]" };

  const jump = (n: number) => {
    setOpenPhases({ ...openPhases, [n]: true });
    requestAnimationFrame(() =>
      document.getElementById(`phase-${n}`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  return (
    <section className="pt-5">
      <button onClick={onBack} className="t-sm inline-flex items-center gap-1 font-bold text-[var(--page-muted)]">
        <ArrowLeft size={16} /> Matches
      </button>
      <h1 className="display mt-2 text-[clamp(1.55rem,7vw,2.2rem)] font-black uppercase leading-tight [overflow-wrap:anywhere]">
        {titleOf(draft)}
      </h1>
      <p className={`t-sm mt-1.5 font-extrabold ${status.cls}`} role="status">{status.text}</p>

      <div className={`${card} mt-4 p-4`}>
        <div className="grid gap-3 min-[420px]:grid-cols-[1fr_auto_1fr] min-[420px]:items-end">
          <Labeled label="Home team">
            <input className="field font-bold" value={draft.teamA} placeholder="Home team name"
              onChange={(e) => set({ teamA: e.target.value })} />
          </Labeled>
          <span className="display hidden pb-2.5 text-lg font-black text-[var(--accent)] min-[420px]:block">VS</span>
          <Labeled label="Away team">
            <input className="field font-bold" value={draft.teamB} placeholder="Away team name"
              onChange={(e) => set({ teamB: e.target.value })} />
          </Labeled>
        </div>
        <div className="mt-3 grid gap-3 min-[420px]:grid-cols-2">
          <Labeled label="Competition">
            <input className="field" value={draft.competition} placeholder="e.g. League, cup, stage"
              onChange={(e) => set({ competition: e.target.value })} />
          </Labeled>
          <Labeled label="Date">
            <input type="date" className="field" value={draft.date}
              onChange={(e) => set({ date: e.target.value })} />
          </Labeled>
        </div>
        <div className="mt-3">
          <Labeled label="Venue">
            <input className="field" value={draft.venue} placeholder="Stadium / venue"
              onChange={(e) => set({ venue: e.target.value })} />
          </Labeled>
        </div>
        <p className="t-sm mt-4 font-extrabold uppercase tracking-wide text-[var(--muted)]">Mode</p>
        <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-full border border-[var(--border)] bg-[var(--surface2)] p-1">
          {MODES.map((m) => (
            <button key={m.name} onClick={() => set({ mode: m.name })} aria-pressed={draft.mode === m.name}
              className={`t-sm rounded-full px-1 py-2.5 font-bold ${draft.mode === m.name ? "bg-[var(--accent)] text-[var(--accent-text)]" : "text-[var(--muted)]"}`}>
              {m.name}
            </button>
          ))}
        </div>
        <p className="t-sm mt-2 text-[var(--muted)]">
          {draft.mode === "Pre-match" && "Pre-match: work through Phases 1 to 9."}
          {draft.mode === "Live" && "Live: keep the Phase 3 turning points log + update Phase 5 data."}
          {draft.mode === "Post-match" && "Post-match: Phase 10 + tactical review. Always review (Rule 5)."}
        </p>

        <div className="mt-4 border-t border-[var(--border)] pt-3.5">
          <div className="flex items-center justify-between gap-3">
            <span className="t-sm font-extrabold">Progress</span>
            <span className="t-sm font-bold text-[var(--accent)]">{done}/10 phases · {verdictCount(draft)}/10 verdicts</span>
          </div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[var(--surface2)]" role="progressbar"
            aria-valuenow={done} aria-valuemin={0} aria-valuemax={10} aria-label="Phases started">
            <div className="h-full rounded-full bg-[var(--accent)] transition-all" style={{ width: `${done * 10}%` }} />
          </div>
        </div>
      </div>

      <AutoFillPanel draft={draft} setDraft={setDraft} card={card} accentBtn={accentBtn} apiKeys={apiKeys} />

      {saveError && (
        <p className="t-sm mt-3 flex items-center gap-2 rounded-xl border border-[#c0392b] bg-[var(--surface)] px-3 py-2.5 font-bold text-[#c0392b]">
          <AlertTriangle size={16} className="shrink-0" /> {saveError}
        </p>
      )}

      <LivePanel draft={draft} setField={setField} card={card} teamA={teamA} teamB={teamB} />
      <div className="mt-3"><EvidenceChainView analysis={draft} card={card} /></div>

      {/* Phase jump bar */}
      <div className="no-scrollbar sticky z-30 -mx-4 mt-4 flex gap-1.5 overflow-x-auto px-4 py-2"
        style={{ top: "calc(var(--safe-area-inset-top) + 3.65rem)", background: "color-mix(in srgb, var(--surface2) 90%, transparent)", backdropFilter: "blur(8px)" }}>
        {PHASES.map((p) => (
          <button key={p.n} onClick={() => jump(p.n)}
            className={`t-xs flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 font-black ${phaseStarted(draft, p)
              ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-text)]"
              : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]"}`}>
            {phaseStarted(draft, p) && <Check size={12} strokeWidth={3.5} />} P{p.n}
          </button>
        ))}
      </div>

      <div className="mt-2 space-y-3">
        {PHASES.map((p) => {
          const open = !!openPhases[p.n];
          const started = phaseStarted(draft, p);
          return (
            <article key={p.n} id={`phase-${p.n}`} className={`${card} overflow-hidden`}>
              <button onClick={() => setOpenPhases({ ...openPhases, [p.n]: !open })}
                aria-expanded={open} className="flex w-full items-center gap-3 p-4 text-left">
                <span className={`display flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-base font-black ${started ? "bg-[var(--accent)] text-[var(--accent-text)]" : "bg-[var(--surface2)] text-[var(--muted)]"}`}>
                  {p.n}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="t-xs block font-black uppercase tracking-[.14em] text-[var(--muted)]">Phase {p.n}</span>
                  <span className="t-body block font-extrabold leading-snug">{p.title}</span>
                </span>
                {started && <span className="t-xs shrink-0 font-bold text-[var(--accent)]">Started</span>}
                <ChevronDown size={20} className={`shrink-0 text-[var(--muted)] transition-transform ${open ? "rotate-180" : ""}`} />
              </button>

              {open && (
                <div className="border-t border-[var(--border)] px-4 pb-5 pt-4">
                  {p.note && (
                    <p className="t-sm mb-4 flex gap-2 rounded-xl bg-[var(--surface2)] px-3 py-2.5 font-semibold">
                      <Eye size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" /> {p.note}
                    </p>
                  )}
                  {draft.fields[`source_p${p.n}`] && (
                    <p className="t-xs mb-4 flex gap-1.5 font-bold text-[var(--muted)]">
                      <Database size={14} className="mt-0.5 shrink-0 text-[var(--accent)]" />
                      <span>{draft.fields[`source_p${p.n}`]} — auto-filled fields below are editable.</span>
                    </p>
                  )}
                  <PhaseSearchButtons phase={p.n} teamA={teamA} teamB={teamB} />
                      {p.n === 7
                        ? <Phase7 draft={draft} setField={setField} setFields={setFields} teamA={teamA} teamB={teamB} />
                        : p.n === 9
                          ? <Phase9 draft={draft} setField={setField} teamA={teamA} teamB={teamB} />
                          : (
                        <>
                          {p.n === 5 && <Phase5Stats draft={draft} setField={setField} setFields={setFields} teamA={teamA} teamB={teamB} />}
                          {p.n === 10 && <PostMatchEval draft={draft} setField={setField} teamA={teamA} teamB={teamB} />}
                        <div className="space-y-4">
                          <div className="grid grid-cols-2 gap-2" aria-hidden>
                            {[teamA, teamB].map((name, i) => (
                              <span key={i} className="t-xs rounded-lg bg-[var(--surface2)] px-2.5 py-1.5 text-center font-black uppercase tracking-wide [overflow-wrap:anywhere]">
                                {name}
                              </span>
                            ))}
                          </div>
                          {p.fields.map((f) => (
                            <div key={f.key}>
                              <FieldLabel f={f} />
                              {!f.shared ? (
                                <div className="mt-1.5 grid grid-cols-2 gap-2">
                                  {([["a", teamA], ["b", teamB]] as const).map(([side, name]) => (
                                    <label key={side} className="block min-w-0">
                                      <span className="t-xs mb-1 block font-black uppercase tracking-wide text-[var(--accent)] [overflow-wrap:anywhere]">{name}</span>
                                      {f.kind === "select" ? (
                                        <select className="field" value={draft.fields[`${f.key}_${side}`] || ""}
                                          aria-label={`${f.label} — ${name}`}
                                          onChange={(e) => setField(`${f.key}_${side}`, e.target.value)}>
                                          {f.options!.map((o) => <option key={o} value={o}>{o || "Select…"}</option>)}
                                        </select>
                                      ) : f.kind === "number" ? (
                                        <input type="number" inputMode="decimal" step="any" className="field text-center font-bold"
                                          value={draft.fields[`${f.key}_${side}`] || ""} placeholder={f.placeholder || "—"}
                                          aria-label={`${f.label} — ${name}`}
                                          onChange={(e) => setField(`${f.key}_${side}`, e.target.value)} />
                                      ) : (
                                        <textarea className="field" rows={f.rows ?? 2}
                                          value={draft.fields[`${f.key}_${side}`] || ""}
                                          placeholder={`${name}: write it, or "No reliable data"`}
                                          aria-label={`${f.label} — ${name}`}
                                          onChange={(e) => setField(`${f.key}_${side}`, e.target.value)} />
                                      )}
                                    </label>
                                  ))}
                                </div>
                              ) : f.kind === "select" ? (
                                <select className="field mt-1.5" value={draft.fields[f.key] || ""}
                                  onChange={(e) => setField(f.key, e.target.value)} aria-label={f.label}>
                                  {f.options!.map((o) => <option key={o} value={o}>{o || "Select…"}</option>)}
                                </select>
                              ) : (
                                <>
                                  <span className="t-xs mt-1 block font-black uppercase tracking-wide text-[var(--muted)]">Both teams / match</span>
                                  <textarea className="field mt-1" rows={f.rows ?? 2}
                                    value={draft.fields[f.key] || ""} placeholder="Write what the evidence says…"
                                    aria-label={f.label}
                                    onChange={(e) => setField(f.key, e.target.value)} />
                                </>
                              )}
                            </div>
                          ))}
                        </div>
                          {p.n === 4 && <MatchupBox draft={draft} setField={setField} teamA={teamA} teamB={teamB} />}
                          {p.n === 8 && <BettingPanel draft={draft} setField={setField} teamA={teamA} teamB={teamB} />}
                        </>
                      )}
                  <VerdictBox draft={draft} phase={p} teamA={teamA} teamB={teamB}
                    setField={setField} setFields={setFields} />
                </div>
              )}
            </article>
          );
        })}
      </div>

      <button onClick={onSave} className={`${accentBtn} t-lg mt-5 flex w-full items-center justify-center gap-2 py-4`}>
        <Save size={20} /> Save Analysis
      </button>
      <p className={`t-sm mt-2.5 text-center font-bold ${status.cls}`} role="status">
        {dirty ? `${status.text} — press Save Analysis to keep it in your Matches record.`
          : `${status.text} — reopen it anytime from Matches.`}
      </p>
      {!dirty && (
        <button onClick={onMatches} className="t-sm mx-auto mt-2 block font-bold text-[var(--accent)]">
          View in Matches record →
        </button>
      )}

      {isSaved && (confirmDel ? (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <span className="t-sm font-semibold text-[var(--page-text)]">Delete this analysis?</span>
          <button onClick={onDelete} className="t-sm rounded-full bg-[#c0392b] px-4 py-2 font-bold text-white">Yes, delete</button>
          <button onClick={() => setConfirmDel(false)} className="t-sm rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 font-bold text-[var(--text)]">Keep it</button>
        </div>
      ) : (
        <button onClick={() => setConfirmDel(true)}
          className="t-sm mx-auto mt-5 flex items-center gap-1.5 font-semibold text-[#ff8a7a]">
          <Trash2 size={15} /> Delete this analysis
        </button>
      ))}

      {/* Always-visible manual save bar, above the bottom nav */}
      <div className="fixed inset-x-0 z-40 px-4"
        style={{ bottom: "calc(4.55rem + env(safe-area-inset-bottom, 0px))" }}>
        <div className="mx-auto flex w-full max-w-[508px] items-center gap-3 rounded-2xl border-2 border-[var(--accent)] bg-[var(--surface)] p-2.5 pl-4 text-[var(--text)] shadow-[0_14px_34px_rgba(0,0,0,.35)]">
          <span className="min-w-0 flex-1">
            <span className={`t-sm block truncate font-extrabold ${dirty ? "text-[#b07d10]" : "text-[#2e7d4f]"}`} role="status">
              {status.text}
            </span>
            <span className="t-xs block truncate font-semibold text-[var(--muted)]">{titleOf(draft)}</span>
          </span>
          <button onClick={onSave}
            className="t-body flex shrink-0 items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-3 font-black uppercase tracking-wide text-[var(--accent-text)]">
            <Save size={19} strokeWidth={2.6} /> Save Analysis
          </button>
        </div>
      </div>
    </section>
  );
}

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="t-sm mb-1.5 block font-extrabold">{label}</span>
      {children}
    </label>
  );
}
function FieldLabel({ f }: { f: FieldDef }) {
  return (
    <span className="block">
      <span className="t-body font-bold leading-snug">{f.label}</span>
      {f.hint && <span className="t-sm block text-[var(--muted)]">{f.hint}</span>}
    </span>
  );
}

/* Verdict at the end of EVERY phase — one per team, gold box */
function VerdictBox({ draft, phase, teamA, teamB, setField, setFields }: {
  draft: Analysis; phase: PhaseDef; teamA: string; teamB: string;
  setField: (k: string, v: string) => void; setFields: (p: Record<string, string>) => void;
}) {
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [generated, setGenerated] = useState(false);
  const keyA = verdictKey(phase.n, "a");
  const keyB = verdictKey(phase.n, "b");
  const hasVerdict = !!(draft.fields[keyA]?.trim() || draft.fields[keyB]?.trim());
  const generate = () => {
    setFields({
      [keyA]: generateVerdict(draft, phase, "a"),
      [keyB]: generateVerdict(draft, phase, "b"),
    });
    setConfirmReplace(false); setGenerated(true);
  };
  return (
    <div className="mt-6 rounded-2xl border-2 border-[var(--accent)] p-4"
      style={{ background: "color-mix(in srgb, var(--accent) 13%, var(--surface))" }}>
      <h3 className="display flex items-center gap-2 text-base font-black uppercase tracking-wide">
        <Scale size={18} className="shrink-0 text-[var(--accent)]" />
        Phase {phase.n} Verdict
      </h3>
      <p className="t-sm mt-1 text-[var(--muted)]">
        Based only on what you filled in above for {teamA} and {teamB} in this phase.
      </p>
      {confirmReplace ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="t-sm font-bold">Replace your verdict text with a generated one?</span>
          <button onClick={generate} className="t-sm rounded-full bg-[var(--accent)] px-4 py-2 font-black text-[var(--accent-text)]">
            Yes, generate
          </button>
          <button onClick={() => setConfirmReplace(false)} className="t-sm rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 font-bold">
            Keep mine
          </button>
        </div>
      ) : (
        <button onClick={() => (hasVerdict ? setConfirmReplace(true) : generate())}
          className="t-sm mt-3 inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2.5 font-black text-[var(--accent-text)]">
          <Zap size={16} strokeWidth={2.6} /> Generate verdict from my info
        </button>
      )}
      {generated && !confirmReplace && (
        <p className="t-xs mt-2 font-bold text-[var(--muted)]">
          Generated from your Phase {phase.n} info only — edit it freely, then press Save Analysis.
        </p>
      )}
      <div className="mt-4 space-y-4">
        {([[keyA, teamA], [keyB, teamB]] as const).map(([key, name]) => (
          <label key={key} className="block">
            <span className="t-body mb-1.5 block font-extrabold [overflow-wrap:anywhere]">
              Verdict — {name}
            </span>
            <textarea className="field" rows={4} value={draft.fields[key] || ""}
              placeholder={`Your Phase ${phase.n} verdict for ${name}…`}
              aria-label={`Phase ${phase.n} verdict — ${name}`}
              onChange={(e) => { setField(key, e.target.value); setGenerated(false); }} />
          </label>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Phase 4 tactical matchup ---------------- */
function MatchupBox({ draft, setField, teamA, teamB }: {
  draft: Analysis; setField: (k: string, v: string) => void; teamA: string; teamB: string;
}) {
  const [note, setNote] = useState("");
  const generate = () => {
    const pick = (keys: string[], side: "a" | "b") => keys
      .map((k) => {
        const f = PHASES[3].fields.find((x) => x.key === k);
        const v = (draft.fields[`${k}_${side}`] || "").trim();
        return v && f ? `${f.label.toLowerCase()}: ${v.replace(/\s+/g, " ")}` : "";
      }).filter(Boolean);
    const aStrength = pick(["p4_attack", "p4_wing", "p4_halfspace", "p4_transitions", "p4_setpiece_sw", "p4_press_type"], "a");
    const bWeak = pick(["p4_def_weakness", "p4_defence", "p4_transition_sw", "p4_setpiece_sw", "p4_outposs"], "b");
    const bStrength = pick(["p4_attack", "p4_wing", "p4_halfspace", "p4_transitions", "p4_setpiece_sw", "p4_press_type"], "b");
    const aWeak = pick(["p4_def_weakness", "p4_defence", "p4_transition_sw", "p4_setpiece_sw", "p4_outposs"], "a");
    const sentence = (att: string, def: string, s: string[], w: string[]) =>
      s.length === 0 && w.length === 0
        ? `Not enough tactical evidence entered to say how ${att} can exploit ${def}. Fill in the Phase 4 fields above — no tactics will be invented.`
        : `How ${att} can exploit ${def}: ${s.length ? `${att} — ${s.join("; ")}.` : `No attacking strengths entered for ${att} yet.`} ${w.length ? `${def} — ${w.join("; ")}.` : `No weaknesses entered for ${def} yet.`}`;
    setField("matchup_verdict",
      `${sentence(teamA, teamB, aStrength, bWeak)}\n\n${sentence(teamB, teamA, bStrength, aWeak)}`);
    setNote("Generated only from your Phase 4 entries above — edit it freely, then Save.");
  };
  return (
    <div className="mt-6 rounded-2xl border-2 border-[var(--accent)] p-4"
      style={{ background: "color-mix(in srgb, var(--accent) 10%, var(--surface))" }}>
      <h3 className="display flex items-center gap-2 text-base font-black uppercase tracking-wide">
        <Scale size={18} className="text-[var(--accent)]" /> Tactical Matchup
      </h3>
      <div className="mt-3 space-y-4">
        {([["p4_exploit_a", `How ${teamA} can exploit ${teamB}`], ["p4_exploit_b", `How ${teamB} can exploit ${teamA}`]] as const).map(([key, label]) => (
          <label key={key} className="block">
            <span className="t-body mb-1.5 block font-extrabold [overflow-wrap:anywhere]">{label}</span>
            <textarea className="field" rows={3} value={draft.fields[key] || ""} aria-label={label}
              placeholder="Based on the tactical fields above…"
              onChange={(e) => setField(key, e.target.value)} />
          </label>
        ))}
      </div>
      <button onClick={generate} className="t-sm mt-3 inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2.5 font-black text-[var(--accent-text)]">
        <Zap size={16} /> Generate matchup verdict
      </button>
      {note && <p className="t-xs mt-2 font-bold text-[var(--muted)]" role="status">{note}</p>}
      <label className="mt-3 block">
        <span className="t-sm mb-1.5 block font-extrabold">Matchup verdict</span>
        <textarea className="field" rows={5} value={draft.fields.matchup_verdict || ""}
          placeholder="Generate it from your entries, or write your own…"
          onChange={(e) => setField("matchup_verdict", e.target.value)} />
      </label>
    </div>
  );
}

/* ---------------- Phase 5 statistical engine ---------------- */
const STAT_FIELDS: [string, string][] = [
  ["xg", "xG / match"], ["xga", "xGA / match"], ["shots", "Shots / match"],
  ["sot", "Shots on target / match"], ["big_created", "Big chances created"],
  ["big_conceded", "Big chances conceded"], ["goals_for", "Goals scored / match"],
  ["goals_against", "Goals conceded / match"], ["h1_for", "1st-half goals for"],
  ["h1_against", "1st-half goals against"], ["h2_for", "2nd-half goals for"],
  ["h2_against", "2nd-half goals against"], ["home_xg", "Home xG"], ["home_xga", "Home xGA"],
  ["away_xg", "Away xG"], ["away_xga", "Away xGA"], ["possession", "Possession %"],
  ["ppda", "PPDA"], ["corners", "Corners / match"], ["sd", "SD / spread (consistency)"],
];
function Phase5Stats({ draft, setField, setFields, teamA, teamB }: {
  draft: Analysis; setField: (k: string, v: string) => void;
  setFields: (p: Record<string, string>) => void; teamA: string; teamB: string;
}) {
  const [sent, setSent] = useState("");
  const v = (key: string, side: "a" | "b") => {
    const n = parseFloat(draft.fields[`p5n_${key}_${side}`] || "");
    return Number.isFinite(n) ? n : null;
  };
  const interpret = (side: "a" | "b", name: string): string[] => {
    const out: string[] = [];
    const xg = v("xg", side), xga = v("xga", side), gf = v("goals_for", side), ga = v("goals_against", side);
    const shots = v("shots", side), bc = v("big_created", side);
    if (xg !== null && xga !== null) {
      const diff = xg - xga;
      out.push(`xG difference ${diff >= 0 ? "+" : ""}${f2(diff)} per match — ${diff > 0.3 ? "creating clearly better chances than they concede" : diff < -0.3 ? "conceding better chances than they create" : "roughly even chance quality for and against"}.`);
      // Expected points from a Poisson model of their own xG/xGA profile.
      const model = runEngine(Math.max(xg, 0.05), Math.max(xga, 0.05), -0.13);
      out.push(`Expected points ≈ ${f2(3 * model.home + model.draw)} per match if their xG/xGA profile repeated against an average opponent (Poisson estimate, not a guarantee).`);
    }
    if (gf !== null && xg !== null && xg > 0) {
      const ratio = gf / xg;
      out.push(`Conversion: ${f2(gf)} goals vs ${f2(xg)} xG (${f2(ratio)}×) — ${ratio > 1.15 ? "finishing above chance quality; regression risk" : ratio < 0.85 ? "finishing below chance quality; goals may be due" : "finishing in line with chance quality"}.`);
    }
    if (ga !== null && xga !== null && xga > 0)
      out.push(`Defensive conversion: ${f2(ga)} conceded vs ${f2(xga)} xGA — ${ga < xga * 0.85 ? "conceding fewer than chances suggest (keeper/luck); regression risk" : ga > xga * 1.15 ? "conceding more than chances suggest" : "in line with chances conceded"}.`);
    if (xg !== null && shots !== null && shots > 0)
      out.push(`Shot quality: ${f2(xg / shots, 3)} xG per shot — ${xg / shots >= 0.12 ? "high-quality locations" : xg / shots >= 0.09 ? "average locations" : "low-quality / speculative shooting"}.`);
    if (gf !== null && bc !== null && bc > 0)
      out.push(`Big-chance conversion proxy: ${f2(gf)} goals from ${f2(bc)} big chances created per match.`);
    const h1 = v("h1_for", side), h2 = v("h2_for", side);
    if (h1 !== null && h2 !== null)
      out.push(`Half tendency: ${f2(h1)} 1st-half vs ${f2(h2)} 2nd-half goals for — ${h1 > h2 + 0.15 ? "stronger early" : h2 > h1 + 0.15 ? "stronger late" : "even across halves"}.`);
    const hxg = v("home_xg", side), axg = v("away_xg", side);
    if (hxg !== null && axg !== null)
      out.push(`Home/away xG split: ${f2(hxg)} home vs ${f2(axg)} away (${hxg - axg >= 0 ? "+" : ""}${f2(hxg - axg)} at home).`);
    const sd = v("sd", side);
    if (sd !== null)
      out.push(`Consistency: SD ${f2(sd)} — ${sd < 0.8 ? "low spread, the mean is more trustworthy" : sd > 1.4 ? "high spread / volatile, trust the mean less" : "moderate spread"}.`);
    const poss = v("possession", side), ppda = v("ppda", side);
    if (poss !== null) out.push(`Possession ${f2(poss, 0)}% — possession alone is not effectiveness; read it with xG.`);
    if (ppda !== null) out.push(`PPDA ${f2(ppda, 1)} — ${ppda < 9 ? "intense pressing" : ppda > 14 ? "passive / low pressing" : "moderate pressing"} (lower = more intense).`);
    return out.length ? out : [`${name}: No reliable data entered yet — add numbers above and interpretation will be calculated from them only.`];
  };
  const sendToEngine = () => {
    const blend = (own: number | null, opp: number | null) =>
      own !== null && opp !== null ? (own + opp) / 2 : own ?? opp;
    const la = blend(v("xg", "a"), v("xga", "b"));
    const lb = blend(v("xg", "b"), v("xga", "a"));
    if (la === null && lb === null) { setSent("No xG/xGA entered yet — nothing to send. No numbers invented."); return; }
    const patch: Record<string, string> = {};
    if (la !== null) patch.p7_xg_a = la.toFixed(2);
    if (lb !== null) patch.p7_xg_b = lb.toFixed(2);
    setFields(patch);
    setSent(`Sent to Phase 7: λ ${teamA} ${la !== null ? f2(la) : "—"}, λ ${teamB} ${lb !== null ? f2(lb) : "—"} (average of own xG and opponent xGA where both exist). Check Phase 7, then Save.`);
  };
  return (
    <div className="mb-5 rounded-2xl border border-[var(--border)] bg-[var(--surface2)]/60 p-4">
      <h3 className="display flex items-center gap-2 text-base font-black uppercase tracking-wide">
        <Calculator size={18} className="text-[var(--accent)]" /> Statistical Engine — numbers per match
      </h3>
      <p className="t-sm mt-1 text-[var(--muted)]">Enter only reliable numbers. Leave blank rather than guessing.</p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {([["a", teamA], ["b", teamB]] as const).map(([side, name]) => (
          <div key={side} className="min-w-0">
            <h4 className="t-sm mb-2 rounded-lg bg-[var(--surface)] px-2.5 py-1.5 text-center font-black uppercase tracking-wide [overflow-wrap:anywhere]">{name}</h4>
            <div className="space-y-2.5">
              {STAT_FIELDS.map(([key, label]) => (
                <NumInput key={key} label={label} value={draft.fields[`p5n_${key}_${side}`] || ""}
                  onChange={(val) => setField(`p5n_${key}_${side}`, val)} />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 grid gap-3 min-[420px]:grid-cols-2">
        {([["a", teamA], ["b", teamB]] as const).map(([side, name]) => (
          <div key={side} className="rounded-xl bg-[var(--surface)] p-3.5">
            <h4 className="t-sm font-extrabold [overflow-wrap:anywhere]">Interpretation — {name}</h4>
            <ul className="mt-1.5 space-y-1.5">
              {interpret(side, name).map((line, i) => (
                <li key={i} className="t-sm flex gap-2"><span className="mt-[.55em] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" /><span>{line}</span></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <button onClick={sendToEngine} className="t-sm mt-4 inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2.5 font-black text-[var(--accent-text)]">
        <ArrowRight size={16} /> Send xG to Prediction Engine
      </button>
      {sent && <p className="t-sm mt-2 font-semibold" role="status">{sent}</p>}
    </div>
  );
}

/* ---------------- Betting intelligence (Phase 8) ---------------- */
function BettingPanel({ draft, setField, teamA, teamB }: {
  draft: Analysis; setField: (k: string, v: string) => void; teamA: string; teamB: string;
}) {
  const rows = betRows(draft);
  const confidence = confidenceOf(draft);
  const eng = engineFromFields(draft.fields);
  const save = (next: BetRow[]) => setField("betting_rows", JSON.stringify(next));
  const update = (id: string, patch: Partial<BetRow>) =>
    save(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const addRow = (market = "", model = "") =>
    save([...rows, { id: Math.random().toString(36).slice(2, 9), market, odds: "", model, opening: "", current: "" }]);
  const quick: [string, number | undefined][] = eng ? [
    [`${teamA} Win`, eng.blended.home], ["Draw", eng.blended.draw], [`${teamB} Win`, eng.blended.away],
    ["BTTS Yes", eng.poisson.btts], ["Over 2.5", eng.poisson.over["2.5"]],
  ] : [];
  return (
    <div className="mt-6 rounded-2xl border-2 border-[var(--accent)] p-4"
      style={{ background: "color-mix(in srgb, var(--accent) 10%, var(--surface))" }}>
      <h3 className="display flex items-center gap-2 text-base font-black uppercase tracking-wide">
        <Wallet size={18} className="text-[var(--accent)]" /> Betting Intelligence
      </h3>
      <p className="t-sm mt-1 text-[var(--muted)]">
        A likely outcome is not the same as a valuable bet. Implied = 100 ÷ odds · Fair odds = 100 ÷ model % ·
        EV per unit = model × (odds − 1) − (1 − model). Analysis tool only, not financial advice. Never 100% safe.
      </p>
      {eng ? (
        <div className="mt-3">
          <p className="t-xs font-black uppercase tracking-wide text-[var(--muted)]">Add row with model % from engine</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {quick.map(([label, p]) => (
              <button key={label} onClick={() => addRow(label, p !== undefined ? (p * 100).toFixed(1) : "")}
                className="t-xs rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 font-bold [overflow-wrap:anywhere]">
                + {label} {p !== undefined ? pct(p) : ""}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p className="t-sm mt-3 font-semibold">No engine probabilities yet — enter λ for both teams in Phase 7 to auto-fill model %.</p>
      )}
      <div className="mt-4 space-y-3">
        {rows.map((row) => {
          const m = betMath(row, confidence);
          return (
            <article key={row.id} className="rounded-xl bg-[var(--surface)] p-3.5">
              <div className="flex items-start gap-2">
                <input className="field font-bold" value={row.market} placeholder="Market, e.g. Over 2.5"
                  aria-label="Market name" onChange={(e) => update(row.id, { market: e.target.value })} />
                <button aria-label="Remove betting row" onClick={() => save(rows.filter((r) => r.id !== row.id))}
                  className="shrink-0 rounded-full border border-[var(--border)] p-2.5 text-[#c0392b]"><Trash2 size={16} /></button>
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-2.5 min-[420px]:grid-cols-4">
                <NumInput label="Bookmaker odds" value={row.odds} placeholder="2.00" onChange={(v) => update(row.id, { odds: v })} />
                <NumInput label="Model probability %" value={row.model} placeholder="60" onChange={(v) => update(row.id, { model: v })} />
                <NumInput label="Opening odds" value={row.opening} placeholder="—" onChange={(v) => update(row.id, { opening: v })} />
                <NumInput label="Current odds" value={row.current} placeholder="—" onChange={(v) => update(row.id, { current: v })} />
              </div>
              {m ? (
                <div className="t-sm mt-3 space-y-1">
                  <p>Implied <b>{pct(m.implied)}</b> · Fair odds <b>{f2(m.fairOdds)}</b> · Edge <b>{m.edge >= 0 ? "+" : ""}{pct(m.edge)}</b> · EV/unit <b>{m.ev >= 0 ? "+" : ""}{f2(m.ev, 3)}</b>
                    {m.movement !== null && <> · Odds movement <b>{m.movement >= 0 ? "+" : ""}{f2(m.movement, 1)}%</b></>}</p>
                  <p>Kelly stake: full <b>{pct(m.kelly)}</b> · quarter-Kelly <b>{pct(m.kelly / 4)}</b> of bankroll (capped; staking is risky — many analysts stake far less or nothing).</p>
                  <p className={`font-extrabold ${m.verdict.startsWith("Potential") ? "text-[#2e7d4f]" : "text-[#c0392b]"}`}>{m.verdict}</p>
                </div>
              ) : (
                <p className="t-sm mt-2.5 text-[var(--muted)]">Enter odds above 1.00 and a model % between 0 and 100 to calculate implied probability, edge and EV.</p>
              )}
            </article>
          );
        })}
        {rows.length === 0 && <p className="t-sm text-[var(--muted)]">No betting rows yet.</p>}
      </div>
      <button onClick={() => addRow()} className="t-sm mt-3 inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2.5 font-black text-[var(--accent-text)]">
        <Plus size={16} /> Add market row
      </button>
      <p className="t-xs mt-3 font-semibold text-[var(--muted)]">
        No-bet rule: edge under 3% or Low confidence ({confidence || "not set"}) → NO BET. Bookmaker margin and model uncertainty can erase a small edge. Nothing here is guaranteed.
      </p>
    </div>
  );
}

/* ---------------- Live-match intelligence ---------------- */
function LivePanel({ draft, setField, card, teamA, teamB }: {
  draft: Analysis; setField: (k: string, v: string) => void; card: string; teamA: string; teamB: string;
}) {
  const [open, setOpen] = useState(draft.mode === "Live");
  const [result, setResult] = useState<null | {
    home: number; draw: number; away: number; nextA: number; nextB: number; nextNone: number;
    btts: number; over25: number; remA: number; remB: number; minute: number;
  }>(null);
  const [error, setError] = useState("");
  const [logMinute, setLogMinute] = useState("");
  const [logText, setLogText] = useState("");
  const f = draft.fields;
  const calculate = () => {
    const eng = engineFromFields(f);
    const minute = parseFloat(f.live_minute || "");
    const scoreA = parseFloat(f.live_score_a || "0"), scoreB = parseFloat(f.live_score_b || "0");
    if (!eng) { setError("Enter λ (expected goals) for both teams in Phase 7 first — live probabilities need a pre-match baseline."); setResult(null); return; }
    if (!Number.isFinite(minute) || minute < 0 || minute > 90) { setError("Enter the current minute (0–90)."); setResult(null); return; }
    setError("");
    const remaining = Math.max(0, (90 - minute) / 90);
    const redFactorRaw = parseFloat(f.live_red_factor || "");
    const redFactor = Number.isFinite(redFactorRaw) ? clamp(redFactorRaw, 0, 1) : 0.75;
    const redA = parseFloat(f.live_red_a || "0") || 0, redB = parseFloat(f.live_red_b || "0") || 0;
    // Live xG pace adjustment: if a team is creating faster/slower than expected, nudge remaining lambda (capped).
    const pace = (liveXg: string, lambda: number) => {
      const lx = parseFloat(liveXg || "");
      if (!Number.isFinite(lx) || minute < 10) return 1;
      const expectedByNow = lambda * (minute / 90);
      if (expectedByNow <= 0.05) return 1;
      return clamp(0.7 + 0.3 * (lx / expectedByNow), 0.6, 1.5);
    };
    const remA = eng.la * remaining * Math.pow(redFactor, redA) * pace(f.live_xg_a, eng.la);
    const remB = eng.lb * remaining * Math.pow(redFactor, redB) * pace(f.live_xg_b, eng.lb);
    const rest = runEngine(Math.max(remA, 0.001), Math.max(remB, 0.001), eng.rho);
    let home = 0, draw = 0, away = 0, btts = 0, over25 = 0;
    for (let x = 0; x < rest.matrix.length; x++) for (let y = 0; y < rest.matrix[x].length; y++) {
      const p = rest.matrix[x][y], fa = scoreA + x, fb = scoreB + y;
      if (fa > fb) home += p; else if (fa === fb) draw += p; else away += p;
      if (fa > 0 && fb > 0) btts += p;
      if (fa + fb > 2.5) over25 += p;
    }
    const totalRem = remA + remB;
    const pAnyGoal = 1 - Math.exp(-totalRem);
    setResult({
      home, draw, away, btts, over25, remA, remB, minute,
      nextA: totalRem > 0 ? pAnyGoal * (remA / totalRem) : 0,
      nextB: totalRem > 0 ? pAnyGoal * (remB / totalRem) : 0,
      nextNone: Math.exp(-totalRem),
    });
  };
  const addLog = () => {
    if (!logText.trim()) return;
    const entry = `${logMinute.trim() ? `${logMinute.trim()}'` : "—"} ${logText.trim()}`;
    setField("live_log", [f.live_log, entry].filter(Boolean).join("\n"));
    setLogText(""); setLogMinute("");
  };
  return (
    <div className={`${card} mt-4 overflow-hidden`}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-3 p-4 text-left">
        <Radio size={20} className="shrink-0 text-[var(--accent)]" />
        <span className="min-w-0 flex-1">
          <span className="t-body block font-extrabold">Live-Match Intelligence</span>
          <span className="t-sm block text-[var(--muted)]">You enter the live state — no simulated scores.</span>
        </span>
        <ChevronDown size={20} className={`shrink-0 text-[var(--muted)] transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="border-t border-[var(--border)] px-4 pb-5 pt-4">
          <div className="grid grid-cols-3 gap-2.5">
            <NumInput label="Minute" value={f.live_minute || ""} placeholder="0–90" onChange={(v) => setField("live_minute", v)} />
            <NumInput label={`Score — ${teamA}`} value={f.live_score_a || ""} placeholder="0" onChange={(v) => setField("live_score_a", v)} />
            <NumInput label={`Score — ${teamB}`} value={f.live_score_b || ""} placeholder="0" onChange={(v) => setField("live_score_b", v)} />
            <NumInput label={`Live xG — ${teamA}`} value={f.live_xg_a || ""} onChange={(v) => setField("live_xg_a", v)} />
            <NumInput label={`Live xG — ${teamB}`} value={f.live_xg_b || ""} onChange={(v) => setField("live_xg_b", v)} />
            <NumInput label="Red-card factor (0–1)" value={f.live_red_factor || ""} placeholder="0.75" onChange={(v) => setField("live_red_factor", v)} />
            <NumInput label={`Shots — ${teamA}`} value={f.live_shots_a || ""} onChange={(v) => setField("live_shots_a", v)} />
            <NumInput label={`Shots — ${teamB}`} value={f.live_shots_b || ""} onChange={(v) => setField("live_shots_b", v)} />
            <NumInput label={`Possession % — ${teamA}`} value={f.live_poss_a || ""} onChange={(v) => setField("live_poss_a", v)} />
            <NumInput label={`Red cards — ${teamA}`} value={f.live_red_a || ""} placeholder="0" onChange={(v) => setField("live_red_a", v)} />
            <NumInput label={`Red cards — ${teamB}`} value={f.live_red_b || ""} placeholder="0" onChange={(v) => setField("live_red_b", v)} />
          </div>
          <div className="mt-3 grid gap-3 min-[420px]:grid-cols-2">
            <label className="block">
              <span className="t-sm mb-1.5 block font-extrabold">Momentum</span>
              <select className="field" value={f.live_momentum || ""} onChange={(e) => setField("live_momentum", e.target.value)}>
                <option value="">Select…</option>
                <option>{teamA} on top</option><option>Even</option><option>{teamB} on top</option>
              </select>
            </label>
            <label className="block">
              <span className="t-sm mb-1.5 block font-extrabold">Midfield control</span>
              <select className="field" value={f.live_midfield || ""} onChange={(e) => setField("live_midfield", e.target.value)}>
                <option value="">Select…</option>
                <option>{teamA} controlling</option><option>Contested</option><option>{teamB} controlling</option>
                <option>{teamA} has lost control</option><option>{teamB} has lost control</option>
              </select>
            </label>
          </div>
          <label className="mt-3 block">
            <span className="t-sm mb-1.5 block font-extrabold">Substitutions / tactical changes</span>
            <textarea className="field" rows={2} value={f.live_subs || ""} placeholder="Who came on, shape change, effect…"
              onChange={(e) => setField("live_subs", e.target.value)} />
          </label>
          {(f.live_midfield || "").includes("lost control") && (
            <p className="t-sm mt-3 rounded-xl bg-[var(--surface2)] px-3 py-2.5 font-semibold">
              Midfield control lost usually means worse field position and chance quality — reflect that by lowering that team's live xG pace / remaining expectation before recalculating, rather than trusting the pre-match λ.
            </p>
          )}
          <button onClick={calculate} className="t-sm mt-4 inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2.5 font-black text-[var(--accent-text)]">
            <Activity size={16} /> Calculate Live Probabilities
          </button>
          {error && <p className="t-sm mt-2 font-bold text-[#c0392b]" role="status">{error}</p>}
          {result && (
            <div className="mt-4 space-y-2.5" role="status">
              <p className="t-sm font-semibold">At {result.minute}' — remaining λ {teamA} {f2(result.remA)}, {teamB} {f2(result.remB)} (time, red cards and live xG pace adjusted).</p>
              <HdaBar home={result.home} draw={result.draw} away={result.away} teamA={teamA} teamB={teamB} />
              <ProbBar label={`Next goal — ${teamA}`} p={result.nextA} />
              <ProbBar label={`Next goal — ${teamB}`} p={result.nextB} />
              <ProbBar label="No more goals" p={result.nextNone} />
              <ProbBar label="BTTS (live)" p={result.btts} />
              <ProbBar label="Over 2.5 (live)" p={result.over25} />
            </div>
          )}
          <h4 className="t-sm mt-5 font-extrabold uppercase tracking-wide text-[var(--muted)]">Turning points log</h4>
          <div className="mt-2 flex gap-2">
            <input className="field w-20 shrink-0 text-center" value={logMinute} placeholder="Min" inputMode="numeric"
              aria-label="Turning point minute" onChange={(e) => setLogMinute(e.target.value)} />
            <input className="field" value={logText} placeholder="Goal, red card, sub, momentum shift…"
              aria-label="Turning point" onChange={(e) => setLogText(e.target.value)} />
            <button onClick={addLog} className="t-sm shrink-0 rounded-full bg-[var(--accent)] px-4 font-black text-[var(--accent-text)]">Add</button>
          </div>
          <textarea className="field mt-2.5" rows={3} value={f.live_log || ""} aria-label="Turning points log"
            placeholder="Entries you add appear here — edit freely."
            onChange={(e) => setField("live_log", e.target.value)} />
        </div>
      )}
    </div>
  );
}

/* ---------------- Post-match evaluation (Phase 10) ---------------- */
function PostMatchEval({ draft, setField, teamA, teamB }: {
  draft: Analysis; setField: (k: string, v: string) => void; teamA: string; teamB: string;
}) {
  const f = draft.fields;
  const fa = parseFloat(f.p10_final_a || ""), fb = parseFloat(f.p10_final_b || "");
  const hasScore = Number.isFinite(fa) && Number.isFinite(fb);
  const eng = engineFromFields(f);
  const pred = predictedProbs(draft);
  const actualXgA = parseFloat(f.p10_actual_xg_a || ""), actualXgB = parseFloat(f.p10_actual_xg_b || "");
  const lines: string[] = [];
  if (hasScore && pred) {
    const actual = fa > fb ? teamA : fa === fb ? "Draw" : teamB;
    const pick = pred.home >= pred.draw && pred.home >= pred.away ? teamA : pred.draw >= pred.away ? "Draw" : teamB;
    lines.push(`Predicted (${pred.source}): ${teamA} ${pct(pred.home, 0)}, Draw ${pct(pred.draw, 0)}, ${teamB} ${pct(pred.away, 0)}. Actual: ${actual}. Top pick ${pick === actual ? "correct ✓" : `was ${pick} ✗`}.`);
    const pActual = fa > fb ? pred.home : fa === fb ? pred.draw : pred.away;
    lines.push(`Calibration note: we gave the actual outcome ${pct(pActual, 0)} — ${pActual >= 0.5 ? "the most likely thing happened" : pActual >= 0.25 ? "a plausible outcome happened; one match proves little" : "an unlikely outcome happened; check for bad analysis vs variance below"}. A ${pct(pActual, 0)} event still fails ${pct(1 - pActual, 0)} of the time.`);
  }
  if (hasScore && eng) {
    lines.push(`Goals: predicted λ total ${f2(eng.rawLa + eng.rawLb)}, actual ${fa + fb} (${fa + fb > eng.rawLa + eng.rawLb ? "more" : "fewer"} than expected). BTTS predicted ${pct(eng.poisson.btts, 0)} — actual ${fa > 0 && fb > 0 ? "yes" : "no"} (${(eng.poisson.btts >= 0.5) === (fa > 0 && fb > 0) ? "correct lean ✓" : "wrong lean ✗"}). Over 2.5 predicted ${pct(eng.poisson.over["2.5"], 0)} — actual ${fa + fb > 2.5 ? "over" : "under"} (${(eng.poisson.over["2.5"] >= 0.5) === (fa + fb > 2.5) ? "correct lean ✓" : "wrong lean ✗"}).`);
  }
  if (eng && Number.isFinite(actualXgA) && Number.isFinite(actualXgB)) {
    lines.push(`xG error: ${teamA} predicted λ ${f2(eng.rawLa)} vs actual xG ${f2(actualXgA)} (error ${f2(actualXgA - eng.rawLa)}); ${teamB} predicted λ ${f2(eng.rawLb)} vs actual xG ${f2(actualXgB)} (error ${f2(actualXgB - eng.rawLb)}).`);
  }
  return (
    <div className="mb-5 rounded-2xl border border-[var(--border)] bg-[var(--surface2)]/60 p-4">
      <h3 className="display flex items-center gap-2 text-base font-black uppercase tracking-wide">
        <RotateCcw size={18} className="text-[var(--accent)]" /> Automatic Evaluation
      </h3>
      <p className="t-sm mt-1 text-[var(--muted)]">Enter the final score (and actual xG if you have it). Comparison is calculated from your Phase 7 numbers — nothing is fetched.</p>
      <div className="mt-3 grid grid-cols-2 gap-2.5 min-[420px]:grid-cols-4">
        <NumInput label={`Final goals — ${teamA}`} value={f.p10_final_a || ""} placeholder="0" onChange={(v) => setField("p10_final_a", v)} />
        <NumInput label={`Final goals — ${teamB}`} value={f.p10_final_b || ""} placeholder="0" onChange={(v) => setField("p10_final_b", v)} />
        <NumInput label={`Actual xG — ${teamA}`} value={f.p10_actual_xg_a || ""} onChange={(v) => setField("p10_actual_xg_a", v)} />
        <NumInput label={`Actual xG — ${teamB}`} value={f.p10_actual_xg_b || ""} onChange={(v) => setField("p10_actual_xg_b", v)} />
      </div>
      {lines.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {lines.map((line, i) => (
            <li key={i} className="t-sm flex gap-2 rounded-xl bg-[var(--surface)] px-3 py-2.5 font-semibold">
              <Check size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" /><span>{line}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="t-sm mt-3 font-semibold">Add a final score and Phase 7 probabilities/lambdas to see predicted vs actual.</p>
      )}
    </div>
  );
}

/* ---------------- Mathematical prediction engine (Phase 7) ---------------- */
function EnginePanel({ draft, setField, setFields, teamA, teamB }: {
  draft: Analysis; setField: (k: string, v: string) => void;
  setFields: (p: Record<string, string>) => void; teamA: string; teamB: string;
}) {
  const f = draft.fields;
  const eng = engineFromFields(f);
  const [mc, setMc] = useState<null | { home: number; draw: number; away: number; btts: number; over25: number }>(null);
  const [applied, setApplied] = useState("");
  const runMonteCarlo = () => {
    if (!eng) return;
    const N = 10000;
    let home = 0, draw = 0, away = 0, btts = 0, over25 = 0;
    for (let i = 0; i < N; i++) {
      const x = poissonSample(eng.la), y = poissonSample(eng.lb);
      if (x > y) home++; else if (x === y) draw++; else away++;
      if (x > 0 && y > 0) btts++;
      if (x + y > 2.5) over25++;
    }
    setMc({ home: home / N, draw: draw / N, away: away / N, btts: btts / N, over25: over25 / N });
  };
  const applyToAnalysis = () => {
    if (!eng) return;
    const p = eng.poisson, b = eng.blended;
    const top = p.scores[0];
    setFields({
      p7_home: (b.home * 100).toFixed(1), p7_draw: (b.draw * 100).toFixed(1), p7_away: (b.away * 100).toFixed(1),
      p7_btts: (p.btts * 100).toFixed(1), p7_a_scores: (p.aScores * 100).toFixed(1), p7_b_scores: (p.bScores * 100).toFixed(1),
      p7_total0: (p.total[0] * 100).toFixed(1), p7_total1: (p.total[1] * 100).toFixed(1),
      p7_total2: (p.total[2] * 100).toFixed(1), p7_total3: (p.total[3] * 100).toFixed(1),
      p7_first_half: (eng.firstHalfGoal * 100).toFixed(1),
      p9_outcome: `${b.home >= b.draw && b.home >= b.away ? teamA : b.draw >= b.away ? "Draw" : teamB} most likely (${pct(Math.max(b.home, b.draw, b.away), 0)}); most likely score ${top ? top.score : "—"}`,
      p9_xg: `${teamA} ${f2(eng.rawLa)} vs ${teamB} ${f2(eng.rawLb)} (engine λ after shrinkage ${f2(eng.la)} vs ${f2(eng.lb)})`,
      p9_btts: `BTTS ${pct(p.btts, 0)} — ${p.btts >= 0.5 ? "leans yes" : "leans no"}`,
      p9_total: `Over 2.5 ${pct(p.over["2.5"], 0)}, Over 1.5 ${pct(p.over["1.5"], 0)} — ${p.over["2.5"] >= 0.5 ? "leans over 2.5" : "leans under 2.5"}`,
      p9_first_half: `Goal in 1st half ${pct(eng.firstHalfGoal, 0)}`,
    });
    setApplied("Engine results saved into the manual fields below and the Phase 9 verdict table. Edit anything, then press Save Analysis.");
  };
  const sensitivity = eng ? [
    [`λ ${teamA} +0.3`, runEngine(eng.la + 0.3, eng.lb, eng.rho)],
    [`λ ${teamA} −0.3`, runEngine(Math.max(eng.la - 0.3, 0.05), eng.lb, eng.rho)],
    [`λ ${teamB} +0.3`, runEngine(eng.la, eng.lb + 0.3, eng.rho)],
    [`λ ${teamB} −0.3`, runEngine(eng.la, Math.max(eng.lb - 0.3, 0.05), eng.rho)],
  ] as [string, EngineResult][] : [];
  return (
    <div className="mb-5 rounded-2xl border-2 border-[var(--accent)] p-4"
      style={{ background: "color-mix(in srgb, var(--accent) 8%, var(--surface))" }}>
      <h3 className="display flex items-center gap-2 text-base font-black uppercase tracking-wide">
        <Calculator size={18} className="text-[var(--accent)]" /> Prediction Engine
      </h3>
      <p className="t-sm mt-1 text-[var(--muted)]">
        Poisson + Dixon-Coles (low-score correction) + Elo blend + Bayesian shrinkage toward 1.35 goals.
        Estimates, not certainties.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2.5 min-[420px]:grid-cols-3">
        <NumInput label={`Elo — ${teamA}`} value={f.eng_elo_a || ""} placeholder="e.g. 1800" onChange={(v) => setField("eng_elo_a", v)} />
        <NumInput label={`Elo — ${teamB}`} value={f.eng_elo_b || ""} placeholder="e.g. 1720" onChange={(v) => setField("eng_elo_b", v)} />
        <NumInput label="Home advantage (Elo pts)" value={f.eng_home_adv ?? ""} placeholder="60" onChange={(v) => setField("eng_home_adv", v)} />
        <NumInput label="Dixon-Coles rho" value={f.eng_rho ?? ""} placeholder="-0.13" onChange={(v) => setField("eng_rho", v)} />
        <NumInput label={`1H λ — ${teamA} (optional)`} value={f.eng_h1_la || ""} onChange={(v) => setField("eng_h1_la", v)} />
        <NumInput label={`1H λ — ${teamB} (optional)`} value={f.eng_h1_lb || ""} onChange={(v) => setField("eng_h1_lb", v)} />
      </div>
      <label className="mt-3 block">
        <span className="t-sm mb-1.5 block font-extrabold">Bayesian prior / evidence strength</span>
        <select className="field" value={f.eng_evidence || "medium"} onChange={(e) => setField("eng_evidence", e.target.value)}>
          <option value="weak">{EVIDENCE.weak.label} — λ shrunk more, Elo weighted 50%</option>
          <option value="medium">{EVIDENCE.medium.label} — Poisson weighted 70%</option>
          <option value="strong">{EVIDENCE.strong.label} — Poisson weighted 85%</option>
        </select>
      </label>
      {!eng ? (
        <p className="t-sm mt-3 font-bold">Enter Expected Goals λ for both teams below (or send xG from Phase 5) and the engine calculates instantly. Without λ: not enough evidence — nothing invented.</p>
      ) : (
        <div className="mt-4 space-y-4">
          <p className="t-sm font-semibold">
            λ entered {f2(eng.rawLa)} vs {f2(eng.rawLb)} → after Bayesian shrinkage <b>{f2(eng.la)} vs {f2(eng.lb)}</b> · rho {f2(eng.rho)}
          </p>
          <div>
            <h4 className="t-sm font-extrabold">Blended probabilities {eng.elo ? `(Poisson ${pct(eng.poissonWeight, 0)} + Elo ${pct(1 - eng.poissonWeight, 0)})` : "(Poisson only — add Elo ratings to blend)"}</h4>
            <div className="mt-1.5"><HdaBar home={eng.blended.home} draw={eng.blended.draw} away={eng.blended.away} teamA={teamA} teamB={teamB} /></div>
          </div>
          <div className="grid gap-3 min-[420px]:grid-cols-2">
            <div className="rounded-xl bg-[var(--surface)] p-3.5">
              <h4 className="t-sm font-extrabold">Poisson / Dixon-Coles</h4>
              <div className="mt-1.5"><HdaBar home={eng.poisson.home} draw={eng.poisson.draw} away={eng.poisson.away} teamA={teamA} teamB={teamB} /></div>
            </div>
            <div className="rounded-xl bg-[var(--surface)] p-3.5">
              <h4 className="t-sm font-extrabold">Elo</h4>
              {eng.elo ? (
                <>
                  <p className="t-xs mt-1 text-[var(--muted)]">Elo diff (incl. home adv) {eng.elo.diff >= 0 ? "+" : ""}{f2(eng.elo.diff, 0)} · win expectancy {pct(eng.elo.expectancy)}</p>
                  <div className="mt-1.5"><HdaBar home={eng.elo.home} draw={eng.elo.draw} away={eng.elo.away} teamA={teamA} teamB={teamB} /></div>
                </>
              ) : <p className="t-sm mt-1 text-[var(--muted)]">No reliable data — enter both Elo ratings to see Elo-implied probabilities.</p>}
            </div>
          </div>
          <div className="grid gap-2.5 min-[420px]:grid-cols-2">
            <ProbBar label="BTTS — both teams score" p={eng.poisson.btts} strong />
            <ProbBar label="Goal in 1st half" p={eng.firstHalfGoal} strong />
            <ProbBar label={`${teamA} scores`} p={eng.poisson.aScores} />
            <ProbBar label={`${teamB} scores`} p={eng.poisson.bScores} />
            {["0.5", "1.5", "2.5", "3.5"].map((line) => (
              <ProbBar key={line} label={`Over ${line} goals`} p={eng.poisson.over[line]} />
            ))}
          </div>
          <div>
            <h4 className="t-sm font-extrabold">Most likely correct scores (0–6 matrix)</h4>
            <ol className="mt-1.5 grid grid-cols-2 gap-1.5 min-[420px]:grid-cols-4">
              {eng.poisson.scores.slice(0, 8).map((s, i) => (
                <li key={s.score} className={`rounded-lg px-2.5 py-2 text-center ${i === 0 ? "bg-[var(--accent)] font-black text-[var(--accent-text)]" : "bg-[var(--surface)] font-bold"}`}>
                  <span className="t-body block">{s.score}</span>
                  <span className="t-xs block">{pct(s.p)}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="rounded-xl bg-[var(--surface)] p-3.5">
            <h4 className="t-sm font-extrabold">Uncertainty &amp; sensitivity</h4>
            <p className="t-sm mt-1 text-[var(--muted)]">
              These are estimates from your λ inputs, not certainties. If λ is wrong by 0.3 goals, probabilities move like this —
              a wide swing means low confidence is honest.
            </p>
            <ul className="mt-2 space-y-1">
              {sensitivity.map(([label, r]) => (
                <li key={label} className="t-sm flex flex-wrap justify-between gap-x-3">
                  <span className="font-semibold [overflow-wrap:anywhere]">{label}</span>
                  <span className="font-bold">{teamA} {pct(r.home, 0)} · Draw {pct(r.draw, 0)} · {teamB} {pct(r.away, 0)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={runMonteCarlo} className="t-sm inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 font-black">
              <Zap size={16} /> Monte Carlo — simulate 10,000 matches
            </button>
            <button onClick={applyToAnalysis} className="t-sm inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2.5 font-black text-[var(--accent-text)]">
              <Save size={16} /> Save engine results to analysis + Phase 9
            </button>
          </div>
          {mc && (
            <div className="rounded-xl bg-[var(--surface)] p-3.5" role="status">
              <h4 className="t-sm font-extrabold">Monte Carlo (10,000 simulated matches from λ {f2(eng.la)} vs {f2(eng.lb)})</h4>
              <div className="mt-1.5"><HdaBar home={mc.home} draw={mc.draw} away={mc.away} teamA={teamA} teamB={teamB} /></div>
              <p className="t-sm mt-1.5">BTTS {pct(mc.btts)} (Poisson {pct(eng.poisson.btts)}) · Over 2.5 {pct(mc.over25)} (Poisson {pct(eng.poisson.over["2.5"])}) — small differences are simulation noise / Dixon-Coles correction.</p>
            </div>
          )}
          {applied && <p className="t-sm font-bold text-[#2e7d4f]" role="status">{applied}</p>}
        </div>
      )}
    </div>
  );
}

/* Phase 7 — probabilities with live 100% check */
function Phase7({ draft, setField, setFields, teamA, teamB }: {
  draft: Analysis; setField: (k: string, v: string) => void;
  setFields: (p: Record<string, string>) => void; teamA: string; teamB: string;
}) {
  const phase = PHASES[6];
  const byKey = Object.fromEntries(phase.fields.map((f) => [f.key, f]));
  const labelFor = (k: string) =>
    k === "p7_xg_a" ? `Expected goals — ${teamA}` :
    k === "p7_xg_b" ? `Expected goals — ${teamB}` :
    k === "p7_home" ? `P(${teamA} win) %` :
    k === "p7_away" ? `P(${teamB} win) %` :
    k === "p7_a_scores" ? `P(${teamA} scores) %` :
    k === "p7_b_scores" ? `P(${teamB} scores) %` : byKey[k].label;

  const numField = (k: string) => (
    <label className="block">
      <span className="t-sm mb-1.5 block font-bold leading-snug [overflow-wrap:anywhere]">{labelFor(k)}</span>
      <input type="number" inputMode="decimal" min="0" className="field text-center font-extrabold"
        value={draft.fields[k] || ""} placeholder={byKey[k].placeholder}
        onChange={(e) => setField(k, e.target.value)} />
    </label>
  );

  const h = numVal(draft, "p7_home"), d = numVal(draft, "p7_draw"), a = numVal(draft, "p7_away");
  const anyMain = h !== null || d !== null || a !== null;
  const mainTotal = (h ?? 0) + (d ?? 0) + (a ?? 0);
  const mainOk = anyMain && Math.abs(mainTotal - 100) < 0.01;

  const totals = ["p7_total0", "p7_total1", "p7_total2", "p7_total3"].map((k) => numVal(draft, k));
  const anyTotals = totals.some((v) => v !== null);
  const totalsSum = totals.reduce<number>((s, v) => s + (v ?? 0), 0);
  const totalsOk = anyTotals && Math.abs(totalsSum - 100) < 0.01;

  return (
    <div className="space-y-5">
      <EnginePanel draft={draft} setField={setField} setFields={setFields} teamA={teamA} teamB={teamB} />
      <h3 className="display text-base font-black uppercase tracking-wide">λ Inputs &amp; Manual Override</h3>
      <p className="t-sm -mt-3 text-[var(--muted)]">Expected goals below drive the engine. Manual probabilities stay as your override / comparison against outside claims.</p>
      <div className="grid grid-cols-2 gap-3">
        {numField("p7_xg_a")}{numField("p7_xg_b")}
      </div>

      <div>
        <div className="grid grid-cols-3 gap-2">
          {numField("p7_home")}{numField("p7_draw")}{numField("p7_away")}
        </div>
        {anyMain && (
          <>
            <div className="mt-3 flex h-3.5 overflow-hidden rounded-full bg-[var(--surface2)]" aria-hidden>
              <div style={{ width: `${Math.min(h ?? 0, 100)}%` }} className="bg-[var(--accent)] transition-all" />
              <div style={{ width: `${Math.min(d ?? 0, 100)}%` }} className="bg-[var(--muted)] transition-all" />
              <div style={{ width: `${Math.min(a ?? 0, 100)}%` }} className="bg-[var(--text)] opacity-60 transition-all" />
            </div>
            <p className={`t-sm mt-2 flex items-center gap-1.5 font-extrabold ${mainOk ? "text-[var(--accent)]" : "text-[#ff8a7a]"}`}>
              {mainOk ? <Check size={16} /> : <AlertTriangle size={16} />}
              Total: {mainTotal}% {mainOk ? "— adds to 100% ✓" : "— must add to 100%"}
            </p>
          </>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 min-[420px]:grid-cols-3">
        {numField("p7_btts")}{numField("p7_a_scores")}{numField("p7_b_scores")}
        {numField("p7_first_half")}
      </div>

      <div>
        <p className="t-sm font-bold">P(Total goals) — Poisson when we reach that level</p>
        <div className="mt-2 grid grid-cols-4 gap-2">
          {numField("p7_total0")}{numField("p7_total1")}{numField("p7_total2")}{numField("p7_total3")}
        </div>
        {anyTotals && (
          <p className={`t-sm mt-2 flex items-center gap-1.5 font-extrabold ${totalsOk ? "text-[var(--accent)]" : "text-[#ff8a7a]"}`}>
            {totalsOk ? <Check size={16} /> : <AlertTriangle size={16} />}
            Total goals total: {totalsSum}% {totalsOk ? "— adds to 100% ✓" : "— should add to 100%"}
          </p>
        )}
      </div>

      <div>
        <FieldLabel f={byKey.p7_outside_claim} />
        <textarea className="field mt-1.5" rows={3} value={draft.fields.p7_outside_claim || ""}
          placeholder="Their claim vs our estimate — test it (Rule 3)"
          onChange={(e) => setField("p7_outside_claim", e.target.value)} />
      </div>
    </div>
  );
}

/* Phase 9 — verdict inputs + exact table preview */
function Phase9({ draft, setField, teamA, teamB }: {
  draft: Analysis; setField: (k: string, v: string) => void; teamA: string; teamB: string;
}) {
  const phase = PHASES[8];
  const labelFor = (f: FieldDef) =>
    f.key === "p9_verdict_a" ? `One-sentence verdict — ${teamA}` :
    f.key === "p9_verdict_b" ? `One-sentence verdict — ${teamB}` :
    f.key === "p9_xg" ? `Expected goals ${teamA} vs ${teamB}` : f.label;
  return (
    <div>
      <div className="space-y-4">
        {phase.fields.map((f) => (
          <div key={f.key}>
            <span className="t-body block font-bold [overflow-wrap:anywhere]">{labelFor(f)}</span>
            {f.kind === "select" ? (
              <select className="field mt-1.5" value={draft.fields[f.key] || ""} aria-label={f.label}
                onChange={(e) => setField(f.key, e.target.value)}>
                {f.options!.map((o) => <option key={o} value={o}>{o || "Select Low / Medium / High…"}</option>)}
              </select>
            ) : (
              <textarea className="field mt-1.5" rows={2} value={draft.fields[f.key] || ""}
                placeholder="Your conclusion from the evidence…"
                onChange={(e) => setField(f.key, e.target.value)} />
            )}
          </div>
        ))}
      </div>

      <h3 className="display mt-6 flex items-center gap-2 text-base font-black uppercase">
        <Flag size={17} className="text-[var(--accent)]" /> Final Verdict Table
      </h3>
      <div className="mt-2.5 overflow-hidden rounded-2xl border border-[var(--border)]">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="bg-[var(--surface2)]">
              <th className="t-xs w-[42%] px-3.5 py-2.5 font-black uppercase tracking-wider text-[var(--muted)]">Category</th>
              <th className="t-xs px-3.5 py-2.5 font-black uppercase tracking-wider text-[var(--muted)]">Conclusion</th>
            </tr>
          </thead>
          <tbody>
            {phase.fields.map((f, i) => (
              <tr key={f.key} className={i % 2 ? "bg-[var(--surface2)]/50" : ""}>
                <td className="t-sm border-t border-[var(--border)] px-3.5 py-2.5 font-bold align-top [overflow-wrap:anywhere]">{labelFor(f)}</td>
                <td className="t-sm border-t border-[var(--border)] px-3.5 py-2.5 align-top [overflow-wrap:anywhere]">
                  {draft.fields[f.key]?.trim() || <span className="text-[var(--muted)]">—</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="t-sm mt-2.5 text-[var(--muted)]">
        "Too volatile / not enough evidence" is a valid conclusion. (Rule 2)
      </p>
    </div>
  );
}

/* ---------------- Recreated Section screens ---------------- */

function RecreatedHeader({ onBack, backLabel }: { onBack: () => void; backLabel: string }) {
  return (
    <>
      <button onClick={onBack} className="t-sm inline-flex items-center gap-1 font-bold text-[var(--page-muted)]">
        <ArrowLeft size={16} /> {backLabel}
      </button>
      <p className="t-xs mt-3 inline-block rounded-full bg-[var(--accent)] px-3 py-1 font-black uppercase tracking-[.14em] text-[var(--accent-text)]">
        Recreated Section · Auto-fill version
      </p>
    </>
  );
}

function RecreatedHome({ analyses, card, accentBtn, notice, keys, setKeys, keysSaved, onSaveKeys, onNew, onMatches, onFramework, onBack, onOpen }: {
  analyses: Analysis[]; card: string; accentBtn: string; notice: string;
  keys: RecreatedKeys; setKeys: (k: RecreatedKeys) => void; keysSaved: boolean; onSaveKeys: () => void;
  onNew: () => void; onMatches: () => void; onFramework: () => void; onBack: () => void;
  onOpen: (a: Analysis) => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const counts: [string, number][] = [
    ["Recreated analyses", analyses.length],
    ["Today", analyses.filter((a) => a.date === today).length],
    ["Live mode", analyses.filter((a) => a.mode === "Live" && !hasFinalScore(a)).length],
    ["Completed", analyses.filter((a) => hasFinalScore(a) || a.mode === "Post-match").length],
  ];
  return (
    <section className="pt-5">
      <RecreatedHeader onBack={onBack} backLabel="Back to Settings" />
      <h1 className="display mt-2 text-[clamp(1.9rem,8vw,2.6rem)] font-black uppercase leading-none">Recreated Section</h1>
      <p className="t-sm mt-2 text-[var(--page-muted)]">
        The whole app recreated here, connected to football data sources. Search both teams and each
        section auto-fills from real returned data — TheSportsDB first, OpenLigaDB backup for German
        leagues. Separate record: nothing here overwrites your main Matches.
      </p>
      {notice && (
        <p className="t-sm mt-3 flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 font-semibold text-[var(--text)]">
          <Check size={16} className="shrink-0 text-[var(--accent)]" /> {notice}
        </p>
      )}
      <div className="mt-4 grid grid-cols-2 gap-2.5 min-[420px]:grid-cols-4">
        {counts.map(([label, n]) => (
          <button key={label} onClick={onMatches} className={`${card} p-3.5 text-left`}>
            <span className="display block text-3xl font-black leading-none text-[var(--accent)]">{n}</span>
            <span className="t-xs mt-1 block font-black uppercase tracking-wide text-[var(--muted)]">{label}</span>
          </button>
        ))}
      </div>
      <div className="mt-4 grid gap-2.5 min-[420px]:grid-cols-3">
        <button onClick={onNew} className={`${accentBtn} t-body flex items-center justify-center gap-2 px-4 py-3.5`}>
          <Plus size={19} strokeWidth={2.8} /> New Auto Analysis
        </button>
        <button onClick={onMatches} className="t-body flex items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 font-bold text-[var(--text)]">
          <ListChecks size={18} /> Recreated Matches
        </button>
        <button onClick={onFramework} className="t-body flex items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 font-bold text-[var(--text)]">
          <BookOpen size={18} /> Framework
        </button>
      </div>

      <EvidenceChainView analysis={analyses[0] || null} card={card} onOpen={onOpen} />
      <PerformanceTracker analyses={analyses} card={card} />

      <h2 className="display mt-8 text-xl font-black uppercase">Recent Recreated Analyses</h2>
      {analyses.length === 0 ? (
        <p className="t-body mt-3 rounded-2xl border border-dashed border-[var(--border)] px-4 py-5 text-center text-[var(--page-muted)]">
          None yet. Tap New Auto Analysis, search both teams, and auto-fill.
        </p>
      ) : (
        <div className="mt-3 space-y-2.5">
          {analyses.slice(0, 3).map((a) => (
            <button key={a.id} onClick={() => onOpen(a)} className={`${card} block w-full p-4 text-left`}>
              <span className="t-body block font-extrabold [overflow-wrap:anywhere]">{titleOf(a)}</span>
              <span className="t-sm mt-0.5 block text-[var(--muted)]">
                {[a.competition, a.mode, `${startedCount(a)}/10 phases`, a.savedAt ? `Saved ${fmtSaved(a.savedAt)}` : ""].filter(Boolean).join(" · ")}
              </span>
            </button>
          ))}
        </div>
      )}

      <h2 className="t-body mt-8 flex items-center gap-2 font-extrabold uppercase tracking-wide">
        <KeyRound size={18} className="text-[var(--accent)]" /> Recreated Settings — optional API keys
      </h2>
      <div className={`${card} mt-3 p-4`}>
        <p className="t-sm font-semibold">No key needed for TheSportsDB / OpenLigaDB auto-fill.</p>
        <p className="t-sm mt-1.5 text-[var(--muted)]">
          If you add your own keys they are stored only in this browser and tried during search.
          football-data.org often blocks browser calls (CORS) — if that happens the app says so and
          keeps TheSportsDB data; nothing is simulated.
        </p>
        <label className="mt-3 block">
          <span className="t-sm mb-1.5 block font-extrabold">football-data.org token (X-Auth-Token)</span>
          <input type="password" autoComplete="off" className="field" value={keys.footballDataToken}
            placeholder="Paste your own token…"
            onChange={(e) => setKeys({ ...keys, footballDataToken: e.target.value })} />
        </label>
        <label className="mt-3 block">
          <span className="t-sm mb-1.5 block font-extrabold">API-Football key (x-apisports-key)</span>
          <input type="password" autoComplete="off" className="field" value={keys.apiFootballKey}
            placeholder="Paste your own key…"
            onChange={(e) => setKeys({ ...keys, apiFootballKey: e.target.value })} />
        </label>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button onClick={onSaveKeys} className={`${accentBtn} t-sm px-4 py-2`}>Save recreated API keys</button>
          {(keys.footballDataToken || keys.apiFootballKey) && (
            <button onClick={() => setKeys({ footballDataToken: "", apiFootballKey: "" })}
              className="t-sm rounded-full border border-[var(--border)] px-4 py-2 font-bold">Clear keys</button>
          )}
          {keysSaved && <span className="t-sm font-bold text-[#2e7d4f]" role="status">Saved ✓ on this device</span>}
        </div>
      </div>
      <button onClick={onBack} className="t-sm mt-6 inline-flex items-center gap-1.5 font-bold text-[var(--accent)]">
        <ArrowLeft size={16} /> Back to Settings / main app
      </button>
    </section>
  );
}

function RecreatedMatches({ analyses, card, accentBtn, notice, confirmDelete, setConfirmDelete, onBack, onNew, onOpen, onDelete }: {
  analyses: Analysis[]; card: string; accentBtn: string; notice: string;
  confirmDelete: string | null; setConfirmDelete: (id: string | null) => void;
  onBack: () => void; onNew: () => void; onOpen: (a: Analysis) => void; onDelete: (id: string) => void;
}) {
  const [search, setSearch] = useState("");
  const q = search.trim().toLowerCase();
  const filtered = analyses.filter((a) => !q || [a.teamA, a.teamB, a.competition].join(" ").toLowerCase().includes(q));
  return (
    <section className="pt-5">
      <RecreatedHeader onBack={onBack} backLabel="Recreated Section" />
      <h1 className="display mt-2 text-[clamp(1.7rem,7vw,2.3rem)] font-black uppercase leading-none">Recreated Matches</h1>
      <p className="t-sm mt-2 text-[var(--page-muted)]">
        {analyses.length === 0 ? "Nothing saved in the Recreated Section yet." :
          `${analyses.length} saved in the Recreated Section record (separate from main Matches). Tap one to reopen it.`}
      </p>
      {notice && (
        <p className="t-sm mt-3 flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 font-semibold text-[var(--text)]">
          <Check size={16} className="shrink-0 text-[var(--accent)]" /> {notice}
        </p>
      )}
      <label className="mt-4 flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--input)] px-4 py-1 text-[var(--text)]">
        <Search size={17} className="shrink-0 text-[var(--muted)]" />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search recreated analyses…"
          aria-label="Search recreated analyses" className="w-full bg-transparent py-2.5 outline-none placeholder:text-[var(--muted)]" />
        {search && <button onClick={() => setSearch("")} className="t-sm shrink-0 font-bold text-[var(--accent)]">Clear</button>}
      </label>
      <div className="mt-4 space-y-3">
        {filtered.map((a) => (
          <article key={a.id} className={`${card} p-4`}>
            <button onClick={() => onOpen(a)} className="block w-full text-left">
              <span className="t-lg block font-extrabold [overflow-wrap:anywhere]">{titleOf(a)}</span>
              <span className="t-sm mt-1 block text-[var(--muted)] [overflow-wrap:anywhere]">
                {[a.competition, a.date, a.venue].filter(Boolean).join(" · ") || "No competition / date filled yet"}
              </span>
              <span className="mt-3 flex flex-wrap gap-1.5">
                <Chip>{a.mode}</Chip><Chip>{startedCount(a)}/10 phases started</Chip>
                <Chip>{verdictCount(a)}/10 phase verdicts</Chip>
                {a.fields.auto_fetched_at && <Chip>Auto-filled {a.fields.auto_fetched_at}</Chip>}
              </span>
              {a.savedAt && <span className="t-xs mt-2.5 flex items-center gap-1.5 font-semibold text-[var(--muted)]"><Clock size={13} /> Last saved {fmtSaved(a.savedAt)}</span>}
            </button>
            {confirmDelete === a.id ? (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
                <span className="t-sm font-semibold">Delete this recreated analysis?</span>
                <button onClick={() => onDelete(a.id)} className="t-sm rounded-full bg-[#c0392b] px-3.5 py-1.5 font-bold text-white">Yes, delete</button>
                <button onClick={() => setConfirmDelete(null)} className="t-sm rounded-full border border-[var(--border)] px-3.5 py-1.5 font-bold">Keep it</button>
              </div>
            ) : (
              <span className="mt-3 flex flex-wrap gap-4">
                <button onClick={() => downloadFile(`${titleOf(a).replace(/[^\w-]+/g, "-")}-recreated.json`, JSON.stringify(a, null, 2), "application/json")}
                  className="t-sm inline-flex items-center gap-1.5 font-semibold text-[var(--accent)]"><Download size={15} /> Export JSON</button>
                <button onClick={() => setConfirmDelete(a.id)} className="t-sm inline-flex items-center gap-1.5 font-semibold text-[#c0392b]"><Trash2 size={15} /> Delete</button>
              </span>
            )}
          </article>
        ))}
        {analyses.length === 0 && (
          <div className={`${card} px-5 py-10 text-center`}>
            <Globe size={34} className="mx-auto text-[var(--accent)]" />
            <p className="t-body mt-3 font-semibold">No recreated analyses yet.</p>
            <button onClick={onNew} className={`${accentBtn} t-body mt-4 px-5 py-2.5`}>New Auto Analysis</button>
          </div>
        )}
        {analyses.length > 0 && filtered.length === 0 && (
          <p className="t-body py-8 text-center text-[var(--page-muted)]">No recreated analysis matches that search.</p>
        )}
      </div>
    </section>
  );
}

function RecreatedCreate({ card, accentBtn, keys, onBack, onCreate }: {
  card: string; accentBtn: string; keys: RecreatedKeys;
  onBack: () => void; onCreate: (a: Analysis) => void;
}) {
  const [queryA, setQueryA] = useState("");
  const [queryB, setQueryB] = useState("");
  const [mode, setMode] = useState<Mode>("Pre-match");
  const [statusA, setStatusA] = useState("Not searched yet.");
  const [statusB, setStatusB] = useState("Not searched yet.");
  const [candidatesA, setCandidatesA] = useState<SourceTeam[]>([]);
  const [candidatesB, setCandidatesB] = useState<SourceTeam[]>([]);
  const [selectedA, setSelectedA] = useState<SourceTeam | null>(null);
  const [selectedB, setSelectedB] = useState<SourceTeam | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const optionalKeyNote = async (query: string): Promise<string> => {
    const notes: string[] = [];
    if (keys.apiFootballKey.trim()) {
      try {
        const data = await fetchJson(
          `https://v3.football.api-sports.io/teams?search=${encodeURIComponent(query.trim())}`,
          { headers: { "x-apisports-key": keys.apiFootballKey.trim() } });
        const n = Array.isArray(data?.response) ? data.response.length : 0;
        notes.push(n ? `API-Football also returned ${n} team match(es).` : "API-Football returned no team match.");
      } catch { notes.push("API-Football error — check key / internet / CORS. TheSportsDB result kept."); }
    }
    if (keys.footballDataToken.trim()) {
      try {
        await fetchJson("https://api.football-data.org/v4/competitions",
          { headers: { "X-Auth-Token": keys.footballDataToken.trim() } });
        notes.push("football-data.org responded to your token.");
      } catch { notes.push("football-data.org error — this is usually browser CORS blocking; your token may still be valid. TheSportsDB result kept."); }
    }
    return notes.join(" ");
  };
  const searchOne = async (query: string): Promise<{ teams: SourceTeam[]; status: string }> => {
    if (!query.trim()) return { teams: [], status: "Type a team name first." };
    try {
      const teams = await searchSportsDb(query);
      if (teams.length) return { teams, status: "" };
      const backup = await searchOpenLiga(query);
      if (backup.length) return { teams: backup, status: "Not on TheSportsDB — found via OpenLigaDB backup (German leagues, name/league only)." };
      return { teams: [], status: "Not found on TheSportsDB or OpenLigaDB. Check spelling, or create manually below — nothing will be invented." };
    } catch {
      return { teams: [], status: "Source error — check internet / CORS. Manual filling still works below." };
    }
  };
  const applyResult = (side: "a" | "b", teams: SourceTeam[], status: string, extra: string) => {
    const setStatus = side === "a" ? setStatusA : setStatusB;
    const setCandidates = side === "a" ? setCandidatesA : setCandidatesB;
    const setSelected = side === "a" ? setSelectedA : setSelectedB;
    if (teams.length === 1) {
      setSelected(teams[0]); setCandidates([]);
      setStatus(`Found: ${teams[0].strTeam}${teams[0].strLeague ? `, ${teams[0].strLeague}` : ""}${teams[0].strCountry ? `, ${teams[0].strCountry}` : ""} (${teams[0].source}). ${extra}`.trim());
    } else if (teams.length > 1) {
      setSelected(null); setCandidates(teams.slice(0, 8));
      setStatus(`${teams.length} matches returned — tap the correct team below. ${extra}`.trim());
    } else {
      setSelected(null); setCandidates([]);
      setStatus(`${status} ${extra}`.trim());
    }
  };
  const searchBoth = async () => {
    setError(""); setBusy("search");
    setStatusA("Searching…"); setStatusB("Searching…");
    const [ra, rb] = await Promise.all([searchOne(queryA), searchOne(queryB)]);
    const [extraA, extraB] = await Promise.all([
      queryA.trim() ? optionalKeyNote(queryA) : Promise.resolve(""),
      queryB.trim() ? optionalKeyNote(queryB) : Promise.resolve(""),
    ]);
    applyResult("a", ra.teams, ra.status, extraA);
    applyResult("b", rb.teams, rb.status, extraB);
    setBusy("");
  };
  const pick = (side: "a" | "b", team: SourceTeam) => {
    if (side === "a") { setSelectedA(team); setCandidatesA([]); setQueryA(team.strTeam);
      setStatusA(`Found: ${team.strTeam}${team.strLeague ? `, ${team.strLeague}` : ""}${team.strCountry ? `, ${team.strCountry}` : ""} (${team.source}).`); }
    else { setSelectedB(team); setCandidatesB([]); setQueryB(team.strTeam);
      setStatusB(`Found: ${team.strTeam}${team.strLeague ? `, ${team.strLeague}` : ""}${team.strCountry ? `, ${team.strCountry}` : ""} (${team.source}).`); }
  };
  const autoFillAndCreate = async () => {
    if (!selectedA || !selectedB) {
      setError("Search first and pick both teams from the source results — or use Create manually below.");
      return;
    }
    setError(""); setBusy("fill");
    try {
      const [bundleA, bundleB] = await Promise.all([fetchTeamBundle(selectedA), fetchTeamBundle(selectedB)]);
      const fields = buildAutoFields(bundleA, bundleB);
      onCreate({
        ...blank(), mode,
        teamA: selectedA.strTeam, teamB: selectedB.strTeam,
        competition: selectedA.strLeague || selectedB.strLeague || "",
        date: bundleA.next[0]?.dateEvent || "",
        venue: bundleA.next[0]?.strVenue || selectedA.strStadium || "",
        fields,
      });
    } catch {
      setError("Source error while fetching fixtures/results — check internet / CORS. Manual filling still works below.");
    }
    setBusy("");
  };
  const createManually = () => {
    if (!queryA.trim() || !queryB.trim()) { setError("Add both team names first — e.g. Real Madrid and Barcelona."); return; }
    setError("");
    onCreate({ ...blank(), mode, teamA: queryA.trim(), teamB: queryB.trim(), fields: {} });
  };
  const teamBox = (side: "a" | "b", label: string, query: string, setQuery: (v: string) => void,
    status: string, candidates: SourceTeam[], selected: SourceTeam | null) => (
    <div>
      <Labeled label={label}>
        <input className="field t-lg font-extrabold" value={query}
          placeholder={side === "a" ? "e.g. Real Madrid" : "e.g. Barcelona"}
          onChange={(e) => { setQuery(e.target.value); if (side === "a") setSelectedA(null); else setSelectedB(null); }} />
      </Labeled>
      <p className={`t-sm mt-2 font-semibold ${selected ? "text-[#2e7d4f]" : "text-[var(--muted)]"}`} role="status">{status}</p>
      {candidates.length > 0 && (
        <div className="mt-2 space-y-1.5">
          {candidates.map((t, i) => (
            <button key={`${t.idTeam || t.strTeam}-${i}`} onClick={() => pick(side, t)}
              className="t-sm block w-full rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3.5 py-2.5 text-left font-bold [overflow-wrap:anywhere]">
              {t.strTeam}{t.strLeague ? ` — ${t.strLeague}` : ""}{t.strCountry ? `, ${t.strCountry}` : ""} <span className="text-[var(--muted)]">({t.source})</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
  return (
    <section className="pt-5">
      <RecreatedHeader onBack={onBack} backLabel="Recreated Section" />
      <h1 className="display mt-2 text-[clamp(1.8rem,7.5vw,2.5rem)] font-black uppercase leading-none">New Auto Analysis</h1>
      <p className="t-sm mt-2 text-[var(--page-muted)]">
        Search both teams on TheSportsDB (free public source, OpenLigaDB backup for German leagues).
        Auto-fill uses only what the source returns — xG, injuries, lineups, referee and weather are
        not returned, so they stay "No reliable data" for you to fill manually.
      </p>
      <div className={`${card} mt-4 p-5`}>
        {teamBox("a", "Team A — home team search", queryA, setQueryA, statusA, candidatesA, selectedA)}
        <div className="my-4 flex items-center gap-3" aria-hidden>
          <span className="h-px flex-1 bg-[var(--border)]" />
          <span className="display flex h-10 w-10 items-center justify-center rounded-full bg-[var(--accent)] font-black text-[var(--accent-text)]">VS</span>
          <span className="h-px flex-1 bg-[var(--border)]" />
        </div>
        {teamBox("b", "Team B — away team search", queryB, setQueryB, statusB, candidatesB, selectedB)}

        <p className="t-sm mt-4 font-extrabold uppercase tracking-wide text-[var(--muted)]">Mode</p>
        <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-full border border-[var(--border)] bg-[var(--surface2)] p-1">
          {MODES.map((m) => (
            <button key={m.name} onClick={() => setMode(m.name)} aria-pressed={mode === m.name}
              className={`t-sm rounded-full px-1 py-2.5 font-bold ${mode === m.name ? "bg-[var(--accent)] text-[var(--accent-text)]" : "text-[var(--muted)]"}`}>
              {m.name}
            </button>
          ))}
        </div>
        {error && (
          <p className="t-sm mt-3 flex items-center gap-2 rounded-xl border border-[#c0392b] px-3 py-2.5 font-bold text-[#c0392b]">
            <AlertTriangle size={16} className="shrink-0" /> {error}
          </p>
        )}
        <button onClick={searchBoth} disabled={busy !== ""}
          className="t-body mt-5 flex w-full items-center justify-center gap-2 rounded-full border-2 border-[var(--accent)] py-3.5 font-black disabled:opacity-50">
          <Search size={19} /> {busy === "search" ? "Searching sources…" : "Search & Auto-Fill"}
        </button>
        <button onClick={autoFillAndCreate} disabled={busy !== "" || !selectedA || !selectedB}
          className={`${accentBtn} t-lg mt-2.5 flex w-full items-center justify-center gap-2 py-4 disabled:opacity-40`}>
          <Globe size={20} /> {busy === "fill" ? "Fetching & auto-filling…" : "Auto-Fill Phases 1–10 & Open"}
        </button>
        <p className="t-sm mt-2.5 text-center text-[var(--muted)]">
          {selectedA && selectedB
            ? `Ready: ${selectedA.strTeam} vs ${selectedB.strTeam} — fixtures, last results, table, squad and λ suggestion will fill in.`
            : "The auto-fill button unlocks once both teams are found/picked above."}
        </p>
        <button onClick={createManually} className="t-sm mx-auto mt-3 block font-bold text-[var(--accent)]">
          Source failed / team not found? Create manually with these names →
        </button>
      </div>
    </section>
  );
}

/* ---------------- Framework page ---------------- */

function FrameworkView({ card, open, setOpen, onNew, accentBtn }: {
  card: string; open: Record<string, boolean>; setOpen: (v: Record<string, boolean>) => void;
  onNew: () => void; accentBtn: string;
}) {
  const Section = ({ id, title, sub, children }: {
    id: string; title: string; sub?: string; children: React.ReactNode;
  }) => (
    <article className={`${card} overflow-hidden`}>
      <button onClick={() => setOpen({ ...open, [id]: !open[id] })} aria-expanded={!!open[id]}
        className="flex w-full items-center gap-3 p-4 text-left">
        <span className="min-w-0 flex-1">
          {sub && <span className="t-xs block font-black uppercase tracking-[.14em] text-[var(--accent)]">{sub}</span>}
          <span className="t-body block font-extrabold leading-snug">{title}</span>
        </span>
        <ChevronDown size={20} className={`shrink-0 text-[var(--muted)] transition-transform ${open[id] ? "rotate-180" : ""}`} />
      </button>
      {open[id] && <div className="border-t border-[var(--border)] px-4 pb-5 pt-4">{children}</div>}
    </article>
  );

  return (
    <section className="pt-5">
      <p className="t-xs font-black uppercase tracking-[.18em] text-[var(--accent)]">Read it anytime</p>
      <h1 className="display mt-1.5 text-[clamp(1.6rem,7.5vw,2.3rem)] font-black uppercase leading-tight">
        Our Official Football Match Analysis Framework v1.0
      </h1>
      <div className="mt-4 flex flex-wrap gap-2">
        <button onClick={() => setOpen(Object.fromEntries(
          ["rules", "modes", ...PHASES.map((p) => `p${p.n}`), "engine", "betting", "chain"].map((k) => [k, true])))}
          className="t-sm rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 font-bold text-[var(--text)]">Expand all</button>
        <button onClick={() => setOpen({})}
          className="t-sm rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 font-bold text-[var(--text)]">Collapse all</button>
      </div>

      <div className="mt-4 space-y-3">
        <Section id="rules" sub="Start here" title="The 5 Rules">
          <ol className="space-y-3">
            {RULES.map((r, i) => (
              <li key={i} className="flex gap-3">
                <span className="display flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] font-black text-[var(--accent-text)]">{i + 1}</span>
                <p className="t-body font-semibold">{r}</p>
              </li>
            ))}
          </ol>
        </Section>

        <Section id="modes" sub="How we work" title="Three Modes">
          <ul className="space-y-3">
            {MODES.map((m) => (
              <li key={m.name} className="flex gap-3">
                <m.icon size={20} className="mt-0.5 shrink-0 text-[var(--accent)]" />
                <p className="t-body"><b>{m.name}:</b> <span className="text-[var(--muted)]">{m.detail}</span></p>
              </li>
            ))}
          </ul>
        </Section>

        {PHASES.map((p) => (
          <Section key={p.n} id={`p${p.n}`} sub={`Phase ${p.n}`} title={p.title}>
            <p className="t-sm mb-3 font-bold text-[var(--accent)]">
              Filled in for each team{p.n === 5 ? ", per match" : ""} — with a verdict for each team at the end of the phase.
            </p>
            {p.note && <p className="t-sm mb-3 rounded-xl bg-[var(--surface2)] px-3 py-2.5 font-semibold">{p.note}</p>}
            <ul className="space-y-2.5">
              {p.fields.map((f) => (
                <li key={f.key} className="t-body flex gap-2.5">
                  <span className="mt-[.55em] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" />
                  <span><b className="font-semibold">{f.label}</b>
                    {f.shared && <span className="text-[var(--muted)]"> (both teams / match)</span>}
                    {f.hint && <span className="text-[var(--muted)]"> — {f.hint}</span>}
                  </span>
                </li>
              ))}
              {p.n === 8 && (
                <li className="t-body flex gap-2.5">
                  <span className="mt-[.55em] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" />
                  <span className="font-semibold">Never 100% safe</span>
                </li>
              )}
            </ul>
          </Section>
        ))}

        <Section id="engine" sub="New intelligence" title="Prediction Engine">
          <div className="t-body space-y-2.5">
            <p><b>Poisson:</b> P(k goals) = e<sup>−λ</sup> λ<sup>k</sup> / k! — λ is expected goals. The score matrix combines both teams' λ values.</p>
            <p><b>Dixon-Coles:</b> adjusts 0-0, 1-0, 0-1 and 1-1 probabilities with rho (default −0.13), because low scores don't behave independently.</p>
            <p><b>Elo:</b> expectancy = 1 / (1 + 10<sup>−diff/400</sup>), with home advantage added to the home rating. Blended with Poisson by evidence strength.</p>
            <p><b>Bayesian updating:</b> weak evidence shrinks λ toward a 1.35-goal prior; strong evidence trusts your λ more.</p>
            <p><b>Monte Carlo:</b> simulates 10,000 matches from λ to cross-check the Poisson numbers.</p>
            <p className="font-semibold">Outputs are estimates with uncertainty — check the sensitivity table before trusting them.</p>
          </div>
        </Section>

        <Section id="betting" sub="New intelligence" title="Betting Intelligence">
          <div className="t-body space-y-2.5">
            <p><b>Implied probability</b> = 100 ÷ odds. Odds 2.00 → 50%.</p>
            <p><b>Fair odds</b> = 100 ÷ model %. Model 60% → fair odds 1.67.</p>
            <p><b>Edge</b> = model % − implied %.</p>
            <p><b>Expected value</b> per unit = model × (odds − 1) − (1 − model).</p>
            <p><b>Kelly stake</b> = EV ÷ (odds − 1), capped — quarter-Kelly is shown because full Kelly is very aggressive.</p>
            <p className="font-semibold">Edge under 3% or Low confidence → NO BET. Predicting an outcome and finding value are different jobs. Never 100% safe; not financial advice.</p>
          </div>
        </Section>

        <Section id="chain" sub="New intelligence" title="Evidence Chain">
          <div className="t-body space-y-2.5">
            <p>Fundamental situation → Team motivation → Tactical setup → Statistical performance → Matchup analysis → Probability estimation → Betting value → Final verdict.</p>
            <p>Each stage should contribute evidence to the next. The dashboard and analysis page show which stages have evidence and which are missing.</p>
            <p className="font-semibold">When evidence is insufficient, the app says "Not enough evidence" instead of inventing an answer. (Rules 1 &amp; 2)</p>
          </div>
        </Section>
      </div>

      <button onClick={onNew} className={`${accentBtn} t-body mt-6 flex w-full items-center justify-center gap-2 py-3.5`}>
        <Plus size={19} strokeWidth={2.8} /> Start New Analysis
      </button>
    </section>
  );
}

/* ================= WARLORD AI =================
   Free Mode: TheSportsDB/OpenLigaDB source data + the app's own engine +
   built-in framework knowledge. Gemini Mode: the user's own Google Gemini
   key (kept in memory for this session, sent only to Google on send).
   Neither mode invents current scores, injuries, lineups or standings. */

type WarlordMessage = {
  id: string; role: "user" | "warlord"; text: string;
  filled?: boolean;
  sources?: { title: string; url: string }[];
  searches?: string[];
  errorDetail?: string;
  connectSettings?: boolean;
};
const warlordMsg = (role: WarlordMessage["role"], text: string, extra?: Partial<WarlordMessage>): WarlordMessage =>
  ({ id: Math.random().toString(36).slice(2, 10), role, text, ...extra });

function cleanTeamName(raw: string): string {
  let s = raw.trim();
  if (s.includes(":")) s = s.split(":").pop()!.trim();
  s = s.replace(/^(please\s+)?(fill( all)?( the)? phases( for)?|create( an?)? analysis( for)?|build( an?)? analysis( for)?|analyse|analyze|analysis( for)?|give me( an?)?|who is in better form|better form|compare|prediction for|preview|injuries search for|search injuries for)\s+/i, "");
  s = s.replace(/\s+\b(analysis|prediction|preview|match|game|please|form)\b[?.!]*$/i, "");
  return s.replace(/[?.!,]+$/, "").trim();
}
function parseVs(text: string): { a: string; b: string } | null {
  const m = text.match(/(.+?)\s+(?:vs\.?|versus|v)\s+(.+)/i);
  if (m) {
    const a = cleanTeamName(m[1]), b = cleanTeamName(m[2]);
    if (a && b && a.length < 60 && b.length < 60) return { a, b };
  }
  const or = text.match(/(?:form|better|compare)[^:]*:?\s*(.+?)\s+or\s+(.+)/i);
  if (or) {
    const a = cleanTeamName(or[1]), b = cleanTeamName(or[2]);
    if (a && b) return { a, b };
  }
  return null;
}

const WARLORD_KNOWLEDGE: [RegExp, string][] = [
  [/\bxg\b|expected goals/i, "xG (expected goals): every shot gets a probability of becoming a goal based on location/type, and they add up. 1.80 xG means chances worth about 1.8 goals. Compare xG vs actual goals: scoring far above xG usually regresses; far below often improves. xGA is the same for chances conceded."],
  [/btts|both teams to score/i, "BTTS (both teams to score): probability both teams score at least once. In the engine: P(A scores) × P(B scores) adjusted by Dixon-Coles. High λ for both teams pushes BTTS up; one weak attack kills it even in a high-total game."],
  [/poisson/i, "Poisson model: with λ = expected goals, P(k goals) = e^-λ · λ^k / k!. Build a score matrix for both teams and add up cells for Home/Draw/Away, BTTS and Over/Under. Garbage λ in, garbage probabilities out — λ quality is everything."],
  [/dixon/i, "Dixon-Coles: plain Poisson treats the teams as independent, which misprices low scores. The rho correction (default −0.13 here) adjusts 0-0, 1-0, 0-1 and 1-1, usually lifting draws slightly."],
  [/\belo\b/i, "Elo: a strength rating. Win expectancy = 1 / (1 + 10^(−diff/400)), diff including home advantage (~+60 pts here). A 100-point gap ≈ 64% expectancy before splitting out the draw. Elo knows strength, not goals — that's why we blend it with Poisson."],
  [/\bev\b|expected value|fair odds|value bet/i, "Value: implied probability = 100 ÷ odds. Fair odds = 100 ÷ your model %. Edge = model % − implied %. EV per unit = model × (odds − 1) − (1 − model). A likely winner at short odds can still be a bad bet; edge under 3% or Low confidence = NO BET in this framework. Not financial advice, never guaranteed."],
  [/kelly/i, "Kelly stake = EV ÷ (odds − 1) as a fraction of bankroll. Full Kelly is very aggressive and punishes model error, so the app also shows quarter-Kelly, capped. Many analysts stake far less — or nothing."],
  [/ppda|pressing intensity/i, "PPDA = opponent passes allowed per defensive action. Lower = more intense pressing (under ~9 is intense, over ~14 is passive). Read it with the defensive line: high press + high line is brave; high press with a slow back line is a risk."],
  [/lambda|λ/i, "λ (lambda) is expected goals for one team in this match — the engine's key input. Estimate it from xG for/against, goals data, home/away splits and opponent strength, then shrink it toward ~1.35 when evidence is weak."],
  [/over (0\.5|1\.5|2\.5|3\.5)|under (0\.5|1\.5|2\.5|3\.5)|total goals (line|market)/i, "Over/Under: total-goals lines (0.5, 1.5, 2.5, 3.5). The engine sums every score-matrix cell above the line. λA + λB drives it: a combined λ near 2.7 is roughly a coin-flip for Over 2.5."],
  [/clean sheet/i, "Clean sheet probability for Team A ≈ P(Team B scores 0) = e^−λB (Dixon-Coles adjusted). λB of 0.8 → about 45% clean sheet; λB of 1.5 → about 22%."],
  [/5 rules|five rules|the rules/i, `The 5 Rules:\n${RULES.map((r, i) => `${i + 1}. ${r}`).join("\n")}`],
  [/10 phases|ten phases|framework v|how does (the )?(framework|app) work/i, `Framework v1.0 phases:\n${PHASES.map((p) => `Phase ${p.n}: ${p.title}`).join("\n")}\nEvery phase is filled for both teams and ends with a Verdict for Team A and Team B. Ask me to "Fill all phases for X vs Y" and I'll build it from source data + the engine.`],
  [/confidence/i, "Confidence is about evidence quality, not how much you like a team: sample size, SD/volatility, missing xG/injuries/lineups, and how much λ moves the probabilities (sensitivity). Lots of No reliable data = Low confidence, honestly."],
  [/h2h|head.to.head/i, "Head-to-head is context only (Phase 3 rule): old squads and managers don't determine today. Recent meetings can hint at matchup styles, but current form, tactics and λ carry far more weight."],
];
function knowledgeAnswer(text: string): string | null {
  const hits = WARLORD_KNOWLEDGE.filter(([re]) => re.test(text)).slice(0, 3).map(([, t]) => t);
  return hits.length ? hits.join("\n\n") : null;
}

/* Natural small talk + built-in maths (safe parser, no eval) */
function greetingAnswer(text: string): string | null {
  const t = text.trim().toLowerCase().replace(/[’‘]/g, "'").replace(/[!.,\s]+$/, "");
  const words = t.split(/\s+/).filter(Boolean).length;
  // How-are-you first, so "hi, how are you?" gets the warm answer.
  if (/\bhow (are|r) (you|u)\b|how'?s it going|how do you feel|how are things|how'?s your day|how is your day|you (ok|okay|alright|good)\b/.test(t))
    return "I'm doing great! Thanks for asking 😊 How are you doing today?";
  if (/^(i'?m|i am|am) (fine|good|great|ok|okay|alright|well|doing well|doing good|doing great)\b/.test(t) ||
      /^(fine|good|great|ok|okay|alright|not bad)[, ]*(thanks|thank you)?$/.test(t))
    return "Glad to hear it! 😊 What would you like to do — chat, learn something, some maths, or football?";
  if (/^(good )?(morning|afternoon|evening)\b/.test(t) && words <= 5) {
    const part = t.includes("morning") ? "morning" : t.includes("afternoon") ? "afternoon" : "evening";
    return `Good ${part}! ☀️ How are you doing today?`;
  }
  if (/^(hi|hello|hey|hiya|yo|sup|hola|salut|bonjour)\b/.test(t) && words <= 4 && !/\?/.test(t))
    return "Hi there! 👋 How can I help you today?";
  if (/^(thanks|thank you|thx|cheers|thank u)\b/.test(t) && words <= 6)
    return "You're very welcome! 😊 Anything else I can help with?";
  if (/^(bye|goodbye|see you|see ya|good night|gtg)\b/.test(t) && words <= 6)
    return "Bye for now! 👋 Come back anytime.";
  if (/who are you|what'?s your name|your name|what are you|are you (an? )?(ai|robot|chatgpt|gemini|human|real)\b/.test(t))
    return "I'm Warlord AI 😊 — your assistant inside this app. I can chat, help with maths, learning, writing and coding, and analyse football matches with your framework. What shall we do?";
  if (/what can you do|what do you do|help me$|^help$|your (abilities|features)/.test(t))
    return "Quite a lot! 😊 I can chat, do maths step by step, explain school topics, help with writing and coding, answer general questions — and for football, try \"Arsenal vs Chelsea analysis\" or \"Fill all phases for Arsenal vs Chelsea\". What would you like?";
  if (/\bi (love|like|enjoy) football\b|football is (great|the best|amazing)/.test(t))
    return "Me too! ⚽ There's nothing like a good match. Do you have a favourite team, or shall we analyse a game together?";
  if (/^(ok|okay|alright|sure|yes|yeah|yep|cool|nice|great|wow|lol|haha+)$/.test(t))
    return "😊 What next?";
  if (/^(no|nope|nah)$/.test(t)) return "No problem at all. What would you rather do?";
  return null;
}
const fmtNum = (n: number) => {
  if (!Number.isFinite(n)) return String(n);
  const r = Math.round(n * 1e10) / 1e10;
  return Number.isInteger(r) ? r.toLocaleString("en-US") : String(r);
};
/** Recursive-descent arithmetic parser: + - * / ^ % ( ) sqrt() pi, variable x. */
function evalMath(expr: string, xVal = 0): number | null {
  const s = expr.replace(/\s+/g, "").toLowerCase();
  let i = 0;
  const peek = () => s[i];
  function parseExpr(): number {
    let v = parseTerm();
    while (peek() === "+" || peek() === "-") { const op = s[i++]; const r = parseTerm(); v = op === "+" ? v + r : v - r; }
    return v;
  }
  function parseTerm(): number {
    let v = parseFactor();
    for (;;) {
      if (peek() === "*" || peek() === "/") { const op = s[i++]; const r = parseFactor(); v = op === "*" ? v * r : v / r; }
      else if (peek() === "(" || peek() === "x" || s.startsWith("sqrt", i)) v = v * parseFactor(); // implicit multiplication, e.g. 2x, 3(4+1)
      else break;
    }
    return v;
  }
  function parseFactor(): number {
    let v = parseAtom();
    if (peek() === "^") { i++; v = Math.pow(v, parseFactor()); }
    if (peek() === "%") { i++; v = v / 100; }
    if (peek() === "!") { i++; let f = 1; for (let k = 2; k <= v; k++) f *= k; v = f; }
    return v;
  }
  function parseAtom(): number {
    if (peek() === "-") { i++; return -parseAtom(); }
    if (peek() === "+") { i++; return parseAtom(); }
    if (s.startsWith("sqrt(", i)) { i += 5; const v = parseExpr(); if (peek() === ")") i++; return Math.sqrt(v); }
    if (s.startsWith("pi", i)) { i += 2; return Math.PI; }
    if (peek() === "x") { i++; return xVal; }
    if (peek() === "(") { i++; const v = parseExpr(); if (peek() === ")") i++; return v; }
    const m = s.slice(i).match(/^\d*\.?\d+/);
    if (!m) throw new Error("bad token");
    i += m[0].length;
    return parseFloat(m[0]);
  }
  try {
    const v = parseExpr();
    return i === s.length && Number.isFinite(v) ? v : null;
  } catch { return null; }
}
function mathsAnswer(raw: string): string | null {
  let t = raw.trim().toLowerCase()
    .replace(/[×x](?=\s*\d)/g, (m, off, str) => (/\d\s*$/.test(str.slice(0, off)) ? "*" : m))
    .replace(/÷/g, "/").replace(/,/g, "")
    .replace(/^(please\s+)?(what is|what's|calculate|compute|work out|solve|find)\s+/i, "")
    .replace(/\?+$/, "").trim();
  t = t.replace(/square root of\s*\(?([\d.]+)\)?/g, "sqrt($1)")
       .replace(/([\d.]+)\s*squared/g, "$1^2")
       .replace(/([\d.]+)\s*cubed/g, "$1^3");
  // Percentage: "15% of 200"
  const pctOf = t.match(/^([\d.]+)\s*%\s*of\s*([\d.]+)$/);
  if (pctOf) {
    const p = parseFloat(pctOf[1]), of = parseFloat(pctOf[2]);
    return `${fmtNum(p)}% of ${fmtNum(of)}\n= ${fmtNum(p)} ÷ 100 × ${fmtNum(of)}\n= ${fmtNum(p / 100)} × ${fmtNum(of)}\n= ${fmtNum((p / 100) * of)}`;
  }
  // Linear equation in x: "2x+6=14"
  if (t.includes("=") && t.includes("x")) {
    const [lhs, rhs] = t.split("=").map((p) => p.trim());
    const l0 = evalMath(lhs, 0), l1 = evalMath(lhs, 1), r0 = evalMath(rhs, 0), r1 = evalMath(rhs, 1);
    if (l0 !== null && l1 !== null && r0 !== null && r1 !== null) {
      const a = (l1 - l0) - (r1 - r0), b = r0 - l0;
      if (Math.abs(a) < 1e-12) return Math.abs(b) < 1e-12 ? "Every value of x works — both sides are equal." : "No solution — the two sides can never be equal.";
      const x = b / a;
      return `${lhs} = ${rhs}\nCollect the x terms: ${fmtNum(a)}x = ${fmtNum(b)}\nDivide both sides by ${fmtNum(a)}: x = ${fmtNum(b)} ÷ ${fmtNum(a)}\nx = ${fmtNum(x)}`;
    }
    return null;
  }
  // Plain arithmetic expression
  if (/^[\d\s.+\-*/^%()!]+$/.test(t) || /^sqrt\(/.test(t)) {
    if (!/\d/.test(t) || !/[+\-*/^%!]|sqrt/.test(t)) return null;
    const v = evalMath(t);
    if (v === null) return null;
    const pretty = t.replace(/\*/g, " × ").replace(/\//g, " ÷ ").replace(/-/g, " − ").replace(/\+/g, " + ");
    return `${pretty} = ${fmtNum(v)}`;
  }
  return null;
}

function formStats(bundle: TeamBundle) {
  const rows = resultLines(bundle);
  const gf = rows.map((r) => r.gf), ga = rows.map((r) => r.ga);
  return {
    rows, form: rows.slice(0, 5).map((r) => r.outcome).join("") || "—",
    points: rows.slice(0, 5).reduce((s, r) => s + (r.outcome === "W" ? 3 : r.outcome === "D" ? 1 : 0), 0),
    gfMean: mean(gf), gaMean: mean(ga),
    clean: rows.filter((r) => r.ga === 0).length,
    failed: rows.filter((r) => r.gf === 0).length,
  };
}
function bundleLines(bundle: TeamBundle): string {
  const s = formStats(bundle);
  const next = bundle.next[0];
  const lines = [
    `${bundle.team.strTeam}${bundle.team.strLeague ? ` (${bundle.team.strLeague}${bundle.team.strCountry ? `, ${bundle.team.strCountry}` : ""})` : ""}`,
    s.rows.length
      ? `Form (last ${Math.min(5, s.rows.length)} returned): ${s.form} · ${s.points} pts · goals ${f2(s.gfMean)}/match for, ${f2(s.gaMean)}/match against · clean sheets ${s.clean}/${s.rows.length} · failed to score ${s.failed}/${s.rows.length}`
      : "No recent results returned by the source.",
    bundle.tableRow
      ? `League table from source: position ${bundle.tableRow.intRank || "?"}, ${bundle.tableRow.intPoints || "?"} pts, GD ${bundle.tableRow.intGoalDifference || "?"}.`
      : "League position: No reliable data from connected source.",
    next ? `Next fixture from source: ${next.dateEvent || "?"} ${next.strEvent || ""}${next.strVenue ? ` at ${next.strVenue}` : ""}.` : "Next fixture: No reliable data from connected source.",
  ];
  return lines.join("\n");
}

type PickRequest = { side: "a" | "b"; candidates: SourceTeam[]; query: string };
async function resolveWarlordTeam(query: string, override?: SourceTeam): Promise<{ team?: SourceTeam; pick?: Omit<PickRequest, "side"> }> {
  if (override) return { team: override };
  const { teams, status } = await searchTeamSource(query);
  if (!teams.length) throw new Error(`"${query}": ${status}`);
  const exact = teams.find((t) => t.strTeam.toLowerCase() === query.trim().toLowerCase());
  if (exact || teams.length === 1) return { team: exact || teams[0] };
  return { pick: { candidates: teams.slice(0, 8), query } };
}
type MatchData = {
  bundleA: TeamBundle; bundleB: TeamBundle;
  fields: Record<string, string>; eng: EngineBundle | null; text: string;
};
async function fetchMatchData(aName: string, bName: string, overrides: { a?: SourceTeam; b?: SourceTeam } = {}):
  Promise<{ data?: MatchData; pick?: PickRequest }> {
  const ra = await resolveWarlordTeam(aName, overrides.a);
  if (ra.pick) return { pick: { side: "a", ...ra.pick } };
  const rb = await resolveWarlordTeam(bName, overrides.b);
  if (rb.pick) return { pick: { side: "b", ...rb.pick } };
  const [bundleA, bundleB] = await Promise.all([fetchTeamBundle(ra.team!), fetchTeamBundle(rb.team!)]);
  const fields = buildAutoFields(bundleA, bundleB);
  const eng = engineFromFields(fields);
  const nameA = bundleA.team.strTeam, nameB = bundleB.team.strTeam;
  const text = [
    `⚔️ ${nameA} vs ${nameB} — from connected sources`,
    "", bundleLines(bundleA), "", bundleLines(bundleB), "",
    fields.p3_meetings && !/no reliable data/i.test(fields.p3_meetings)
      ? `Head-to-head in returned results:\n${fields.p3_meetings}` : "Head-to-head: No reliable data — no meeting in the returned recent results.",
    "",
    eng
      ? [
          `Engine (Poisson + Dixon-Coles, λ from goals in returned results — NOT xG): λ ${nameA} ${f2(eng.rawLa)}, λ ${nameB} ${f2(eng.rawLb)}`,
          `${nameA} win ${pct(eng.blended.home)} · Draw ${pct(eng.blended.draw)} · ${nameB} win ${pct(eng.blended.away)}`,
          `BTTS ${pct(eng.poisson.btts)} · Over 2.5 ${pct(eng.poisson.over["2.5"])} · Over 1.5 ${pct(eng.poisson.over["1.5"])}`,
          `Most likely scores: ${eng.poisson.scores.slice(0, 4).map((s) => `${s.score} (${pct(s.p)})`).join(", ")}`,
        ].join("\n")
      : "Engine: not enough scored/conceded results returned to suggest λ — no probabilities invented.",
    "",
    "No reliable data from connected source: xG/xGA, PPDA, injuries, suspensions, lineups, referee, weather. Verify those before trusting any verdict (Chrome search buttons are in each phase).",
    `Source: ${fields.auto_source_info || "TheSportsDB"}`,
    "Probabilities are estimates from small samples — not a guarantee, and not betting advice.",
  ].join("\n");
  return { data: { bundleA, bundleB, fields, eng, text } };
}

/* ---- Gemini (user's own key) ---- */
function warlordSystem(): string {
  const now = new Date();
  const today = now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return `You are Warlord AI, a helpful general AI assistant like ChatGPT, inside the user's app.
Today's date is ${today} (${now.toISOString().slice(0, 10)}). When the user says "today", "tonight" or "this weekend", use this date.
Answer ANY topic naturally: greetings, conversation, mathematics including advanced maths step-by-step, science, learning and homework, writing, coding, general knowledge, and football.
Be natural and human: concise and casual when the user is casual (a "hi" gets a friendly short reply), detailed with clear steps when they ask to learn or solve something. Use the conversation history for context. Never mention API keys, settings, modes or your own setup unless the user asks about them.
For anything current (today's matches, fixtures, scores, news, prices, weather, injuries, lineups), search world sources yourself with the search tool and answer directly with the information — NEVER tell the user to go and search Google/Chrome or another site themselves. If sources return nothing for today, say that clearly and give the next relevant information the sources did return. Never invent fixtures, scores or statistics.
For football/match topics, use the user's Football Analysis Framework v1.0 and its 5 Rules: ${RULES.join(" ")}
For current football data (scores, injuries, lineups, standings, statistics), use source data or search grounding provided in the prompt; do not invent current stats — say "No reliable data" for those instead. For general knowledge and maths, answer directly and confidently.
Never guarantee betting outcomes; a likely outcome is not the same as a valuable bet.`;
}
type WarlordSource = { title: string; url: string };
function googleErrorDetail(status: number, body: string): string {
  try {
    const parsed = JSON.parse(body);
    const msg = parsed?.error?.message || parsed?.error?.status || "";
    if (msg) return `HTTP ${status} — ${String(msg).slice(0, 300)}`;
  } catch { /* not JSON */ }
  return `HTTP ${status}${body ? ` — ${body.replace(/\s+/g, " ").slice(0, 300)}` : ""}`;
}
async function callGemini(key: string, model: string, prompt: string, history: WarlordMessage[] = [], opts?: { search?: boolean }):
  Promise<{ text: string; sources: WarlordSource[]; grounded: boolean }> {
  const contents = [
    ...history.map((m) => ({ role: m.role === "user" ? "user" : "model", parts: [{ text: m.text.slice(0, 8000) }] })),
    { role: "user", parts: [{ text: prompt }] },
  ];
  const attempt = async (modelName: string, withSearch: boolean) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 45000);
    try {
      const res = await fetch(GEMINI_PROXY, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: ctrl.signal,
        body: JSON.stringify({
          model: modelName,
          systemInstruction: { parts: [{ text: warlordSystem() }] },
          contents,
          search: withSearch,
        }),
      });
      const bodyText = await res.text();
      if (!res.ok) throw new Error(googleErrorDetail(res.status, bodyText));
      return JSON.parse(bodyText);
    } catch (e: any) {
      if (e?.name === "AbortError") throw new Error("Request timed out after 45 seconds");
      if (e instanceof TypeError) throw new Error(`Network error — ${e.message || "fetch failed"} (internet or browser blocking)`);
      throw e;
    } finally { clearTimeout(timer); }
  };
  // Retry chain, in order: preferred model with Google Search grounding,
  // then without grounding, then each alternate model the same way.
  // The real HTTP status + Google message from every attempt is kept.
  const models = [...new Set([model.trim() || "gemini-2.5-flash", "gemini-2.5-flash", "gemini-2.0-flash", "gemini-1.5-flash"])];
  let data: any = null; let grounded = false;
  const failures: string[] = [];
  for (const modelName of models) {
    for (const withSearch of (opts?.search === false ? [false] : [true, false])) {
      try {
        data = await attempt(modelName, withSearch);
        grounded = !!data?.candidates?.[0]?.groundingMetadata;
        break;
      } catch (e: any) {
        failures.push(`${modelName}${withSearch ? " +search" : ""}: ${e?.message || "unknown error"}`);
      }
    }
    if (data) break;
  }
  if (!data) {
    throw Object.assign(
      new Error("Gemini did not answer after trying every model, with and without search."),
      { detail: failures.join("\n") });
  }
  const cand = data?.candidates?.[0];
  const text = (cand?.content?.parts || []).map((p: any) => p.text || "").join("").trim();
  if (!text) {
    const reason = cand?.finishReason || data?.promptFeedback?.blockReason || "empty response";
    throw Object.assign(new Error("Gemini returned no answer text."),
      { detail: `finishReason/blockReason: ${reason}` });
  }
  const chunks = cand?.groundingMetadata?.groundingChunks || [];
  const seen = new Set<string>();
  const sources: WarlordSource[] = [];
  for (const c of chunks) {
    const uri = c?.web?.uri;
    if (!uri || seen.has(uri)) continue;
    seen.add(uri);
    sources.push({ title: c.web.title || "Source", url: uri });
    if (sources.length >= 6) break;
  }
  return { text, sources, grounded };
}

/* ---- Fill All Phases ---- */
const AI_DRAFT_LABEL = "Warlord AI draft — verify before trusting: ";
function phaseSlots(): { phase: PhaseDef; key: string; select?: boolean }[] {
  return PHASES.flatMap((phase) => phase.fields.flatMap((f) =>
    f.shared ? [{ phase, key: f.key, select: f.kind === "select" }]
      : [{ phase, key: `${f.key}_a`, select: f.kind === "select" }, { phase, key: `${f.key}_b`, select: f.kind === "select" }]));
}
async function buildWarlordAnalysis(opts: {
  data: MatchData; base: Analysis | null; geminiKey: string; model: string;
}): Promise<{ analysis: Analysis; summary: string }> {
  const { data, base, geminiKey, model } = opts;
  const nameA = data.bundleA.team.strTeam, nameB = data.bundleB.team.strTeam;
  const analysis: Analysis = base
    ? { ...base, teamA: nameA, teamB: nameB, fields: { ...base.fields } }
    : { ...blank(), teamA: nameA, teamB: nameB, competition: data.bundleA.team.strLeague || "",
        venue: data.bundleA.next[0]?.strVenue || data.bundleA.team.strStadium || "",
        date: data.bundleA.next[0]?.dateEvent || "", fields: {} };
  const f: Record<string, string> = { ...analysis.fields, ...data.fields };
  const eng = engineFromFields(f);
  const statsA = formStats(data.bundleA), statsB = formStats(data.bundleB);

  // Phase 7 probabilities from the engine (manual fields = engine output).
  if (eng) {
    const p = eng.poisson, b = eng.blended;
    Object.assign(f, {
      p7_home: (b.home * 100).toFixed(1), p7_draw: (b.draw * 100).toFixed(1), p7_away: (b.away * 100).toFixed(1),
      p7_btts: (p.btts * 100).toFixed(1), p7_a_scores: (p.aScores * 100).toFixed(1), p7_b_scores: (p.bScores * 100).toFixed(1),
      p7_total0: (p.total[0] * 100).toFixed(1), p7_total1: (p.total[1] * 100).toFixed(1),
      p7_total2: (p.total[2] * 100).toFixed(1), p7_total3: (p.total[3] * 100).toFixed(1),
      p7_first_half: (eng.firstHalfGoal * 100).toFixed(1),
    });
    // Betting rows ready for odds entry (model % prefilled, odds blank).
    if (!betRows({ ...analysis, fields: f }).length) {
      const row = (market: string, prob: number): BetRow =>
        ({ id: Math.random().toString(36).slice(2, 9), market, odds: "", model: (prob * 100).toFixed(1), opening: "", current: "" });
      f.betting_rows = JSON.stringify([
        row(`${nameA} Win`, b.home), row("Draw", b.draw), row(`${nameB} Win`, b.away),
        row("BTTS Yes", p.btts), row("Over 2.5", p.over["2.5"]),
      ]);
    }
  }

  // Gemini draft for tactical/fundamental fields — only where source has no data,
  // never overwriting fetched stats. Labelled for verification.
  let aiNote = "";
  if (geminiKey.trim()) {
    const wanted = [
      "p1_motivation_a", "p1_motivation_b", "p1_pressure_a", "p1_pressure_b",
      "p4_formation_a", "p4_formation_b", "p4_attack_a", "p4_attack_b",
      "p4_defence_a", "p4_defence_b", "p4_def_weakness_a", "p4_def_weakness_b",
      "p4_pressing_a", "p4_pressing_b", "p4_transitions_a", "p4_transitions_b",
      "p4_setpieces_a", "p4_setpieces_b", "p4_midfield_a", "p4_midfield_b",
      "p4_mismatch", "p4_exploit_a", "p4_exploit_b",
      "p6_weaklink_a", "p6_weaklink_b", "p6_bench_a", "p6_bench_b", "matchup_verdict",
    ];
    try {
      const res = await callGemini(geminiKey, model,
        `Draft tactical/fundamental analysis fields for ${nameA} vs ${nameB}. Use ONLY general knowledge you are confident about; where you are unsure about current squads/managers/formations, write "No reliable data — verify". Do not invent statistics, injuries or lineups.\n\nSource data already fetched (do not contradict it):\n${data.text.slice(0, 5000)}\n\nReply with ONLY a JSON object (no markdown) with these exact keys, each a short string: ${wanted.join(", ")}`);
      const jsonMatch = res.text.match(/\{[\s\S]*\}/);
      let parsed: Record<string, unknown> | null = null;
      if (jsonMatch) { try { parsed = JSON.parse(jsonMatch[0]); } catch { parsed = null; } }
      if (parsed) {
        let applied = 0;
        for (const k of wanted) {
          const v = parsed[k];
          if (typeof v !== "string" || !v.trim()) continue;
          if (!f[k]?.trim() || /no reliable data/i.test(f[k])) { f[k] = AI_DRAFT_LABEL + v.trim(); applied++; }
        }
        aiNote = `Gemini drafted ${applied} tactical/fundamental field(s), each labelled "${AI_DRAFT_LABEL.trim()}"${res.grounded ? " (search grounding metadata returned)" : " (no grounding metadata returned — treat as general knowledge, verify)"}.`;
        if (res.sources.length) aiNote += `\nGemini sources:\n${res.sources.map((s) => `${s.title}: ${s.url}`).join("\n")}`;
      } else {
        f.p8_change_mind = `${f.p8_change_mind ? f.p8_change_mind + "\n\n" : ""}${AI_DRAFT_LABEL}${res.text.slice(0, 3000)}`;
        aiNote = "Gemini reply could not be parsed as structured fields, so it was placed in Phase 8 \"What would change our mind?\" as a labelled draft.";
      }
    } catch (e: any) {
      aiNote = "I couldn't reach my AI connection from inside this preview, so I filled this from the football sources + engine instead. This connection works on the live website version.";
    }
  }

  // Phase 8 from evidence completeness + filled data.
  const slots = phaseSlots();
  const isReal = (v?: string) => !!v?.trim() && !/no reliable data/i.test(v);
  const realBefore = slots.filter((s) => isReal(f[s.key])).length;
  const completeness = realBefore / slots.length;
  const confidence = eng && completeness >= 0.45 ? "Medium" : "Low";
  const evidenceFor = (name: string, s: ReturnType<typeof formStats>) => [
    s.rows.length ? `Form ${s.form} (${s.points} pts from last ${Math.min(5, s.rows.length)} returned)` : "No recent results returned",
    s.gfMean !== null ? `Scoring ${f2(s.gfMean)}/match, conceding ${f2(s.gaMean)}/match in returned results` : "No goals data returned",
    s.rows.length ? `Clean sheets ${s.clean}/${s.rows.length}, failed to score ${s.failed}/${s.rows.length}` : "",
  ].filter(Boolean).join("\n");
  f.p8_probability = eng
    ? `${nameA} ${pct(eng.blended.home)}, Draw ${pct(eng.blended.draw)}, ${nameB} ${pct(eng.blended.away)} (engine, λ from goals — not xG)`
    : "No reliable data — engine could not run without λ from returned results.";
  f.p8_confidence = confidence;
  f.p8_confidence_why = `Auto-filled by Warlord AI: ${realBefore}/${slots.length} phase fields have real source/engine data; the rest are No reliable data (xG, injuries, lineups${geminiKey ? "" : ", tactics"}). Confidence capped at Medium for auto-fill — raise it only after verifying the missing evidence yourself.`;
  f.p8_supporting_a = evidenceFor(nameA, statsA);
  f.p8_supporting_b = evidenceFor(nameB, statsB);
  f.p8_contradicting_a = `Conceding ${f2(statsA.gaMean)}/match in returned results. Missing evidence: xG, injuries, lineups${geminiKey ? " (tactics are AI draft)" : ", tactics"}.`;
  f.p8_contradicting_b = `Conceding ${f2(statsB.gaMean)}/match in returned results. Missing evidence: xG, injuries, lineups${geminiKey ? " (tactics are AI draft)" : ", tactics"}.`;
  const risks = "Red card, early goal, team-news surprise, small-sample volatility (λ from few returned results, goals not xG).";
  f.p8_risks_a = risks; f.p8_risks_b = risks;
  if (!f.p8_change_mind?.trim())
    f.p8_change_mind = "Confirmed lineups, injury news, reliable xG data, or tactical info that contradicts the goals-based λ.";

  // Phase 9 verdict table from engine + evidence.
  if (eng) {
    const p = eng.poisson, b = eng.blended, top = p.scores[0];
    const favourite = b.home >= b.draw && b.home >= b.away ? nameA : b.draw >= b.away ? "Draw" : nameB;
    f.p9_outcome = `${favourite} most likely (${pct(Math.max(b.home, b.draw, b.away), 0)}); most likely score ${top ? top.score : "—"} — estimate, not certainty`;
    f.p9_xg = `${nameA} ${f2(eng.rawLa)} vs ${nameB} ${f2(eng.rawLb)} (λ from goals in returned results, NOT xG)`;
    f.p9_btts = `BTTS ${pct(p.btts, 0)} — ${p.btts >= 0.5 ? "leans yes" : "leans no"}`;
    f.p9_total = `Over 2.5 ${pct(p.over["2.5"], 0)}, Over 1.5 ${pct(p.over["1.5"], 0)} — ${p.over["2.5"] >= 0.5 ? "leans over 2.5" : "leans under 2.5"}`;
    f.p9_first_half = `Goal in 1st half ${pct(eng.firstHalfGoal, 0)}`;
    f.p9_verdict_a = `${nameA}: form ${statsA.form}, scoring ${f2(statsA.gfMean)}/match — engine gives ${pct(b.home, 0)} to win, but xG/injuries/lineups are unverified.`;
    f.p9_verdict_b = `${nameB}: form ${statsB.form}, scoring ${f2(statsB.gfMean)}/match — engine gives ${pct(b.away, 0)} to win, but xG/injuries/lineups are unverified.`;
  } else {
    f.p9_outcome = "Too volatile / not enough evidence — source returned too little to run the engine.";
    f.p9_verdict_a = `${nameA}: not enough reliable evidence yet — fill λ/xG and team news before a verdict.`;
    f.p9_verdict_b = `${nameB}: not enough reliable evidence yet — fill λ/xG and team news before a verdict.`;
  }
  f.p9_confidence = confidence;
  f.p9_risk = "Unverified xG, injuries and lineups; λ built from goals in a small returned sample.";

  // Honest No-reliable-data for everything still empty (Phase 10 stays ready/empty).
  for (const s of slots) {
    if (s.phase.n === 10 || s.select) continue;
    if (!f[s.key]?.trim()) f[s.key] = NO_DATA;
  }
  if (!f.p4_exploit_a?.trim()) f.p4_exploit_a = geminiKey ? NO_DATA : "No reliable data — tactics not returned by source. Use the Chrome search buttons in Phase 4, then write the matchup yourself.";
  if (!f.p4_exploit_b?.trim()) f.p4_exploit_b = geminiKey ? NO_DATA : "No reliable data — tactics not returned by source. Use the Chrome search buttons in Phase 4, then write the matchup yourself.";
  if (!f.matchup_verdict?.trim())
    f.matchup_verdict = "Not enough tactical evidence entered to judge the matchup — no tactics invented. Fill Phase 4 (Chrome search helps), then generate the matchup verdict there.";
  f.source_p4 = f.source_p4 || `${data.fields.auto_source_info || "Source: TheSportsDB"}. Tactics are not returned by the connected source.`;
  f.source_p8 = "Warlord AI: confidence/evidence generated from filled source + engine data. Betting rows are ready for your odds — NO BET if edge under 3% or Low confidence.";
  f.source_p9 = "Warlord AI: verdict table generated from engine probabilities + filled evidence. Verify missing data before trusting it.";

  analysis.fields = f;
  // Verdict Team A + Team B at the end of EVERY phase, from that phase's info.
  for (const p of PHASES) {
    if (p.n === 10) {
      f[verdictKey(10, "a")] = `${nameA} — Phase 10 verdict: ready for post-match review. Add the final score after the match and review prediction vs reality (Rule 5).`;
      f[verdictKey(10, "b")] = `${nameB} — Phase 10 verdict: ready for post-match review. Add the final score after the match and review prediction vs reality (Rule 5).`;
    } else {
      f[verdictKey(p.n, "a")] = generateVerdict(analysis, p, "a");
      f[verdictKey(p.n, "b")] = generateVerdict(analysis, p, "b");
    }
  }
  const filled = slots.filter((s) => isReal(f[s.key])).length;
  const missing = slots.filter((s) => /no reliable data/i.test(f[s.key] || "")).length;
  f.auto_summary = `Warlord AI Fill All Phases: ${filled} fields filled with source/engine${geminiKey ? "/AI-draft" : ""} data, ${missing} fields No reliable data.`;
  const summary = [
    `⚡ Fill All Phases complete — ${nameA} vs ${nameB}`,
    `${filled} fields filled · ${missing} fields No reliable data · Verdict A + B generated at the end of all 10 phases · Phase 10 left ready for post-match.`,
    eng
      ? `Engine: ${nameA} ${pct(eng.blended.home)} · Draw ${pct(eng.blended.draw)} · ${nameB} ${pct(eng.blended.away)} · BTTS ${pct(eng.poisson.btts)} · Over 2.5 ${pct(eng.poisson.over["2.5"])} · top score ${eng.poisson.scores[0]?.score || "—"}`
      : "Engine could not run — not enough returned results for λ. No probabilities invented.",
    `Confidence: ${confidence} (based on data completeness). Betting rows are ready in Phase 8 for your odds — NO BET logic applies. Nothing here is guaranteed.`,
    aiNote,
    `Source: ${f.auto_source_info || "TheSportsDB"}`,
    "It's loaded as your working draft so it isn't lost. Open it to review/edit, and press Save Analysis to keep it in your Matches record.",
  ].filter(Boolean).join("\n");
  return { analysis, summary };
}

/* ---- Warlord settings (Settings page) ---- */
function WarlordSettings({ card, accentBtn, savedKey, model, onOpen }: {
  card: string; accentBtn: string; savedKey: string; model: string;
  onSave?: (key: string, model: string) => void; onRemove?: () => void; onOpen: () => void;
}) {
  const connected = !!savedKey?.trim();
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState("");
  const testConnection = async () => {
    setTesting(true); setTestResult("");
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 30000);
    try {
      const res = await fetch(GEMINI_PROXY, {
        method: "POST", signal: ctrl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model, search: false,
          contents: [{ role: "user", parts: [{ text: "Hi" }] }] }) });
      const body = await res.text();
      if (res.ok) setTestResult(`Connected ✓ — Gemini answered (model ${model}).`);
      else if (res.status === 500) setTestResult("The server has no GEMINI_API_KEY yet. Add it in Netlify (see setup steps), then redeploy.");
      else if ([400, 401, 403].includes(res.status))
        setTestResult(`Gemini rejected the key or model (HTTP ${res.status}). Check the key and the model name on the server. ${body.slice(0, 160)}`);
      else setTestResult(`Connection problem (HTTP ${res.status}). Try again in a moment.`);
    } catch {
      setTestResult("Couldn't reach the Warlord server from here. Check your internet, or open the live website.");
    } finally { clearTimeout(timer); setTesting(false); }
  };
  return (
    <div className={`${card} mt-3 p-4`}>
      {connected ? (
        <div className="flex items-center gap-3">
          <span className="w-mark h-10 w-10 rounded-full text-[16px]">W</span>
          <div className="min-w-0 flex-1">
            <p className="t-body flex items-center gap-2 font-extrabold">
              Warlord AI <span className="h-2 w-2 rounded-full bg-[#4CC38A]" aria-hidden /> Connected
            </p>
            <p className="t-sm text-[var(--muted)]">Model {model} · key stored securely on the server</p>
          </div>
        </div>
      ) : (
        <>
          <p className="t-sm font-semibold">Warlord AI is not connected yet.</p>
          <p className="t-sm mt-1.5 text-[var(--muted)]">
            The site owner needs to add the Gemini key on the server: Netlify → Site configuration →
            Environment variables → add GEMINI_API_KEY, then redeploy. The key never goes in the browser.
          </p>
        </>
      )}
      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        {connected && <button onClick={onOpen} className={`${accentBtn} t-sm px-4 py-2`}>Open Warlord AI</button>}
        <button onClick={() => void testConnection()} disabled={testing}
          className="t-sm rounded-full border border-[var(--border)] px-4 py-2 font-bold disabled:opacity-50">
          {testing ? "Testing…" : "Test Connection"}
        </button>
      </div>
      {testResult && <p className="t-sm mt-3 font-bold [overflow-wrap:anywhere]" role="status">{testResult}</p>}
    </div>
  );
}

/* ---- Warlord local intelligence (no key needed) ---- */
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const domainOf = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } };
const WARLORD_LISTS: Record<string, string[]> = {
  nouns: ["dog","house","book","school","water","friend","city","tree","car","music","teacher","river","apple","door","garden","phone","child","market","sun","road"],
  verbs: ["run","eat","read","write","play","sing","jump","think","build","watch","listen","speak","walk","learn","help","open","close","draw","cook","swim"],
  adjectives: ["happy","big","small","fast","bright","kind","strong","quiet","beautiful","brave","clean","easy","hard","hot","cold","new","old","tall","short","funny"],
  adverbs: ["quickly","slowly","carefully","happily","quietly","loudly","often","always","never","soon","well","badly","easily","hard","fast","together","alone","early","late","gently"],
  colours: ["red","blue","green","yellow","orange","purple","pink","brown","black","white","grey","gold","silver","turquoise","violet","indigo","maroon","olive","navy","teal"],
  colors: ["red","blue","green","yellow","orange","purple","pink","brown","black","white","gray","gold","silver","turquoise","violet","indigo","maroon","olive","navy","teal"],
  days: ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"],
  months: ["January","February","March","April","May","June","July","August","September","October","November","December"],
  animals: ["dog","cat","elephant","lion","tiger","horse","cow","sheep","goat","monkey","rabbit","bear","wolf","fox","deer","zebra","giraffe","kangaroo","panda","penguin"],
  fruits: ["apple","banana","orange","mango","grape","pear","peach","plum","melon","lemon","lime","kiwi","papaya","pineapple","strawberry","blueberry","cherry","fig","guava","avocado"],
  vegetables: ["carrot","potato","onion","tomato","cucumber","pepper","broccoli","spinach","cabbage","cauliflower","pea","bean","corn","garlic","ginger","lettuce","pumpkin","radish","celery","mushroom"],
  countries: ["Nigeria","Ghana","Kenya","Egypt","Morocco","France","Spain","Germany","Italy","Brazil","Argentina","Japan","China","India","Canada","Mexico","Australia","Norway","Sweden","Portugal"],
  planets: ["Mercury","Venus","Earth","Mars","Jupiter","Saturn","Uranus","Neptune"],
  shapes: ["circle","square","triangle","rectangle","oval","diamond","pentagon","hexagon","octagon","star","heart","cylinder","cube","sphere","cone","pyramid","trapezoid","parallelogram","rhombus","semicircle"],
};
function listAnswer(text: string): string | null {
  const t = text.toLowerCase();
  const m = t.match(/(\d+)?\s*(?:common\s+)?(nouns|verbs|adjectives|adverbs|colours|colors|days(?: of the week)?|months(?: of the year)?|animals|fruits|vegetables|countries|planets|shapes)\b/);
  if (!m || !/(give|list|name|show|tell|write|what are|examples? of)/.test(t)) return null;
  const key = m[2].split(" ")[0];
  const all = WARLORD_LISTS[key];
  if (!all) return null;
  const n = Math.min(parseInt(m[1] || "10", 10) || 10, all.length);
  const label = key === "days" ? "days of the week" : key === "months" ? "months of the year" : `common ${key}`;
  return `Here are ${n} ${label}:\n${all.slice(0, n).map((w, i) => `${i + 1}. ${w}`).join("\n")}`;
}
const WARLORD_DEFS: Record<string, string> = {
  noun: "A noun is a word that names a person, place, thing or idea — for example: teacher, Lagos, book, happiness.",
  verb: "A verb is a doing or being word — it shows an action or state, like run, eat, think, is, or was.",
  adjective: "An adjective describes a noun — for example: a big house, a happy child, cold water.",
  adverb: "An adverb describes a verb, adjective or another adverb — often telling how, when or where: she ran quickly; he arrived early.",
  pronoun: "A pronoun replaces a noun: I, you, he, she, it, we, they, me, him, her, us, them.",
  preposition: "A preposition shows position or relationship: in, on, under, beside, before, after, with.",
  conjunction: "A conjunction joins words or sentences: and, but, or, because, so, although.",
  photosynthesis: "Photosynthesis is how green plants make food: they use sunlight, water and carbon dioxide to produce glucose (sugar) and release oxygen.",
  gravity: "Gravity is the force that pulls objects toward each other. Earth's gravity pulls things toward its centre, which is why objects fall down.",
  evaporation: "Evaporation is when a liquid turns into a gas — for example, water in a puddle slowly becoming water vapour in the air.",
  fraction: "A fraction shows part of a whole, written like 3/4: the bottom number (denominator) is how many equal parts the whole is split into, the top (numerator) is how many parts you have.",
  percentage: "A percentage is a fraction out of 100. 25% means 25 out of every 100, which is the same as 1/4 or 0.25.",
  atom: "An atom is the smallest unit of an element. It has a nucleus (protons and neutrons) with electrons around it.",
  cell: "A cell is the smallest living unit of an organism. Your body is made of trillions of cells, each doing a specific job.",
  continent: "A continent is a very large landmass. The seven usually listed are Africa, Antarctica, Asia, Europe, North America, South America and Oceania/Australia.",
  democracy: "Democracy is a system of government where citizens choose their leaders through elections and have a say in how they are governed.",
  synonym: "A synonym is a word with the same or nearly the same meaning as another — happy and joyful are synonyms.",
  antonym: "An antonym is a word opposite in meaning to another — hot and cold are antonyms.",
};
function definitionAnswer(text: string): string | null {
  const t = text.trim().toLowerCase().replace(/[?.!]+$/, "");
  const m = t.match(/^(?:what is|what's|define|meaning of|what does)\s+(?:a |an |the )?([a-z ]+?)(?: mean)?$/);
  if (!m) return null;
  return WARLORD_DEFS[m[1].trim()] || null;
}
async function webAnswer(text: string): Promise<{ text: string; sources: WarlordSource[] } | null> {
  const q = text.trim()
    .replace(/^(please\s+)?(what is|what's|who is|who was|tell me about|explain|define|when was|when did|where is|how many|how much)\s+/i, "")
    .replace(/[?.!]+$/, "").trim();
  if (!q || q.length < 2) return null;
  try {
    const search = await fetchJson(`https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(q)}&limit=1&namespace=0&format=json&origin=*`);
    const title = Array.isArray(search?.[1]) ? search[1][0] : null;
    if (title) {
      const sum = await fetchJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`);
      const extract = String(sum?.extract || "").trim();
      if (extract.length > 40 && !/may refer to/i.test(extract))
        return { text: extract, sources: [{ title: `Wikipedia — ${title}`, url: sum?.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(title)}` }] };
    }
  } catch { /* try DuckDuckGo */ }
  try {
    const ddg = await fetchJson(`https://api.duckduckgo.com/?q=${encodeURIComponent(text)}&format=json&no_html=1&skip_disambig=1`);
    const abs = String(ddg?.AbstractText || "").trim();
    if (abs.length > 40)
      return { text: abs, sources: [{ title: ddg?.AbstractSource || "DuckDuckGo", url: ddg?.AbstractURL || "https://duckduckgo.com" }] };
  } catch { /* no web answer */ }
  return null;
}
async function todayFixturesAnswer(): Promise<{ text: string; sources: WarlordSource[] } | null> {
  const d = new Date().toISOString().slice(0, 10);
  try {
    const data = await fetchJson(`${TSDB}/eventsday.php?d=${d}&s=Soccer`);
    const events: any[] = Array.isArray(data?.events) ? data.events : [];
    if (!events.length) return { text: `The football source returned no fixtures for today (${d}).`, sources: [{ title: "TheSportsDB", url: "https://www.thesportsdb.com" }] };
    const lines = events.slice(0, 15).map((e) =>
      `${e.strHomeTeam || "?"} vs ${e.strAwayTeam || "?"}${e.strLeague ? ` — ${e.strLeague}` : ""}${e.strTime ? ` · ${String(e.strTime).slice(0, 5)}` : ""}${e.intHomeScore != null ? ` · ${e.intHomeScore}-${e.intAwayScore}` : ""}`);
    return { text: `Fixtures today (${d}) from the source${events.length > 15 ? ` — first 15 of ${events.length}` : ""}:\n${lines.join("\n")}`,
      sources: [{ title: "TheSportsDB", url: "https://www.thesportsdb.com" }] };
  } catch { return null; }
}
function singleTeamQuery(text: string): string | null {
  const t = text.trim().replace(/[?.!]+$/, "");
  const patterns = [
    /how (?:are|is) (.+?) (?:doing|playing)(?: lately| recently)?$/i,
    /(?:next match|next fixture|fixtures|last results|recent results|recent form|form) (?:for|of) (.+)$/i,
    /^(.+?) (?:next match|next fixture|fixtures|last results|recent results|form)$/i,
    /when (?:do|does) (.+?) play(?: next)?$/i,
  ];
  for (const re of patterns) { const m = t.match(re); if (m && m[1].trim().length >= 3) return cleanTeamName(m[1]); }
  return null;
}
type WarlordChat = { id: string; title: string; updatedAt: number; messages: WarlordMessage[] };
function sanitizeWarlordMessages(raw: unknown): WarlordMessage[] {
  if (!Array.isArray(raw)) return [];
  const out: WarlordMessage[] = [];
  for (const m of raw) {
    if (!m || typeof m !== "object") continue;
    const o = m as Record<string, unknown>;
    if ((o.role !== "user" && o.role !== "warlord") || typeof o.text !== "string") continue;
    out.push({
      id: typeof o.id === "string" && o.id ? o.id : Math.random().toString(36).slice(2, 10),
      role: o.role,
      // Old saved chats may contain technical error lists — never show them again.
      text: /failed to fetch|did not answer after trying|\+search:|network error —/i.test(o.text)
        ? "I couldn't reach my AI connection from inside this preview. This connection works on the live website version."
        : o.text,
      filled: o.filled === true,
      connectSettings: o.connectSettings === true,
      sources: Array.isArray(o.sources)
        ? o.sources.filter((s): s is { title: string; url: string } =>
            !!s && typeof s === "object" &&
            typeof (s as { url?: unknown }).url === "string")
            .map((s) => ({ title: typeof s.title === "string" ? s.title : "Source", url: s.url }))
        : undefined,
      searches: Array.isArray(o.searches)
        ? o.searches.filter((s): s is string => typeof s === "string") : undefined,
    });
  }
  return out;
}
function loadWarlordChats(): WarlordChat[] {
  try {
    const rawText = localStorage.getItem("warlord_chats_v1");
    if (!rawText) return [];
    const p: unknown = JSON.parse(rawText);
    if (!Array.isArray(p)) throw new Error("chat history is not a list");
    return p.flatMap((c) => {
      if (!c || typeof c !== "object") return [];
      const o = c as Record<string, unknown>;
      if (typeof o.id !== "string" || !o.id) return [];
      return [{
        id: o.id,
        title: typeof o.title === "string" && o.title ? o.title : "Chat",
        updatedAt: typeof o.updatedAt === "number" ? o.updatedAt : 0,
        messages: sanitizeWarlordMessages(o.messages),
      }];
    });
  } catch (e) {
    // Corrupted history must never blank the screen: reset it and start clean.
    console.error("Warlord chat history was corrupted and has been reset.", e);
    try { localStorage.removeItem("warlord_chats_v1"); } catch { /* storage blocked */ }
    return [];
  }
}

/* Error boundary: Warlord can never blank-screen. Any render crash shows
   Back + Retry instead of white space, and the error is logged. */
class WarlordErrorBoundary extends Component<
  { onBack: () => void; children: ReactNode },
  { error: Error | null; attempt: number }
> {
  state = { error: null as Error | null, attempt: 0 };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error, info: unknown) {
    console.error("Warlord AI crashed and was caught by its error boundary.", error, info);
  }
  retry = () => {
    // Clear possibly-corrupted chat history, then remount Warlord fresh.
    try { localStorage.removeItem("warlord_chats_v1"); } catch { /* ignore */ }
    this.setState((s) => ({ error: null, attempt: s.attempt + 1 }));
  };
  render() {
    if (this.state.error) {
      return (
        <section className="flex min-h-[calc(100dvh-var(--safe-area-inset-top))] flex-col items-center justify-center bg-white px-6 text-center text-neutral-900">
          <span className="w-mark h-12 w-12 rounded-full text-[19px]">W</span>
          <h1 className="mt-4 text-xl font-semibold">Warlord AI hit a problem</h1>
          <p className="mt-2 max-w-[38ch] text-sm text-neutral-500 [overflow-wrap:anywhere]">
            {String(this.state.error?.message || this.state.error || "Something went wrong.")}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button onClick={this.retry}
              className="rounded-full bg-[#2563eb] px-5 py-2.5 text-sm font-semibold text-white">
              Retry
            </button>
            <button onClick={this.props.onBack}
              className="rounded-full border border-neutral-300 px-5 py-2.5 text-sm font-semibold">
              Back
            </button>
          </div>
        </section>
      );
    }
    return <div key={this.state.attempt} className="contents">{this.props.children}</div>;
  }
}

/* ---- Warlord chat page (ChatGPT-style) ---- */
function WarlordView({ card, accentBtn, geminiKey, model, messages, setMessages, currentDraft, onBack, onGoSettings, onOpenAnalysis, onSaveAnalysis, onDraftReady }: {
  card: string; accentBtn: string; geminiKey: string; model: string;
  messages: WarlordMessage[]; setMessages: (m: WarlordMessage[]) => void;
  currentDraft: Analysis | null;
  onBack: () => void; onGoSettings: () => void;
  onOpenAnalysis: (a: Analysis) => void; onSaveAnalysis: (a: Analysis) => Analysis;
  onDraftReady: (a: Analysis) => void;
}) {
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [lastFilled, setLastFilled] = useState<Analysis | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [pick, setPick] = useState<null | {
    side: "a" | "b"; candidates: SourceTeam[]; query: string;
    aName: string; bName: string; action: "fill" | "chat" | "team";
    overrides: { a?: SourceTeam; b?: SourceTeam };
  }>(null);
  const [drawer, setDrawer] = useState(false);
  const [plusOpen, setPlusOpen] = useState(false);
  const [searchWeb, setSearchWeb] = useState(() => {
    try { return localStorage.getItem("warlord_search_web") !== "off"; } catch { return true; }
  });
  const [phase, setPhase] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [pendingAction, setPendingAction] = useState<"fill" | "analyse" | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [voiceNote, setVoiceNote] = useState("");
  const [listening, setListening] = useState(false);
  const [liked, setLiked] = useState<Record<string, "up" | "down">>({});
  const [copiedId, setCopiedId] = useState("");
  const [speakingId, setSpeakingId] = useState("");
  const [chats, setChats] = useState<WarlordChat[]>(loadWarlordChats);
  const [activeChatId, setActiveChatId] = useState(() => {
    try { return localStorage.getItem("warlord_active_chat") || Math.random().toString(36).slice(2, 10); }
    catch { return Math.random().toString(36).slice(2, 10); }
  });
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const stopRef = useRef(false);
  const restoredRef = useRef(false);
  // Guard every prop: Warlord must render with no key, no chats, no analysis.
  const safeMessages = sanitizeWarlordMessages(messages);
  // If a key is saved on this device, Warlord is connected — recover it
  // straight from localStorage even if the prop/state was ever empty, so
  // the chat NEVER shows a Connect/Add-key prompt after saving once.
  const safeKey = typeof geminiKey === "string" && geminiKey.trim()
    ? geminiKey.trim() : loadWarlordKey();
  const safeModel = typeof model === "string" && model.trim() ? model : "gemini-2.5-flash";
  const safeDraft = currentDraft && typeof currentDraft === "object" ? currentDraft : null;
  const filledAnalysis = lastFilled || (safeMessages.some((m) => m.filled) ? safeDraft : null);
  const geminiMode = !!safeKey.trim();

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, phase, pick, drawer]);
  // Restore the active chat after a reload; keep history in localStorage.
  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    if (safeMessages.length === 0) {
      const saved = loadWarlordChats().find((c) => c.id === activeChatId);
      if (saved?.messages?.length) setMessages(saved.messages);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    try { localStorage.setItem("warlord_active_chat", activeChatId); } catch { /* ignore */ }
    const firstUser = safeMessages.find((m) => m.role === "user");
    if (!firstUser) return;
    setChats((prev) => {
      const entry: WarlordChat = {
        id: activeChatId,
        title: firstUser.text.slice(0, 60),
        updatedAt: Date.now(),
        messages: safeMessages.map((m) => ({ ...m })),
      };
      const next = [entry, ...prev.filter((c) => c.id !== activeChatId)].slice(0, 40);
      try { localStorage.setItem("warlord_chats_v1", JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, activeChatId]);
  // Auto-grow composer; multiline expands upward like ChatGPT.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    const h = Math.min(el.scrollHeight, 160);
    el.style.height = `${h}px`;
    setExpanded(el.scrollHeight > 54 || input.includes("\n"));
  }, [input]);

  /** Reveal an assistant answer word by word, ChatGPT-style. */
  const push = async (msgs: WarlordMessage[], base: WarlordMessage[]) => {
    const first = msgs[0];
    if (!first || first.role !== "warlord" || msgs.length > 1) {
      setPhase(""); setMessages([...base, ...msgs]); return;
    }
    if (first.sources?.length) {
      setPhase(`Searching ${domainOf(first.sources[0].url)}`);
      await sleep(450);
    }
    setPhase("");
    stopRef.current = false;
    setStreaming(true);
    const words = first.text.split(/(?<=\s)/);
    const chunk = Math.max(2, Math.ceil(words.length / 90));
    let shown = "";
    setMessages([...base, { ...first, text: "" }]);
    for (let i = 0; i < words.length; i += chunk) {
      if (stopRef.current) { shown = words.slice(0, i).join(""); break; }
      shown += words.slice(i, i + chunk).join("");
      const snapshot = shown;
      setMessages([...base, { ...first, text: snapshot }]);
      await sleep(22);
    }
    setMessages([...base, { ...first, text: stopRef.current ? shown.trimEnd() : first.text }]);
    setStreaming(false);
  };

  const draftContext = () => {
    if (!safeDraft || (!safeDraft.teamA && !safeDraft.teamB)) return "";
    const filled = Object.entries(safeDraft.fields || {})
      .filter(([, v]) => v?.trim()).slice(0, 50)
      .map(([k, v]) => `${k}: ${v.slice(0, 220)}`).join("\n");
    return `\n\nCurrent open analysis in the app: ${titleOf(safeDraft)} (${safeDraft.mode}${safeDraft.competition ? `, ${safeDraft.competition}` : ""}). Filled fields:\n${filled || "(none yet)"}`;
  };

  const runFill = async (aName: string, bName: string, base: WarlordMessage[],
    overrides: { a?: SourceTeam; b?: SourceTeam } = {}) => {
    // Team names always defined, with defaults if the prompt omitted them.
    const teamA = (aName || "").trim() || "Team A";
    const teamB = (bName || "").trim() || "Team B";
    const { data, pick: need } = await fetchMatchData(teamA, teamB, overrides);
    if (need) {
      setPick({ ...need, aName: teamA, bName: teamB, action: "fill", overrides });
      await push([warlordMsg("warlord", `The source returned several teams for "${need.query}" — tap the correct one below and I'll fill all phases. Nothing guessed.`)], base);
      return;
    }
    const { analysis, summary } = await buildWarlordAnalysis({
      data: data!, base: null, geminiKey: safeKey, model: safeModel,
    });
    setLastFilled(analysis); setSavedAt(null);
    onDraftReady(analysis);
    await push([warlordMsg("warlord", summary, {
      filled: true,
      sources: [{ title: "TheSportsDB", url: "https://www.thesportsdb.com" }],
    })], base);
  };

  // Returns false only in fallback mode when nothing local/web could answer,
  // so the caller can show one clean connection message instead.
  const freeAnswer = async (text: string, base: WarlordMessage[],
    overrides: { a?: SourceTeam; b?: SourceTeam } = {}, fallback = false): Promise<boolean> => {
    const greeting = greetingAnswer(text);
    if (greeting) { await push([warlordMsg("warlord", greeting)], base); return true; }
    const maths = mathsAnswer(text);
    if (maths) { await push([warlordMsg("warlord", maths)], base); return true; }
    const list = listAnswer(text);
    if (list) { await push([warlordMsg("warlord", list)], base); return true; }
    const def = definitionAnswer(text);
    if (def) { await push([warlordMsg("warlord", def)], base); return true; }
    if (/what (day|date) is (it|today)|today'?s date/i.test(text)) {
      await push([warlordMsg("warlord", `Today is ${new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}.`)], base);
      return true;
    }
    if (searchWeb && /(matches|fixtures|games) today|today'?s (matches|fixtures|games)|who plays today/i.test(text)) {
      setPhase("Searching the web");
      const fx = await todayFixturesAnswer();
      if (fx) { await push([warlordMsg("warlord", fx.text, { sources: fx.sources })], base); return true; }
    }
    const vs = parseVs(text);
    if (/injur|suspension|team news|lineup/i.test(text)) {
      const label = vs ? `${vs.a} vs ${vs.b}` : "that match";
      await push([warlordMsg("warlord",
        `No reliable data — the connected football source doesn't return injuries, suspensions or lineups for ${label}, so I won't guess them. Fill all phases from the + menu and enter verified team news in Phase 1 / Phase 6.`)], base);
      return true;
    }
    const knowledge = knowledgeAnswer(text);
    if (knowledge && !vs) { await push([warlordMsg("warlord", knowledge)], base); return true; }
    if (vs && searchWeb) {
      setPhase("Searching the web");
      let fetched;
      try { fetched = await fetchMatchData(vs.a, vs.b, overrides); }
      catch {
        if (fallback) return false;
        await push([warlordMsg("warlord",
          "I couldn't reach the football source right now — check your connection and try again in a moment.")], base);
        return true;
      }
      const { data, pick: need } = fetched;
      if (need) {
        setPick({ ...need, aName: vs.a, bName: vs.b, action: "chat", overrides });
        setPhase("");
        await push([warlordMsg("warlord", `The source returned several teams for "${need.query}" — tap the correct one below.`)], base);
        return true;
      }
      let extra = "";
      if (/better form|form/i.test(text) && data) {
        const sa = formStats(data.bundleA), sb = formStats(data.bundleB);
        extra = `\n\nBetter form on returned results only: ${sa.points === sb.points
          ? `level on points (${sa.points} each from last ${Math.min(5, sa.rows.length)}/${Math.min(5, sb.rows.length)}) — goals for/against above breaks the tie, but it's a small sample.`
          : `${sa.points > sb.points ? data.bundleA.team.strTeam : data.bundleB.team.strTeam} (${Math.max(sa.points, sb.points)} pts vs ${Math.min(sa.points, sb.points)} from the last returned matches). Small sample — check opponent strength before trusting it.`}`;
      }
      await push([warlordMsg("warlord",
        `${data!.text}${extra}\n\nWant the full thing? Tap + and choose "Fill all phases for a match" and I'll build Phases 1–10 for these teams.`,
        { sources: [{ title: "TheSportsDB", url: "https://www.thesportsdb.com" }] })], base);
      return true;
    }
    if (knowledge) { await push([warlordMsg("warlord", knowledge)], base); return true; }
    const single = searchWeb ? singleTeamQuery(text) : null;
    if (single) {
      setPhase("Searching the web");
      try {
        const resolved = await resolveWarlordTeam(single);
        if (resolved.pick) {
          setPick({ side: "a", ...resolved.pick, aName: single, bName: "", action: "team", overrides: {} });
          setPhase("");
          await push([warlordMsg("warlord", `The source returned several teams for "${single}" — tap the correct one below.`)], base);
          return true;
        }
        const bundle = await fetchTeamBundle(resolved.team!);
        await push([warlordMsg("warlord", bundleLines(bundle),
          { sources: [{ title: "TheSportsDB", url: "https://www.thesportsdb.com" }] })], base);
        return true;
      } catch { /* fall through to web answer */ }
    }
    if (searchWeb) {
      setPhase("Searching the web");
      const web = await webAnswer(text);
      if (web) { await push([warlordMsg("warlord", web.text, { sources: web.sources })], base); return true; }
    }
    if (fallback) return false;
    await push([warlordMsg("warlord",
      "Connect Warlord AI in Settings to answer that fully.",
      { connectSettings: !geminiMode })], base);
    return true;
  };

  const handle = async (raw: string) => {
    const text = (raw || "").trim();
    if (!text || busy) return;
    const action = pendingAction;
    const base = [...safeMessages, warlordMsg("user", text)];
    setMessages(base); setInput(""); setBusy(true); setPick(null); setPlusOpen(false);
    setPendingAction(null); setVoiceNote("");
    try {
      // LOCAL CONVERSATION FIRST: greetings/small talk (and built-in maths,
      // lists, definitions) answer instantly here — Gemini is never called,
      // even when a key is saved.
      const local = greetingAnswer(text) ||
        (!action ? mathsAnswer(text) || listAnswer(text) || definitionAnswer(text) : null);
      if (local) {
        setMessages([...base, warlordMsg("warlord", local)]);
        if (action) setPendingAction(action);
        return;
      }
      const vs = parseVs(text);
      const fillIntent = action === "fill" ||
        /(fill|create|build|complete).*(phase|analysis)|fill all/i.test(text);
      if (fillIntent) {
        // Names come from the parsed prompt, then the open analysis, then defaults.
        const teamA = vs?.a?.trim() || safeDraft?.teamA?.trim() || "Team A";
        const teamB = vs?.b?.trim() || safeDraft?.teamB?.trim() || "Team B";
        if (teamA === "Team A" || teamB === "Team B") {
          await push([warlordMsg("warlord", "Which match? Type both teams like \"Arsenal vs Chelsea\" and I'll fill all 10 phases.")], base);
          setPendingAction("fill");
        } else await runFill(teamA, teamB, base);
        return;
      }
      if (action === "analyse" && !vs) {
        await push([warlordMsg("warlord", "Which match? Type both teams like \"Arsenal vs Chelsea\" and I'll analyse it.")], base);
        setPendingAction("analyse");
        return;
      }
      if (geminiMode) {
        let sourceContext = "";
        let fetchedMatchText = "";
        if (vs) {
          try {
            const { data, pick: need } = await fetchMatchData(vs.a, vs.b);
            if (need) {
              setPick({ ...need, aName: vs.a, bName: vs.b, action: "chat", overrides: {} });
              await push([warlordMsg("warlord", `The source returned several teams for "${need.query}" — tap the correct one below and I'll answer with its real source data attached.`)], base);
              return;
            }
            fetchedMatchText = data!.text;
            sourceContext = `\n\nAttached source data fetched just now (trust this over memory for current facts):\n${data!.text}`;
          } catch (e: any) {
            sourceContext = `\n\nNo source data could be fetched for this match — do not invent current stats; say "No reliable data" for current facts and answer from general knowledge.`;
          }
        }
        try {
          const res = await callGemini(safeKey, safeModel,
            `${text}${draftContext()}${sourceContext}`, safeMessages);
          await push([warlordMsg("warlord", res.text, {
            sources: res.sources?.length ? res.sources : undefined,
            searches: /injur|lineup|team news/i.test(text) && vs
              ? [`${vs.a} vs ${vs.b} injuries suspensions team news`] : undefined,
          })], base);
        } catch (e: any) {
          // Never show technical errors in chat. Answer from local knowledge /
          // Wikipedia / TheSportsDB if possible; otherwise one clean line.
          if (fetchedMatchText) {
            await push([warlordMsg("warlord", fetchedMatchText,
              { sources: [{ title: "TheSportsDB", url: "https://www.thesportsdb.com" }] })], base);
          } else if (!(await freeAnswer(text, base, {}, true))) {
            await push([warlordMsg("warlord",
              "I couldn't reach my AI connection from inside this preview. This connection works on the live website version.")], base);
          }
        }
        return;
      }
      await freeAnswer(text, base);
    } catch (e: any) {
      await push([warlordMsg("warlord",
        "I couldn't reach the football source right now. You can still fill phases manually or search in Chrome:",
        { searches: [text] })], base);
    } finally { setBusy(false); setPhase(""); setStreaming(false); }
  };

  /* Plus-menu / empty-state actions. Team names are parsed from the next
     message the user sends (defaults Team A / Team B handled in handle()). */
  const startPending = (action: "fill" | "analyse") => {
    setPendingAction(action); setPlusOpen(false); setDrawer(false);
    const draftA = safeDraft?.teamA?.trim() || "";
    const draftB = safeDraft?.teamB?.trim() || "";
    if (draftA && draftB && !input.trim())
      setInput(action === "fill" ? `Fill all phases for ${draftA} vs ${draftB}` : `${draftA} vs ${draftB} analysis`);
    requestAnimationFrame(() => inputRef.current?.focus());
  };
  const newChat = () => {
    stopRef.current = true;
    setMessages([]); setActiveChatId(Math.random().toString(36).slice(2, 10));
    setPick(null); setLastFilled(null); setSavedAt(null); setInput("");
    setPendingAction(null); setDrawer(false); setPlusOpen(false); setPhase("");
    requestAnimationFrame(() => inputRef.current?.focus());
  };
  const openChat = (chat: WarlordChat) => {
    stopRef.current = true;
    setActiveChatId(chat.id);
    setMessages(sanitizeWarlordMessages(chat?.messages));
    setPick(null); setLastFilled(null); setSavedAt(null); setDrawer(false);
  };
  const deleteChat = (id: string) => {
    setChats((prev) => {
      const next = (Array.isArray(prev) ? prev : []).filter((c) => c.id !== id);
      try { localStorage.setItem("warlord_chats_v1", JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
    if (id === activeChatId) { setMessages([]); setActiveChatId(Math.random().toString(36).slice(2, 10)); }
  };
  const toggleSearchWeb = () => {
    setSearchWeb((prev) => {
      try { localStorage.setItem("warlord_search_web", prev ? "off" : "on"); } catch { /* ignore */ }
      return !prev;
    });
  };
  const copyMessage = (m: WarlordMessage) => {
    try {
      const ta = document.createElement("textarea");
      ta.value = m.text || ""; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      document.execCommand("copy"); ta.remove();
      setCopiedId(m.id); setTimeout(() => setCopiedId(""), 1600);
    } catch { setVoiceNote("Copy was blocked by the browser."); }
  };
  const speakMessage = (m: WarlordMessage) => {
    try {
      const synth = window.speechSynthesis;
      if (!synth) { setVoiceNote("Read-aloud isn't available in this browser."); return; }
      if (speakingId === m.id) { synth.cancel(); setSpeakingId(""); return; }
      synth.cancel();
      const utter = new SpeechSynthesisUtterance((m.text || "").slice(0, 1200));
      utter.onend = () => setSpeakingId("");
      utter.onerror = () => setSpeakingId("");
      setSpeakingId(m.id); synth.speak(utter);
    } catch { setSpeakingId(""); }
  };
  const startVoice = () => {
    const Recognition = (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    if (typeof Recognition !== "function") {
      setVoiceNote("Voice input isn't available in this browser — type instead.");
      inputRef.current?.focus();
      return;
    }
    try {
      const rec = new (Recognition as new () => {
        lang: string; interimResults: boolean;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onend: (() => void) | null; onerror: (() => void) | null; start: () => void;
      })();
      rec.lang = navigator.language || "en-US";
      rec.interimResults = false;
      rec.onresult = (e) => {
        const transcript = e.results?.[0]?.[0]?.transcript || "";
        if (transcript) setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      };
      rec.onend = () => setListening(false);
      rec.onerror = () => { setListening(false); setVoiceNote("Voice input stopped — type instead."); };
      setVoiceNote(""); setListening(true); rec.start();
    } catch { setListening(false); setVoiceNote("Voice input couldn't start — type instead."); }
  };

  const choosePick = async (team: SourceTeam) => {
    if (!pick || busy) return;
    const overrides = { ...pick.overrides, [pick.side]: team };
    const teamA = pick.aName?.trim() || "Team A";
    const teamB = pick.bName?.trim() || "Team B";
    const { action } = pick;
    setPick(null); setBusy(true);
    try {
      if (action === "team") {
        const bundle = await fetchTeamBundle(team);
        await push([warlordMsg("warlord", bundleLines(bundle),
          { sources: [{ title: "TheSportsDB", url: "https://www.thesportsdb.com" }] })], safeMessages);
      } else if (action === "fill") await runFill(teamA, teamB, safeMessages, overrides);
      else if (geminiMode) {
        const { data, pick: need } = await fetchMatchData(teamA, teamB, overrides);
        if (need) { setPick({ ...need, aName: teamA, bName: teamB, action, overrides }); return; }
        const res = await callGemini(safeKey, safeModel,
          `Analyse ${teamA} vs ${teamB} using the framework.${draftContext()}\n\nAttached source data:\n${data!.text}`, safeMessages);
        await push([warlordMsg("warlord", res.text,
          { sources: res.sources?.length ? res.sources : undefined })], safeMessages);
      } else await freeAnswer(`${teamA} vs ${teamB} analysis`, safeMessages, overrides);
    } catch (e: any) {
      if (!(await freeAnswer(`${teamA} vs ${teamB} analysis`, safeMessages, overrides, true)))
        await push([warlordMsg("warlord",
          "I couldn't reach my AI connection from inside this preview. This connection works on the live website version.")], safeMessages);
    } finally { setBusy(false); setPhase(""); setStreaming(false); }
  };

  return (
    <section className="flex h-[calc(100dvh-var(--safe-area-inset-top))] flex-col bg-white text-neutral-900">
      {/* Header: hamburger · Warlord AI pill · new chat */}
      <header className="flex shrink-0 items-center gap-1 px-2 py-2">
        <button onClick={() => setDrawer(true)} aria-label="Open chat history menu"
          className="flex h-10 w-10 items-center justify-center rounded-full text-neutral-700 hover:bg-neutral-100">
          <Menu size={21} strokeWidth={1.8} />
        </button>
        <div className="flex min-w-0 flex-1 justify-center">
          <span className="inline-flex max-w-full items-center gap-1.5 rounded-full px-3 py-1.5 hover:bg-neutral-100">
            <h1 className="truncate text-[17px] font-semibold">Warlord AI</h1>
            <ChevronDown size={16} className="shrink-0 text-neutral-400" />
            <span className="shrink-0 text-[12px] font-medium text-neutral-400">
              {geminiMode ? safeModel : "Free"}
            </span>
          </span>
        </div>
        <button onClick={newChat} aria-label="New chat"
          className="flex h-10 w-10 items-center justify-center rounded-full text-neutral-700 hover:bg-neutral-100">
          <PenLine size={20} strokeWidth={1.8} />
        </button>
      </header>

      {/* Drawer: back, new chat, saved chats, settings */}
      {drawer && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/30 pt-[max(0rem,var(--safe-area-inset-top))]"
          onClick={() => setDrawer(false)}>
          <div className="flex min-h-full">
            <div className="flex w-[300px] max-w-[85vw] flex-col bg-[#f9f9f9] px-3 pb-6 pt-3 text-neutral-900 shadow-xl"
              onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 px-1 font-semibold">
                  <span className="w-mark h-7 w-7 rounded-full text-[13px]">W</span> Warlord AI
                </span>
                <button onClick={() => setDrawer(false)} aria-label="Close menu"
                  className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-neutral-200">
                  <X size={19} />
                </button>
              </div>
              <button onClick={onBack}
                className="mt-3 flex items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left text-[15px] hover:bg-neutral-200/70">
                <ArrowLeft size={18} /> Back to Home
              </button>
              <button onClick={newChat}
                className="flex items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left text-[15px] hover:bg-neutral-200/70">
                <PenLine size={18} /> New chat
              </button>
              <p className="mt-4 px-2.5 text-[12px] font-semibold uppercase tracking-wide text-neutral-400">Chats</p>
              <div className="mt-1 min-h-0 flex-1 overflow-y-auto">
                {(Array.isArray(chats) ? chats : []).length === 0 && (
                  <p className="px-2.5 py-2 text-sm text-neutral-400">No saved chats yet.</p>
                )}
                {(Array.isArray(chats) ? chats : []).map((chat) => (
                  <div key={chat.id}
                    className={`group flex items-center gap-1 rounded-xl pr-1 ${chat.id === activeChatId ? "bg-neutral-200/80" : "hover:bg-neutral-200/70"}`}>
                    <button onClick={() => openChat(chat)}
                      className="min-w-0 flex-1 truncate px-2.5 py-2.5 text-left text-[15px]">
                      {chat.title || "Chat"}
                    </button>
                    <button onClick={() => deleteChat(chat.id)} aria-label="Delete chat"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-neutral-400 hover:text-red-600">
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
              <button onClick={() => { setDrawer(false); onGoSettings(); }}
                className="mt-3 flex items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left text-[15px] hover:bg-neutral-200/70">
                <Settings size={18} /> {geminiMode ? "Warlord settings" : "Connect Warlord AI"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Messages */}
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto" aria-live="polite">
        <div className="mx-auto w-full max-w-[720px] px-4 pb-6">
        {safeMessages.length === 0 && !busy && (
          <div className="pt-[8vh]">
            <h2 className="text-center text-[clamp(1.5rem,6vw,2rem)] font-medium tracking-tight">
              What can I help with?
            </h2>
            <div className="mx-auto mt-7 max-w-[520px] divide-y divide-neutral-100">
              {([
                { icon: <Swords size={19} strokeWidth={1.7} />, label: "Fill all phases for a match", act: () => startPending("fill") },
                { icon: <Target size={19} strokeWidth={1.7} />, label: "Analyse a match", act: () => startPending("analyse") },
                { icon: <Trophy size={19} strokeWidth={1.7} />, label: "Today's fixtures", act: () => void handle("What matches are today?") },
                { icon: <BookOpen size={19} strokeWidth={1.7} />, label: "Explain xG and BTTS", act: () => void handle("Explain xG and BTTS") },
                { icon: <Calculator size={19} strokeWidth={1.7} />, label: "Try some maths — 15% of 200", act: () => void handle("What is 15% of 200?") },
              ]).map((row) => (
                <button key={row.label} onClick={row.act}
                  className="flex w-full items-center gap-3.5 py-3.5 text-left text-[15px] text-neutral-700 hover:text-neutral-950">
                  <span className="shrink-0 text-neutral-400">{row.icon}</span>
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{row.label}</span>
                </button>
              ))}
            </div>
            {!geminiMode && (
              <p className="mx-auto mt-6 max-w-[520px] text-center text-[13px] text-neutral-400">
                Free mode — sources + engine, no key needed.{" "}
                <button onClick={onGoSettings} className="font-medium text-[#2563eb]">Connect Gemini in Settings</button>
                {" "}for full answers.
              </p>
            )}
          </div>
        )}
        <div className="space-y-5 pt-2">
        {safeMessages.map((m) => (
          <div key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`whitespace-pre-wrap text-[15.5px] leading-relaxed [overflow-wrap:anywhere] ${
              m.role === "user"
                ? "max-w-[85%] rounded-[24px] bg-[#f4f4f4] px-4 py-2.5"
                : "min-w-0 flex-1"}`}>
              {/* A Connect prompt saved in old chat history must not reappear
                  once a key is saved. */}
              {m.connectSettings && geminiMode
                ? "I'm connected now — ask me again and I'll answer fully."
                : m.text || (streaming ? "…" : "")}
              {m.searches && m.searches.length > 0 && (
                <span className="mt-3 flex flex-wrap gap-1.5">
                  {m.searches.map((q) => (
                    <a key={q} href={googleSearchUrl(q)} target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-[13px] font-medium [overflow-wrap:anywhere]">
                      <Search size={13} className="shrink-0 text-neutral-400" /> Search in Chrome 🔍 {q}
                    </a>
                  ))}
                </span>
              )}
              {m.sources && m.sources.length > 0 && (
                <span className="mt-3 flex flex-wrap gap-1.5">
                  {m.sources.map((s, i) => (
                    <a key={`${s.url}-${i}`} href={s.url} target="_blank" rel="noopener noreferrer"
                      className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-[#f4f4f4] px-3 py-1.5 text-[13px] text-neutral-600 [overflow-wrap:anywhere]">
                      <Globe size={13} className="shrink-0" /> {s.title || "Source"}
                    </a>
                  ))}
                </span>
              )}
              {m.connectSettings && !geminiMode && (
                <span className="mt-3 block">
                  <button onClick={onGoSettings}
                    className="rounded-full bg-[#2563eb] px-4 py-2 text-sm font-semibold text-white">
                    Connect in Settings
                  </button>
                </span>
              )}
              {m.filled && filledAnalysis && (
                <span className="mt-3.5 flex flex-wrap gap-2">
                  <button onClick={() => onOpenAnalysis(filledAnalysis)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white">
                    <BookOpen size={15} /> Open This Analysis
                  </button>
                  <button onClick={() => { const s = onSaveAnalysis(filledAnalysis); setLastFilled(s); setSavedAt(s.savedAt ?? Date.now()); }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 px-4 py-2.5 text-sm font-semibold">
                    <Save size={15} /> {savedAt ? `Saved ✓ ${fmtTime(savedAt)}` : "Save Analysis"}
                  </button>
                </span>
              )}
              {m.role === "warlord" && m.text && (
                <span className="mt-2 flex items-center gap-0.5 text-neutral-400">
                  <button onClick={() => copyMessage(m)} aria-label="Copy answer"
                    className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-neutral-100">
                    {copiedId === m.id ? <Check size={15} /> : <Copy size={15} />}
                  </button>
                  <button onClick={() => setLiked((p) => ({ ...p, [m.id]: "up" }))} aria-label="Good answer"
                    className={`flex h-8 w-8 items-center justify-center rounded-lg hover:bg-neutral-100 ${liked[m.id] === "up" ? "text-neutral-900" : ""}`}>
                    <ThumbsUp size={15} />
                  </button>
                  <button onClick={() => setLiked((p) => ({ ...p, [m.id]: "down" }))} aria-label="Bad answer"
                    className={`flex h-8 w-8 items-center justify-center rounded-lg hover:bg-neutral-100 ${liked[m.id] === "down" ? "text-neutral-900" : ""}`}>
                    <ThumbsDown size={15} />
                  </button>
                  <button onClick={() => speakMessage(m)} aria-label="Read answer aloud"
                    className={`flex h-8 w-8 items-center justify-center rounded-lg hover:bg-neutral-100 ${speakingId === m.id ? "text-[#2563eb]" : ""}`}>
                    <Volume2 size={15} />
                  </button>
                </span>
              )}
            </div>
          </div>
        ))}
        {pick && (
          <div className="rounded-2xl border border-neutral-200 p-3.5">
            <p className="text-[15px] font-semibold">Which "{pick.query}" did you mean?</p>
            <div className="mt-2 space-y-1.5">
              {pick.candidates.map((t, i) => (
                <button key={`${t.idTeam || t.strTeam}-${i}`} onClick={() => void choosePick(t)} disabled={busy}
                  className="block w-full rounded-xl bg-[#f4f4f4] px-3.5 py-2.5 text-left text-[15px] font-medium disabled:opacity-50 [overflow-wrap:anywhere]">
                  {t.strTeam}{t.strLeague ? ` — ${t.strLeague}` : ""}{t.strCountry ? `, ${t.strCountry}` : ""} <span className="text-neutral-400">({t.source})</span>
                </button>
              ))}
            </div>
          </div>
        )}
        {(phase || (busy && !streaming)) && (
          <div className="flex items-center gap-2 text-[15px] text-neutral-400" role="status">
            <Globe size={16} className="animate-pulse" />
            <span>{phase || "Thinking"}…</span>
          </div>
        )}
        </div>
        </div>
      </div>

      {/* Composer */}
      <div className="shrink-0 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="relative mx-auto w-full max-w-[720px]">
          {plusOpen && (
            <div className="absolute bottom-full left-0 z-10 mb-2 w-[280px] max-w-[85vw] rounded-2xl border border-neutral-200 bg-white p-1.5 shadow-[0_12px_40px_rgba(0,0,0,.16)]">
              <button onClick={() => startPending("fill")}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] hover:bg-neutral-100">
                <Swords size={18} className="shrink-0 text-neutral-500" /> Fill all phases for a match
              </button>
              <button onClick={() => startPending("analyse")}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] hover:bg-neutral-100">
                <Target size={18} className="shrink-0 text-neutral-500" /> Analyse a match
              </button>
              <button onClick={() => { setPlusOpen(false); void handle("What matches are today?"); }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] hover:bg-neutral-100">
                <Trophy size={18} className="shrink-0 text-neutral-500" /> Today's fixtures
              </button>
              <button onClick={toggleSearchWeb} aria-pressed={searchWeb}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] hover:bg-neutral-100">
                <Globe size={18} className="shrink-0 text-neutral-500" />
                <span className="flex-1">Search the web</span>
                {searchWeb && <Check size={17} className="text-[#2563eb]" />}
              </button>
            </div>
          )}
          {pendingAction && (
            <div className="mb-2 flex items-center gap-2 px-1 text-[13px] font-medium text-[#2563eb]">
              <span>{pendingAction === "fill" ? "Fill all phases — type both teams" : "Analyse — type both teams"}</span>
              <button onClick={() => setPendingAction(null)} aria-label="Cancel"
                className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-neutral-100">
                <X size={14} />
              </button>
            </div>
          )}
          {voiceNote && <p className="mb-2 px-1 text-[13px] text-neutral-500" role="status">{voiceNote}</p>}
          <div className={`flex items-end gap-1 bg-[#f4f4f4] p-1.5 ${expanded ? "rounded-[26px]" : "rounded-full"}`}>
            <button onClick={() => setPlusOpen((p) => !p)} aria-label="More actions" aria-expanded={plusOpen}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-neutral-700 hover:bg-neutral-200">
              <Plus size={22} strokeWidth={1.8} />
            </button>
            <textarea ref={inputRef} rows={1} value={input} aria-label="Ask Warlord AI"
              placeholder={pendingAction ? "Arsenal vs Chelsea"
                : safeMessages.length > 0 ? "Reply to Warlord AI" : "Ask Warlord AI"}
              className="max-h-40 min-w-0 flex-1 resize-none bg-transparent px-1.5 py-2 text-[16px] outline-none placeholder:text-neutral-400"
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void handle(input); } }} />
            {busy || streaming ? (
              <button onClick={() => { stopRef.current = true; }} aria-label="Stop"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-white">
                <Square size={15} fill="currentColor" />
              </button>
            ) : input.trim() ? (
              <button onClick={() => void handle(input)} aria-label="Send message"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#2563eb] text-white">
                <ArrowUp size={20} strokeWidth={2.2} />
              </button>
            ) : (
              <>
                <button onClick={startVoice} aria-label="Voice input"
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-neutral-200 ${listening ? "text-[#2563eb]" : "text-neutral-700"}`}>
                  <Mic size={20} strokeWidth={1.8} />
                </button>
                <button onClick={startVoice} aria-label="Voice mode"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#2563eb] text-white">
                  <AudioLines size={19} strokeWidth={1.9} />
                </button>
              </>
            )}
          </div>
          <p className="mt-1.5 text-center text-[11px] leading-none text-neutral-400">
            Warlord can make mistakes.
          </p>
        </div>
      </div>
    </section>
  );
}
