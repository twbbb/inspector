import { describe, it, expect } from "vitest";
import { renderWithMantine, screen } from "../../../test/renderWithMantine";
import { ServerStatusIndicator } from "./ServerStatusIndicator";

describe("ServerStatusIndicator", () => {
  it("renders the connected label with latency", () => {
    renderWithMantine(
      <ServerStatusIndicator status="connected" latencyMs={120} showLabel />,
    );
    expect(screen.getByText("已连接（120ms）")).toBeInTheDocument();
  });

  it("renders just 'Connected' when latency is missing", () => {
    renderWithMantine(<ServerStatusIndicator status="connected" showLabel />);
    expect(screen.getByText("已连接")).toBeInTheDocument();
  });

  it("renders the connecting label", () => {
    renderWithMantine(<ServerStatusIndicator status="connecting" showLabel />);
    expect(screen.getByText("连接中…")).toBeInTheDocument();
  });

  it("renders the disconnected label", () => {
    renderWithMantine(
      <ServerStatusIndicator status="disconnected" showLabel />,
    );
    expect(screen.getByText("已断开")).toBeInTheDocument();
  });

  it("renders the error label with retry count", () => {
    renderWithMantine(
      <ServerStatusIndicator status="error" retryCount={3} showLabel />,
    );
    expect(screen.getByText("出错（3）")).toBeInTheDocument();
  });

  it("renders just 'Error' without a retry count", () => {
    renderWithMantine(<ServerStatusIndicator status="error" showLabel />);
    expect(screen.getByText("出错")).toBeInTheDocument();
  });

  it("renders 'Failed' with the error color when failed, overriding the disconnected status (#1682)", () => {
    const { container } = renderWithMantine(
      <ServerStatusIndicator status="disconnected" failed showLabel />,
    );
    expect(screen.getByText("失败")).toBeInTheDocument();
    expect(screen.queryByText("已断开")).not.toBeInTheDocument();
    // The dot uses the error color, not the disconnected grey.
    const dot = container.querySelector(".mantine-Paper-root");
    expect(dot?.getAttribute("style") ?? "").toContain(
      "inspector-status-error",
    );
  });

  it("does not show 'Failed' when the failed flag is unset (a deliberate disconnect)", () => {
    renderWithMantine(
      <ServerStatusIndicator status="disconnected" showLabel />,
    );
    expect(screen.getByText("已断开")).toBeInTheDocument();
    expect(screen.queryByText("失败")).not.toBeInTheDocument();
  });

  it("hides label and uses title when showLabel is false", () => {
    renderWithMantine(
      <ServerStatusIndicator
        status="connected"
        latencyMs={50}
        showLabel={false}
      />,
    );
    expect(screen.queryByText("已连接（50ms）")).not.toBeInTheDocument();
  });
});
