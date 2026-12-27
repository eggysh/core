#!/usr/bin/env node
/**
 * Copyright (c) 2026 Eggy
 * @author Muhammad Rendra <https://github.com/mnrendra>
 * @license MIT
 */
import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export function resolveSafeCompiledTestTargets(rawArgs, defaultPatterns, outDir = ".test-build") {
  const userFilters = [];
  const forwardedNodeTestFlags = [];
  let afterDoubleDash = false;

  for (let i = 0; i < rawArgs.length; i += 1) {
    const arg = String(rawArgs[i] ?? "");
    if (!afterDoubleDash && arg === "--") {
      afterDoubleDash = true;
      continue;
    }
    if (!afterDoubleDash && arg === "--default" && i + 1 < rawArgs.length) {
      i += 1;
      continue;
    }
    if (!afterDoubleDash && (arg === "--project" || arg === "--out-dir") && i + 1 < rawArgs.length) {
      i += 1;
      continue;
    }
    if (!afterDoubleDash && arg === "--emit-override") {
      continue;
    }
    if (arg.trim().length === 0) {
      throw new Error("Refusing empty test target argument (prevents node --test empty-path scan).");
    }
    if (arg.startsWith("-")) {
      forwardedNodeTestFlags.push(arg);
      continue;
    }
    const cleanRel = isAbsolute(arg) ? relative(ROOT_DIR, arg) : arg.replace(/^\.\//, "");
    const normalizedRel = cleanRel.split("\\").join("/");
    if (
      !normalizedRel ||
      normalizedRel === ".." ||
      normalizedRel.startsWith("../") ||
      normalizedRel.includes("/../")
    ) {
      throw new Error(`Test target '${arg}' resolves outside repository root.`);
    }
    const mapped = normalizedRel.startsWith(`${outDir}/`)
      ? normalizedRel
      : `${outDir}/${normalizedRel.replace(/\.(?:[cm]?ts|tsx)$/i, ".js")}`;
    userFilters.push(mapped);
  }

  const targets = userFilters.length > 0 ? userFilters : defaultPatterns;
  if (!Array.isArray(targets) || targets.length === 0) {
    throw new Error("No compiled test targets configured.");
  }
  return { targets, forwardedNodeTestFlags };
}

function parseRunnerOptions(argv) {
  let project = "tsconfig.test.json";
  let outDir = ".test-build";
  let emitOverride = false;
  const defaults = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--") break;
    if (arg === "--project" && argv[i + 1]) {
      project = argv[i + 1];
      i += 1;
    } else if (arg === "--out-dir" && argv[i + 1]) {
      outDir = argv[i + 1];
      i += 1;
    } else if (arg === "--emit-override") {
      emitOverride = true;
    } else if (arg === "--default" && argv[i + 1]) {
      defaults.push(argv[i + 1]);
      i += 1;
    }
  }
  return { project, outDir, emitOverride, defaults };
}

function main() {
  const argv = process.argv.slice(2);
  const { project, outDir, emitOverride, defaults } = parseRunnerOptions(argv);
  const outDirFull = resolve(ROOT_DIR, outDir);
  const relOut = relative(ROOT_DIR, outDirFull);
  if (!relOut || relOut.startsWith("..") || relOut.includes(`..${sep}`)) {
    throw new Error(`Unsafe --out-dir '${outDir}'.`);
  }

  const { targets, forwardedNodeTestFlags } = resolveSafeCompiledTestTargets(argv, defaults, outDir);
  const tscBin = join(
    ROOT_DIR,
    "node_modules",
    ".bin",
    process.platform === "win32" ? "tsc.cmd" : "tsc"
  );
  const tscArgs = ["-p", project, ...(emitOverride ? ["--noEmit", "false", "--outDir", outDir] : [])];

  rmSync(outDirFull, { recursive: true, force: true });
  try {
    execFileSync(tscBin, tscArgs, { cwd: ROOT_DIR, stdio: "inherit" });
    execFileSync(process.execPath, ["--test", ...forwardedNodeTestFlags, ...targets], {
      cwd: ROOT_DIR,
      stdio: "inherit",
      env: { ...process.env, NODE_ENV: process.env.NODE_ENV || "test" },
    });
  } finally {
    rmSync(outDirFull, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main();
}
