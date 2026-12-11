/**
 * The web load panel's pure half (#2911): turn what the user typed into the
 * shared `--load` engine's {@link LoadOptions}, and lay a {@link LoadSummary}
 * out as table rows. Nothing here touches the connection — running the engine
 * is `lib/loadTest.ts` — so every rule is testable with plain values.
 *
 * The options are built through the engine's own `resolveLoadStages` and
 * `resolveLoadOptions`, so a web run means exactly what the same settings
 * mean on the CLI (defaults, a stepped run's concurrency, a staircase's
 * levels). The form only offers combinations those resolvers accept — a
 * stepped run hides duration, requests and warm-up — so the messages users
 * see are this module's own, worded for the form rather than for CLI flags.
 */
import type { JsonValue } from "@inspector/core/mcp/index.js";
import { checkLoadTemplate } from "@inspector/core/cli/handlers/load-template.js";
import {
  validateLoadScenario,
  type LoadScenario,
} from "@inspector/core/cli/handlers/load-scenario.js";
import {
  resolveLoadStages,
  type LoadStepBy,
} from "@inspector/core/cli/handlers/load-stages.js";
import {
  resolveLoadOptions,
  type LoadLatency,
  type LoadOptions,
  type LoadOutcomeSummary,
  type LoadSummary,
} from "@inspector/core/cli/handlers/load-test.js";

/** Load the selected tool with the form's arguments, or a pasted scenario. */
export type LoadTestTarget = "tool" | "scenario";

/**
 * The form's raw values. Number fields hold what Mantine's `NumberInput`
 * reports — a number, or `""` when the field is empty — so "not set" is
 * representable without a sentinel.
 */
export interface LoadTestFormValues {
  target: LoadTestTarget;
  /** Scenario JSON: an array of steps, or `{ "steps": [...] }`. */
  scenarioText: string;
  concurrency: number | string;
  durationSec: number | string;
  requests: number | string;
  rate: number | string;
  warmupSec: number | string;
  /** Comma-separated stage levels; empty for one ordinary window. */
  steps: string;
  stepBy: LoadStepBy;
  stepDurationSec: number | string;
}

export const DEFAULT_LOAD_TEST_FORM: LoadTestFormValues = {
  target: "tool",
  scenarioText: "",
  concurrency: 10,
  durationSec: 10,
  requests: "",
  rate: "",
  warmupSec: "",
  steps: "",
  stepBy: "concurrency",
  stepDurationSec: 10,
};

/** How often the panel asks the engine for a progress report. */
export const LOAD_TEST_PROGRESS_MS = 1000;

/** One run, ready for the engine: what to call and how hard. */
export interface LoadTestRequest {
  /** Set for a tool run; a scenario names its own targets. */
  toolName?: string;
  /** The tool's arguments, from the Tools form. */
  toolArgs?: Record<string, JsonValue>;
  options: LoadOptions;
}

export type LoadTestBuildResult =
  | { ok: true; request: LoadTestRequest }
  | { ok: false; error: string };

/** The selected tool and the arguments its form currently holds. */
export interface LoadTestTool {
  name: string;
  args: Record<string, unknown>;
  /**
   * Whether the Tools form could send `args` as they stand: no required
   * argument missing, no field holding text it cannot turn into a value. The
   * panel opens either way, so a scenario run is never blocked by the form,
   * and a tool run is refused while this is false.
   */
  argsReady: boolean;
}

/** Whether the form describes a stepped run (one stage per level). */
export function isSteppedLoad(values: LoadTestFormValues): boolean {
  return values.steps.trim() !== "";
}

/**
 * Read an optional positive number field. `undefined` when empty; throws a
 * form-worded message when the value is not a positive (whole, if asked)
 * number.
 */
function optionalPositive(
  value: number | string,
  label: string,
  whole = false,
): number | undefined {
  if (value === "") return undefined;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0 || (whole && !Number.isInteger(n))) {
    throw new Error(
      `${label}要填大于 0 的${whole ? "整数" : "数"}。`,
    );
  }
  return n;
}

/** Parse the comma-separated stage levels. */
function parseSteps(text: string, stepBy: LoadStepBy): number[] {
  const levels = text.split(",").map((part) => {
    const trimmed = part.trim();
    return trimmed === "" ? NaN : Number(trimmed);
  });
  if (levels.some((n) => !Number.isFinite(n) || n <= 0)) {
    throw new Error(
      "档位用逗号分开，填大于 0 的数，例如 5,10,20。",
    );
  }
  if (stepBy === "concurrency" && levels.some((n) => !Number.isInteger(n))) {
    throw new Error("按并发分档时，档位必须是整数。");
  }
  return levels;
}

/** Parse the pasted scenario, prefixing the engine's message for the form. */
function parseScenario(text: string): LoadScenario {
  if (text.trim() === "") {
    throw new Error("先贴一个场景：步骤组成的数组。");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    throw new Error(`场景不是合法的 JSON：${(err as Error).message}`, {
      cause: err,
    });
  }
  try {
    return validateLoadScenario(parsed);
  } catch (err) {
    throw new Error(`场景：${(err as Error).message}`, { cause: err });
  }
}

/**
 * Build the engine request from the form, or say what is wrong with it.
 * `tool` is the Tools screen's selection; a tool run without one is refused.
 */
export function buildLoadTestRequest(
  values: LoadTestFormValues,
  tool: LoadTestTool | undefined,
): LoadTestBuildResult {
  try {
    const scenario =
      values.target === "scenario"
        ? parseScenario(values.scenarioText)
        : undefined;
    if (scenario === undefined) {
      if (tool === undefined) {
        throw new Error("先选一个工具再压测，或者贴一个场景。");
      }
      if (!tool.argsReady) {
        throw new Error(
          "先把工具必填的参数填好，表单发不出去的字段也改掉，再开始压测。",
        );
      }
      // The same placeholder check both CLIs make before a run: the engine's
      // template compiler assumes it has passed (a reversed `{{rand:9-1}}`).
      checkLoadTemplate(tool.args, "工具参数");
    }
    const stepped = isSteppedLoad(values);
    // Only the knobs the run uses are read: a value in a field the stages
    // override (and the form hides or disables) must not block the run.
    const concurrency =
      stepped && values.stepBy === "concurrency"
        ? undefined
        : optionalPositive(values.concurrency, "同时请求数", true);
    const rate =
      stepped && values.stepBy === "rate"
        ? undefined
        : optionalPositive(values.rate, "速度");
    let options: LoadOptions;
    if (stepped) {
      const stages = resolveLoadStages({
        steps: parseSteps(values.steps, values.stepBy),
        stepBy: values.stepBy,
        stepDurationSec: optionalPositive(
          values.stepDurationSec,
          "每档时长",
        ),
      });
      // The stages set the stepped level; the other knob is the form's own —
      // the worker pool when stepping the rate, the rate when stepping
      // concurrency.
      options = resolveLoadOptions({
        ...(values.stepBy === "rate" ? { concurrency } : { rate }),
        stages,
        scenario,
        progressSec: LOAD_TEST_PROGRESS_MS / 1000,
      });
    } else {
      options = resolveLoadOptions({
        concurrency,
        durationSec: optionalPositive(values.durationSec, "时长"),
        requests: optionalPositive(values.requests, "请求数", true),
        rate,
        warmupSec: optionalPositive(values.warmupSec, "预热"),
        scenario,
        progressSec: LOAD_TEST_PROGRESS_MS / 1000,
      });
    }
    return {
      ok: true,
      request:
        scenario !== undefined
          ? { options }
          : {
              toolName: tool!.name,
              // The Tools form's values are what a single Execute sends; the
              // same narrowing `onCallTool` applies at its own boundary.
              toolArgs: tool!.args as Record<string, JsonValue>,
              options,
            },
    };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}

/** One labelled figure in a summary table. */
export interface LoadFigure {
  label: string;
  value: string;
}

/** Milliseconds to one decimal place, with the unit. */
export function formatLoadMs(ms: number): string {
  return `${ms.toFixed(1)} 毫秒`;
}

/** A per-second figure to one decimal place. */
export function formatLoadRate(perSec: number): string {
  return `${perSec.toFixed(1)}/秒`;
}

/** An error rate (0..1) as a percentage. */
export function formatLoadPercent(rate: number): string {
  return `${(rate * 100).toFixed(2)}%`;
}

/** The headline figures of a run, in display order. */
export function loadOverviewFigures(summary: LoadSummary): LoadFigure[] {
  const figures: LoadFigure[] = [
    { label: "请求数", value: String(summary.requests) },
    { label: "成功", value: String(summary.ok) },
    { label: "工具报错", value: String(summary.toolErrors) },
    { label: "出错", value: String(summary.errors) },
    { label: "出错比例", value: formatLoadPercent(summary.errorRate) },
    { label: "每秒处理", value: formatLoadRate(summary.throughput) },
    { label: "每秒成功", value: formatLoadRate(summary.okThroughput) },
    {
      label: "已用时",
      value: `${(summary.elapsedMs / 1000).toFixed(1)} 秒`,
    },
    { label: "同时请求数", value: String(summary.concurrency) },
  ];
  if (summary.rate !== undefined) {
    figures.push({
      label: "目标速度",
      value: formatLoadRate(summary.rate),
    });
  }
  if (summary.achievedRate !== undefined) {
    figures.push({
      label: "实际速度",
      value: formatLoadRate(summary.achievedRate),
    });
  }
  if (summary.droppedSlots !== undefined) {
    figures.push({
      label: "丢掉的次数",
      value: String(summary.droppedSlots),
    });
  }
  return figures;
}

/** The latency columns every latency table shows, in order. */
export const LOAD_LATENCY_COLUMNS = [
  ["min", "最小"],
  ["mean", "平均"],
  ["p50", "p50"],
  ["p90", "p90"],
  ["p95", "p95"],
  ["p99", "p99"],
  ["p999", "p99.9"],
  ["max", "最大"],
] as const satisfies readonly (readonly [keyof LoadLatency, string])[];

/** One latency distribution's cells, or dashes when there is none. */
export function loadLatencyCells(latency: LoadLatency | null): string[] {
  return LOAD_LATENCY_COLUMNS.map(([key]) =>
    latency === null ? "—" : formatLoadMs(latency[key]),
  );
}

/** One row of the per-step or per-stage breakdown. */
export interface LoadBreakdownRow {
  key: string;
  label: string;
  requests: string;
  ok: string;
  failed: string;
  errorRate: string;
  throughput: string;
  p50: string;
  p99: string;
}

function breakdownRow(
  key: string,
  label: string,
  s: LoadOutcomeSummary,
): LoadBreakdownRow {
  return {
    key,
    label,
    requests: String(s.requests),
    ok: String(s.ok),
    failed: String(s.toolErrors + s.errors),
    errorRate: formatLoadPercent(s.errorRate),
    throughput: formatLoadRate(s.throughput),
    p50: s.latencyMs === null ? "—" : formatLoadMs(s.latencyMs.p50),
    p99: s.latencyMs === null ? "—" : formatLoadMs(s.latencyMs.p99),
  };
}

/** A scenario run's per-step rows; empty for a single-tool run. */
export function loadStepRows(summary: LoadSummary): LoadBreakdownRow[] {
  return (summary.steps ?? []).map((step) =>
    breakdownRow(`step-${step.name}`, step.name, step),
  );
}

/** A stepped run's per-stage rows, labelled with each stage's level. */
export function loadStageRows(summary: LoadSummary): LoadBreakdownRow[] {
  return (summary.stages ?? []).map((stage) =>
    breakdownRow(
      `stage-${stage.stage}`,
      `阶段 ${stage.stage}（${stage.stepBy === "concurrency" ? "同时请求数" : "速度"} ${stage.level}）`,
      stage,
    ),
  );
}

/** Thrown and tool-error messages by frequency, tagged with their kind. */
export interface LoadErrorTally {
  key: string;
  kind: "出错" | "工具报错";
  message: string;
  count: number;
}

export function loadErrorTallies(summary: LoadSummary): LoadErrorTally[] {
  return [
    ...summary.errorMessages.map(
      (e, i): LoadErrorTally => ({
        key: `error-${i}`,
        kind: "出错",
        ...e,
      }),
    ),
    ...summary.toolErrorMessages.map(
      (e, i): LoadErrorTally => ({
        key: `tool-error-${i}`,
        kind: "工具报错",
        ...e,
      }),
    ),
  ];
}
