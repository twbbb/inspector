import { describe, expect, it } from "vitest";
import {
  renderWithMantine,
  screen,
  within,
} from "../../../test/renderWithMantine";
import { LoadTestSummary } from "./LoadTestSummary";
import {
  SCENARIO_SUMMARY,
  STAGED_SUMMARY,
  STOPPED_SUMMARY,
  TOOL_SUMMARY,
} from "./LoadTestSummary.fixtures";

describe("LoadTestSummary", () => {
  it("shows the overview, both latency rows, the warm-up and the errors", () => {
    renderWithMantine(<LoadTestSummary summary={TOOL_SUMMARY} />);
    const overview = within(screen.getByRole("table", { name: "总览" }));
    expect(overview.getByText("1987")).toBeInTheDocument();
    expect(overview.getByText("0.40%")).toBeInTheDocument();
    expect(overview.getByText("丢掉的次数")).toBeInTheDocument();
    const latency = within(screen.getByRole("table", { name: "延迟" }));
    expect(latency.getByText("p99.9")).toBeInTheDocument();
    expect(latency.getByText("14.6 毫秒")).toBeInTheDocument();
    expect(latency.getByText("3.1 毫秒")).toBeInTheDocument();
    expect(screen.getByText(/^预热：390 次调用/)).toBeInTheDocument();
    const errors = within(screen.getByRole("table", { name: "出错" }));
    expect(errors.getByText("Request timed out")).toBeInTheDocument();
    expect(errors.getByText("rate limited")).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "阶梯" })).toBeNull();
    expect(screen.queryByRole("table", { name: "阶段" })).toBeNull();
    expect(screen.queryByText("提前停了")).toBeNull();
  });

  it("adds a row per scenario step", () => {
    renderWithMantine(<LoadTestSummary summary={SCENARIO_SUMMARY} />);
    const steps = within(screen.getByRole("table", { name: "阶梯" }));
    expect(steps.getByText("档")).toBeInTheDocument();
    expect(steps.getByText("tools/call echo")).toBeInTheDocument();
    expect(steps.getAllByRole("row")).toHaveLength(3);
    expect(screen.queryByRole("table", { name: "出错" })).toBeNull();
  });

  it("adds a row per stage", () => {
    renderWithMantine(<LoadTestSummary summary={STAGED_SUMMARY} />);
    const stages = within(screen.getByRole("table", { name: "阶段" }));
    expect(stages.getByText("阶段")).toBeInTheDocument();
    expect(stages.getByText("阶段 3（同时请求数 8）")).toBeInTheDocument();
  });

  it("says a stopped run is partial, and dashes a latency with no calls", () => {
    renderWithMantine(<LoadTestSummary summary={STOPPED_SUMMARY} />);
    expect(screen.getByText("提前停了")).toBeInTheDocument();
    const latency = within(screen.getByRole("table", { name: "延迟" }));
    expect(latency.getAllByText("—")).toHaveLength(8);
  });

  it("shows the engine's warnings for any other early stop", () => {
    renderWithMantine(
      <LoadTestSummary
        summary={{
          ...STOPPED_SUMMARY,
          stoppedEarly: {
            reason: "consecutive_errors",
            detail: "50 calls in a row threw",
          },
        }}
      />,
    );
    expect(screen.queryByText("提前停了")).toBeNull();
    expect(
      screen.getByText(/stopped early \(consecutive_errors\)/),
    ).toBeInTheDocument();
  });
});
