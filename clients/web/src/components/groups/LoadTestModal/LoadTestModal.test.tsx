import { describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import {
  act,
  renderWithMantine,
  screen,
  waitFor,
} from "../../../test/renderWithMantine";
import type {
  LoadProgress,
  LoadSummary,
} from "@inspector/core/cli/handlers/load-test.js";
import type { LoadTestHooks, RunLoadTest } from "../../../lib/loadTest";
import type { LoadTestRequest } from "../../../utils/loadTest";
import { LoadTestModal } from "./LoadTestModal";
import { TOOL_SUMMARY } from "../LoadTestSummary/LoadTestSummary.fixtures";

const TOOL = { name: "echo", args: { message: "hi" }, argsReady: true };

/** A run the test settles by hand, recording what it was given. */
function deferredRun() {
  const calls: { request: LoadTestRequest; hooks: LoadTestHooks }[] = [];
  let resolve!: (summary: LoadSummary) => void;
  let reject!: (err: unknown) => void;
  const onRun = vi.fn<RunLoadTest>((request, hooks) => {
    calls.push({ request, hooks });
    return new Promise<LoadSummary>((res, rej) => {
      resolve = res;
      reject = rej;
    });
  });
  return {
    onRun,
    calls,
    resolve: (s: LoadSummary) => resolve(s),
    reject: (e: unknown) => reject(e),
  };
}

const PROGRESS: LoadProgress = {
  phase: "run",
  elapsedMs: 2000,
  requests: 40,
  ok: 40,
  failed: 0,
  throughput: 20,
  latencyMs: { p50: 3, p99: 9 },
};

describe("LoadTestModal", () => {
  it("renders nothing while closed", () => {
    renderWithMantine(
      <LoadTestModal
        opened={false}
        tool={TOOL}
        onRun={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(screen.queryByRole("button", { name: "开始" })).toBeNull();
  });

  it("runs the selected tool, shows progress, then the summary", async () => {
    const user = userEvent.setup();
    const run = deferredRun();
    renderWithMantine(
      <LoadTestModal opened tool={TOOL} onRun={run.onRun} onClose={vi.fn()} />,
    );
    expect(screen.getByText("工具：echo")).toBeInTheDocument();
    expect(screen.getByText(/同一个引擎/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "开始" }));
    expect(run.calls[0]!.request).toMatchObject({
      toolName: "echo",
      toolArgs: { message: "hi" },
      options: { concurrency: 10, durationMs: 10_000 },
    });
    expect(screen.getByText("正在开始…")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "并发" })).toBeDisabled();
    act(() => run.calls[0]!.hooks.onProgress(PROGRESS));
    expect(
      screen.getByText(/40 calls \(40 ok, 0 failed\)/),
    ).toBeInTheDocument();
    await act(async () => run.resolve(TOOL_SUMMARY));
    expect(
      await screen.findByRole("table", { name: "总览" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "开始" })).toBeEnabled();
  });

  it("stops a run on Stop", async () => {
    const user = userEvent.setup();
    const run = deferredRun();
    renderWithMantine(
      <LoadTestModal opened tool={TOOL} onRun={run.onRun} onClose={vi.fn()} />,
    );
    await user.click(screen.getByRole("button", { name: "开始" }));
    const { signal } = run.calls[0]!.hooks;
    expect(signal.aborted).toBe(false);
    await user.click(screen.getByRole("button", { name: "停止" }));
    expect(signal.aborted).toBe(true);
  });

  it("stops a run still going when the modal closes", async () => {
    const user = userEvent.setup();
    const run = deferredRun();
    const { rerender } = renderWithMantine(
      <LoadTestModal opened tool={TOOL} onRun={run.onRun} onClose={vi.fn()} />,
    );
    await user.click(screen.getByRole("button", { name: "开始" }));
    rerender(
      <LoadTestModal
        opened={false}
        tool={TOOL}
        onRun={run.onRun}
        onClose={vi.fn()}
      />,
    );
    await waitFor(() => expect(run.calls[0]!.hooks.signal.aborted).toBe(true));
  });

  it("reports a run that failed", async () => {
    const user = userEvent.setup();
    const run = deferredRun();
    renderWithMantine(
      <LoadTestModal opened tool={TOOL} onRun={run.onRun} onClose={vi.fn()} />,
    );
    await user.click(screen.getByRole("button", { name: "开始" }));
    await act(async () => run.reject(new Error("Tool 'echo' not found")));
    expect(screen.getByText("Tool 'echo' not found")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "开始" }));
    await act(async () => run.reject("plain"));
    expect(screen.getByText("plain")).toBeInTheDocument();
  });

  it("offers only a scenario without a tool, and explains an invalid one", async () => {
    const user = userEvent.setup();
    const run = deferredRun();
    renderWithMantine(
      <LoadTestModal opened onRun={run.onRun} onClose={vi.fn()} />,
    );
    expect(screen.getByRole("radio", { name: "工具" })).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent(/先贴一个场景/);
    expect(screen.getByRole("button", { name: "开始" })).toBeDisabled();
    const input = screen.getByRole("textbox", { name: /场景/ });
    await user.click(input);
    await user.paste('[{"method":"tools/call","tool":"echo"}]');
    expect(screen.queryByRole("alert")).toBeNull();
    await user.click(screen.getByRole("button", { name: "开始" }));
    expect(run.calls[0]!.request.options.scenario?.steps).toHaveLength(1);
  });

  it("switches between a tool and a scenario", async () => {
    const user = userEvent.setup();
    renderWithMantine(
      <LoadTestModal opened tool={TOOL} onRun={vi.fn()} onClose={vi.fn()} />,
    );
    await user.click(screen.getByText("场景"));
    expect(
      screen.getByRole("textbox", { name: /场景/ }),
    ).toBeInTheDocument();
  });

  it("swaps the window fields for the step fields", async () => {
    const user = userEvent.setup();
    const run = deferredRun();
    renderWithMantine(
      <LoadTestModal opened tool={TOOL} onRun={run.onRun} onClose={vi.fn()} />,
    );
    await user.type(screen.getByLabelText("请求数"), "5");
    await user.type(screen.getByLabelText("预热（秒）"), "1");
    await user.clear(screen.getByLabelText("时长（秒）"));
    await user.type(screen.getByLabelText("速率（次/秒）"), "4");
    await user.type(screen.getByLabelText("阶梯"), "2,4");
    expect(screen.queryByLabelText("时长（秒）")).toBeNull();
    expect(screen.getByRole("textbox", { name: "并发" })).toBeDisabled();
    await user.clear(screen.getByLabelText("每档时长（秒）"));
    await user.type(screen.getByLabelText("每档时长（秒）"), "3");
    await user.click(screen.getByText("速率"));
    expect(screen.queryByLabelText("速率（次/秒）")).toBeNull();
    await user.clear(screen.getByRole("textbox", { name: "并发" }));
    await user.type(screen.getByRole("textbox", { name: "并发" }), "6");
    await user.click(screen.getByRole("button", { name: "开始" }));
    expect(run.calls[0]!.request.options).toMatchObject({
      concurrency: 6,
      stages: { by: "rate", levels: [2, 4], stageMs: 3000 },
    });
  });
});
