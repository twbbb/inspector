import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { renderWithMantine, screen } from "../../../test/renderWithMantine";
import { EventLogPanel } from "./EventLogPanel";
import {
  eventLog,
  subscriptions,
  terminatedPush,
} from "../../../test/fixtures/events";

describe("EventLogPanel", () => {
  it("renders every entry kind, newest first", () => {
    renderWithMantine(
      <EventLogPanel
        entries={eventLog}
        subscriptions={subscriptions}
        onClear={vi.fn()}
      />,
    );
    const kinds = screen
      .getAllByTestId("event-log-entry")
      .map((e) => e.getAttribute("data-kind"));
    expect(kinds).toEqual([
      "event",
      "terminated",
      "reconnect",
      "error",
      "gap",
      "event",
      "event",
    ]);
    expect(screen.getByText("记录 (7)")).toBeInTheDocument();
    expect(screen.getByText(/从游标 c-42 继续/)).toBeInTheDocument();
    expect(
      screen.getByText("-32025 ResourceExhausted: Too many streams"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("正在重连：no heartbeat for 90 s"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/removed: -32023 NotFound: Event type removed/),
    ).toHaveTextContent(/可以继续/);
    expect(screen.getByText(/游标 c-41/)).toBeInTheDocument();
  });

  it("renders a payload as inert text, never as markup", () => {
    renderWithMantine(
      <EventLogPanel
        entries={eventLog}
        subscriptions={subscriptions}
        onClear={vi.fn()}
      />,
    );
    // The fixture's subject is `<b>not bold</b>`: it must arrive as text.
    expect(screen.getByText(/<b>not bold<\/b>/)).toBeInTheDocument();
    expect(document.querySelector("b")).toBeNull();
  });

  it("badges the recorded payload verdict: invalid, valid, or not checked", async () => {
    renderWithMantine(
      <EventLogPanel
        entries={eventLog}
        subscriptions={subscriptions}
        onClear={vi.fn()}
      />,
    );
    expect(screen.getByText("内容合规")).toBeInTheDocument();
    expect(screen.getByText("内容没校验")).toBeInTheDocument();
    await userEvent.hover(screen.getByText("内容不合规"));
    expect(
      await screen.findByText("data must have required property 'from'"),
    ).toBeInTheDocument();
  });

  it("does not offer a resume on a termination that has none", () => {
    renderWithMantine(
      <EventLogPanel
        entries={eventLog.filter((e) => e.kind === "terminated")}
        subscriptions={[
          {
            ...terminatedPush,
            termination: {
              ...terminatedPush.termination!,
              canResubscribe: false,
            },
          },
        ]}
        filteredTo="deploy.completed (push)"
        onClear={vi.fn()}
      />,
    );
    expect(
      screen.getByText("记录 — deploy.completed (push) (1)"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/可以继续/)).not.toBeInTheDocument();
  });

  it("clears, and says when there is nothing yet", async () => {
    const onClear = vi.fn();
    const { rerender } = renderWithMantine(
      <EventLogPanel entries={eventLog} subscriptions={[]} onClear={onClear} />,
    );
    await userEvent.click(screen.getByRole("button", { name: "清空" }));
    expect(onClear).toHaveBeenCalled();
    rerender(
      <EventLogPanel entries={[]} subscriptions={[]} onClear={onClear} />,
    );
    expect(screen.getByText("还没有记录。")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "清空" })).toBeDisabled();
  });
});
