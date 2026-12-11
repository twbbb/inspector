import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import type { RemoteSessionSummary } from "@inspector/core/mcp/remote/index.js";
import { renderWithMantine, screen } from "../../../test/renderWithMantine";
import {
  ActiveSessionsModal,
  type ActiveSessionsModalProps,
} from "./ActiveSessionsModal";

const NOW = Date.parse("2026-03-01T01:00:00.000Z");

const attached: RemoteSessionSummary = {
  sessionId: "sess-attached",
  serverName: "Everything",
  transport: "stdio",
  createdAt: "2026-03-01T00:30:00.000Z",
  consumerAttached: true,
  lastConsumerSeenAt: "2026-03-01T01:00:00.000Z",
  queuedEvents: 0,
  transportDead: false,
};

const detached: RemoteSessionSummary = {
  sessionId: "sess-detached",
  transport: "streamable-http",
  createdAt: "2026-03-01T00:00:00.000Z",
  consumerAttached: false,
  lastConsumerSeenAt: "2026-03-01T00:55:00.000Z",
  queuedEvents: 12,
  transportDead: false,
};

const closed: RemoteSessionSummary = {
  sessionId: "sess-closed",
  serverName: "Crashed",
  transport: "stdio",
  createdAt: "2026-03-01T00:59:00.000Z",
  consumerAttached: false,
  lastConsumerSeenAt: null,
  queuedEvents: 2,
  transportDead: true,
};

function renderModal(overrides: Partial<ActiveSessionsModalProps> = {}) {
  const props: ActiveSessionsModalProps = {
    opened: true,
    sessions: [attached, detached, closed],
    capturedAt: NOW,
    loading: false,
    onRefresh: vi.fn(),
    onTerminate: vi.fn(),
    onOpenNewTab: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
  renderWithMantine(<ActiveSessionsModal {...props} />);
  return props;
}

describe("ActiveSessionsModal", () => {
  it("renders nothing while closed", () => {
    renderModal({ opened: false });
    expect(screen.queryByText("Active Sessions")).not.toBeInTheDocument();
  });

  it("lists each session with its server, status, ages and queue", () => {
    renderModal({ currentSessionId: "sess-attached" });
    expect(screen.getByText("正在开着的连接")).toBeInTheDocument();
    expect(screen.getByText("Everything")).toBeInTheDocument();
    expect(screen.getByText("未命名服务器")).toBeInTheDocument();
    expect(screen.getByText("sess-detached")).toBeInTheDocument();
    expect(screen.getByText("当前标签页")).toBeInTheDocument();
    expect(screen.getByText("有人在用")).toBeInTheDocument();
    expect(screen.getByText("没人在用")).toBeInTheDocument();
    expect(screen.getByText("已关闭")).toBeInTheDocument();
    expect(screen.getByText("正在用")).toBeInTheDocument();
    expect(screen.getByText("5m00s ago")).toBeInTheDocument();
    expect(screen.getByText("never")).toBeInTheDocument();
    expect(screen.getByText("1h00m ago")).toBeInTheDocument();
    expect(screen.getByText("12")).toBeInTheDocument();
  });

  it("says so when there are no sessions", () => {
    renderModal({ sessions: [] });
    expect(screen.getByText("还没有正在开着的连接。")).toBeInTheDocument();
  });

  it("shows a loading hint before any session is known", () => {
    renderModal({ sessions: [], loading: true });
    expect(screen.getByText("加载中…")).toBeInTheDocument();
  });

  it("shows the error", () => {
    renderModal({ error: "Listing sessions failed: HTTP 500" });
    expect(
      screen.getByText("Listing sessions failed: HTTP 500"),
    ).toBeInTheDocument();
  });

  it("terminates the chosen session", async () => {
    const user = userEvent.setup();
    const props = renderModal();
    await user.click(
      screen.getByRole("button", { name: "断开 sess-detached" }),
    );
    expect(props.onTerminate).toHaveBeenCalledWith("sess-detached");
  });

  it("disables the other rows while one terminate is in flight", () => {
    renderModal({ terminatingId: "sess-detached" });
    expect(
      screen.getByRole("button", { name: "断开 sess-attached" }),
    ).toBeDisabled();
  });

  it("refreshes on demand", async () => {
    const user = userEvent.setup();
    const props = renderModal();
    await user.click(screen.getByRole("button", { name: "刷新" }));
    expect(props.onRefresh).toHaveBeenCalled();
  });

  it("opens a new Inspector tab from the header", async () => {
    const props = renderModal();
    await userEvent.click(screen.getByRole("button", { name: "新标签页" }));
    expect(props.onOpenNewTab).toHaveBeenCalledTimes(1);
  });

  it("shows no connection-limit warning by default (#3107)", () => {
    renderModal();
    expect(
      screen.queryByText("Browser connection limit reached"),
    ).not.toBeInTheDocument();
  });

  it("shows the connection-limit warning when flagged", () => {
    renderModal({ connectionLimitReached: true });
    expect(
      screen.getByText("浏览器连接数满了"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/先关掉别的 Inspector/),
    ).toBeInTheDocument();
  });
});
