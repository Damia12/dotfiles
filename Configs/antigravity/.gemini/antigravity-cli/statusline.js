#!/usr/bin/env node
"use strict";

const { execSync } = require("child_process");
const os = require("os");
const path = require("path");

// Paleta A (truecolor ANSI, bold para valores y gris tenue para separadores)
const C = {
  dir: [4, 209, 249],      // #04D1F9
  branch: [164, 140, 242], // #A48CF2
  dirty: [241, 108, 117],  // #F16C75
  model: [242, 101, 181],  // #F265B5
  effort: [247, 198, 127], // #F7C67F
  quota: [55, 244, 153],   // #37F499
  reset: [241, 252, 121],  // #F1FC79
  ctxPct: [55, 244, 153],  // #37F499
  tokens: [112, 129, 208], // #7081D0
  sep: [91, 92, 102],      // #5B5C66
};

const RESET = "\x1b[0m";
const paint = (rgb, text, bold = true) =>
  `\x1b[${bold ? "1;" : ""}38;2;${rgb[0]};${rgb[1]};${rgb[2]}m${text}${RESET}`;
const sep = (ch = " | ") => paint(C.sep, ch, false);

// Mismas carpetas protegidas que cwd-if-no-git.js
const PROTECTED_SEGMENTS = new Set([
  "desktop", "escritorio",
  "documents", "documentos",
  "downloads", "descargas",
  "pictures", "imagenes",
  "music", "musica",
  "videos",
  "onedrive",
  "proyectos", "projects",
]);

const DEFAULT_BUDGET = 40;
const ASSUMED_REST_OF_LINE = 60;

function abbreviatePath(rawPath, terminalWidth) {
  const homeDir = os.homedir();
  const useBackslash = rawPath.includes("\\") && !rawPath.includes("/");
  const slash = useBackslash ? "\\" : "/";
  let normalized = rawPath;
  if (rawPath.toLowerCase().startsWith(homeDir.toLowerCase())) {
    normalized = "~" + rawPath.slice(homeDir.length);
  }
  const parts = normalized.split(/[\\/]+/).filter(Boolean);
  const join = (arr) => {
    if (normalized.startsWith("~")) return arr.join(slash);
    if (normalized.startsWith("/")) return slash + arr.join(slash);
    return arr.join(slash);
  };

  const full = join(parts);
  const budget = typeof terminalWidth === "number"
    ? Math.max(20, terminalWidth - ASSUMED_REST_OF_LINE)
    : DEFAULT_BUDGET;

  if (full.length <= budget) return full;

  const abbr = parts.map((part, idx) => {
    if (idx === 0 || idx === parts.length - 1) return part;
    if (PROTECTED_SEGMENTS.has(part.toLowerCase())) return part;
    if (part.startsWith(".") && part.length > 1) return "." + (part[1] ?? "");
    return part[0];
  });
  return join(abbr);
}

function runGit(args, cwd) {
  try {
    return execSync(`git ${args}`, {
      cwd,
      timeout: 300,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return null;
  }
}

function buildLocation(data) {
  const cwd = data.workspace?.current_dir || data.cwd;
  if (!cwd) return null;

  const topLevel = runGit("rev-parse --show-toplevel", cwd);
  if (topLevel) {
    const repoName = path.basename(topLevel);
    const branch =
      runGit("symbolic-ref --short HEAD", cwd) ||
      runGit("rev-parse --short HEAD", cwd);
    const status = runGit("status --porcelain", cwd);
    const dirty = status && status.length > 0;

    let out = paint(C.dir, repoName);
    if (branch) {
      out += sep(":") + paint(C.branch, branch);
    }
    if (dirty) {
      out += paint(C.dirty, " *");
    }
    return out;
  }

  return paint(C.dir, abbreviatePath(cwd, data.terminal_width));
}

function pickGlyph(combined) {
  if (combined.includes("orchestrator")) return "⬡";
  if (combined.includes("neon")) return "◆";
  if (combined.includes("carbon")) return "◈";
  if (combined.includes("hydrogen")) return "◇";
  if (combined.includes("opus")) return "◆";
  if (combined.includes("sonnet")) return "☉";
  if (combined.includes("haiku")) return "◇";
  return "◈";
}

function buildIdentity(data) {
  const model = data.model;
  if (!model) return null;

  const rawName = model.display_name || model.id || "";
  if (!rawName) return null;

  const effort = model.effort || "";
  let cleanName = effort
    ? rawName.replace(/\s*\((?:low|medium|high|xhigh|extra|max)\)\s*$/i, "").trim()
    : rawName;
  cleanName = cleanName.replace(/^Gemini\s+(?:\d+(?:\.\d+)?\s+)?/i, "").trim();

  const combined = `${model.id || ""} ${model.display_name || ""}`.toLowerCase();
  const glyph = pickGlyph(combined);

  let out = paint(C.model, `${glyph} ${cleanName}`);
  if (effort) {
    out += sep(" · ") + paint(C.effort, effort);
  }
  return out;
}

function formatDuration(seconds) {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds <= 0) {
    return null;
  }
  const totalMin = Math.floor(seconds / 60);
  if (totalMin < 1) return "<1m";
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remH = hours % 24;
    return remH > 0 ? `${days}d ${remH}h` : `${days}d`;
  }
  if (hours > 0) return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  return `${mins}m`;
}

function buildQuotaSegments(data) {
  const quota = data.quota;
  if (!quota || typeof quota !== "object") return [];

  const modelStr = `${data.model?.id || ""} ${data.model?.display_name || ""}`.toLowerCase();
  const is3p = modelStr.includes("claude") || modelStr.includes("gpt");
  const bucket = is3p
    ? (quota["3p-5h"] || quota["gemini-5h"])
    : (quota["gemini-5h"] || quota["3p-5h"]);

  if (!bucket || typeof bucket.remaining_fraction !== "number") return [];

  const usedPct = Math.max(0, Math.min(100, Math.round((1 - bucket.remaining_fraction) * 100)));
  const out = [paint(C.quota, `${usedPct}%`)];

  let secs = bucket.reset_in_seconds;
  if (typeof secs !== "number" && bucket.reset_time) {
    secs = Math.floor((Date.parse(bucket.reset_time) - Date.now()) / 1000);
  }
  const resetStr = formatDuration(secs);
  if (resetStr) {
    out.push(paint(C.reset, resetStr));
  }
  return out;
}

function formatTokens(n) {
  if (typeof n !== "number" || !Number.isFinite(n) || n < 0) return "0";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return String(n);
}

function buildContextSegments(data) {
  const cw = data.context_window;
  if (!cw || typeof cw !== "object") return [];

  const out = [];
  if (typeof cw.used_percentage === "number") {
    out.push(paint(C.ctxPct, `${Math.round(cw.used_percentage)}%`));
  }

  const size = cw.context_window_size;
  if (typeof size === "number" && size > 0) {
    const u = cw.current_usage;
    const current = u
      ? (u.input_tokens || 0) +
        (u.cache_creation_input_tokens || 0) +
        (u.cache_read_input_tokens || 0)
      : 0;
    out.push(paint(C.tokens, formatTokens(current)) + sep(" / ") + paint(C.tokens, formatTokens(size)));
  }
  return out;
}

let input = "";
process.stdin.on("data", (chunk) => (input += chunk));
process.stdin.on("end", () => {
  let data;
  try {
    data = JSON.parse(input);
  } catch {
    process.exit(0);
  }

  const segments = [];
  const loc = buildLocation(data);
  if (loc) segments.push(loc);

  const id = buildIdentity(data);
  if (id) segments.push(id);

  segments.push(...buildQuotaSegments(data));
  segments.push(...buildContextSegments(data));

  if (segments.length > 0) {
    process.stdout.write(segments.join(sep(" | ")));
  }
});
