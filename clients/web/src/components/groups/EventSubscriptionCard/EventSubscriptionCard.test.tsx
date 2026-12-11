import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { renderWithMantine, screen } from "../../../test/renderWithMantine";
import {
  EventSubscriptionCard,
  type EventSubscriptionCardProps,
} from "./EventSubscriptionCard";
import {
  activePoll,
  activeWebhook,
  forbiddenPoll,
  reconnectingPush,
  rejectedWebhook,
  stoppedWebhook,
  terminatedPush,
  throttledWebhook,
  WEBHOOK_SECRET,
} from "../../../test/fixtures/events";

function props(
  overrides: Partial<EventSubscriptionCardProps> = {},
): EventSubscriptionCardProps {
  return {
    subscription: activePoll,
    logFiltered: false,
    onStop: vi.fn(),
    onResume: vi.fn(),
    onRemove: vi.fn(),
    onToggleLogFilter: vi.fn(),
    ...overrides,
  };
}

/** The figure shown above a tally's name. */
function tally(name: string): string | null | undefined {
  return screen.getByText(name, { exact: true }).previousElementSibling
    ?.textContent;
}

describe("EventSubscriptionCard", () => {
  it("shows a live poll's state, cursor, interval and tallies, and stops", async () => {
    const p = props();
    renderWithMantine(<EventSubscriptionCard {...p} />);
    expect(screen.getByText("email.received")).toBeInTheDocument();
    expect(screen.getByText("拉取")).toBeInTheDocument();
    expect(screen.getByText("活动中")).toBeInTheDocument();
    expect(screen.getByText("没有参数")).toBeInTheDocument();
    expect(screen.getByText("c-42")).toBeInTheDocument();
    expect(screen.getByText("下次拉取")).toBeInTheDocument();
    expect(screen.getByText("5 秒")).toBeInTheDocument();
    expect(tally("事件")).toBe("3");
    expect(tally("缺口")).toBe("1");
    expect(
      screen.queryByRole("button", { name: "继续" }),
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "停止" }));
    expect(p.onStop).toHaveBeenCalled();
  });

  it("shows a reconnecting push's heartbeat, null cursor and last error", () => {
    renderWithMantine(
      <EventSubscriptionCard {...props({ subscription: reconnectingPush })} />,
    );
    expect(screen.getByText("重连中")).toBeInTheDocument();
    expect(screen.getByText('{"severity":"P1"}')).toBeInTheDocument();
    expect(screen.getByText("没有（从现在开始）")).toBeInTheDocument();
    expect(screen.getByText("心跳")).toBeInTheDocument();
    expect(screen.getByText("30 秒")).toBeInTheDocument();
    expect(
      screen.getByText("上次出错：-32603: stream dropped"),
    ).toBeInTheDocument();
  });

  it("offers resume and remove after a resumable termination", async () => {
    const p = props({ subscription: terminatedPush });
    renderWithMantine(<EventSubscriptionCard {...p} />);
    expect(
      screen.getByText(
        /已结束（removed，已重新拉取事件类型）：-32023 NotFound: Event type removed/,
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "停止" }),
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "继续" }));
    await userEvent.click(screen.getByRole("button", { name: "删除" }));
    expect(p.onResume).toHaveBeenCalled();
    expect(p.onRemove).toHaveBeenCalled();
  });

  it("offers only remove after a forbidden termination", () => {
    renderWithMantine(
      <EventSubscriptionCard {...props({ subscription: forbiddenPoll })} />,
    );
    expect(screen.getByText(/forbidden，没有重新拉取/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "继续" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "删除" })).toBeInTheDocument();
  });

  it("toggles the log filter and says which way it points", async () => {
    const p = props();
    const { rerender } = renderWithMantine(<EventSubscriptionCard {...p} />);
    await userEvent.click(screen.getByRole("button", { name: "筛选记录" }));
    expect(p.onToggleLogFilter).toHaveBeenCalled();
    rerender(<EventSubscriptionCard {...p} logFiltered />);
    expect(
      screen.getByRole("button", { name: "显示全部事件" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  describe("webhook (#3031)", () => {
    it("shows the callback, grant and delivery status; refreshes and unsubscribes", async () => {
      const onRefresh = vi.fn();
      const p = props({
        subscription: activeWebhook,
        webhookSecret: WEBHOOK_SECRET,
        onRefresh,
      });
      const { container } = renderWithMantine(<EventSubscriptionCard {...p} />);
      expect(screen.getByText("https://hooks.example.com/in")).toBeVisible();
      expect(screen.getByText("sub_a3f1c8e2b0d49f7e")).toBeVisible();
      expect(screen.getByText("60 分钟")).toBeVisible();
      expect(screen.getByText("2026-11-24T11:30:00.000Z")).toBeVisible();
      expect(screen.getByText("2026-11-24T11:25:00.000Z")).toBeVisible();
      expect(screen.getByText("2 次订阅成功")).toBeVisible();
      expect(
        screen.getByText(/^连续失败后暂停了/),
      ).toBeVisible();
      expect(
        screen.getByText(/上次出错：http_5xx — 这个地址回了 5xx/),
      ).toBeVisible();
      expect(tally("缺口")).toBe("0");
      expect(tally("出错")).toBe("0");
      expect(tally("重试")).toBe("0");
      expect(screen.queryByText("事件")).not.toBeInTheDocument();
      expect(screen.queryByText(/重复/)).not.toBeInTheDocument();
      // Masked, with a copy control; the value is never in the DOM.
      expect(container.innerHTML).not.toContain(WEBHOOK_SECRET.slice(6));
      expect(
        screen.getByRole("button", { name: "复制 Webhook 密钥" }),
      ).toBeInTheDocument();

      await userEvent.click(
        screen.getByRole("button", { name: "马上刷新" }),
      );
      expect(onRefresh).toHaveBeenCalledOnce();
      await userEvent.click(
        screen.getByRole("button", { name: "取消订阅" }),
      );
      expect(p.onStop).toHaveBeenCalledOnce();
    });

    it("shows a no-expiry grant, a gap and throttling", () => {
      renderWithMantine(
        <EventSubscriptionCard
          {...props({ subscription: throttledWebhook })}
        />,
      );
      expect(screen.getByText("不过期")).toBeVisible();
      expect(screen.getByText("永不过期")).toBeVisible();
      expect(screen.queryByText("下次刷新")).not.toBeInTheDocument();
      expect(
        screen.getByText(
          "1 次订阅成功 · 上次响应被截断（有缺口）",
        ),
      ).toBeVisible();
      expect(screen.getByText(/^被限速了：投递变慢/)).toBeVisible();
      // No secret was handed over, so no copy control and no refresh offered.
      expect(
        screen.queryByRole("button", { name: /Copy/ }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "马上刷新" }),
      ).not.toBeInTheDocument();
    });

    it("shows a stopped one's failed unsubscribe and the pending grant", () => {
      renderWithMantine(
        <EventSubscriptionCard {...props({ subscription: stoppedWebhook })} />,
      );
      expect(screen.getByText("还没批下来")).toBeVisible();
      expect(screen.getByText("用服务器默认")).toBeVisible();
      expect(screen.getByText(/还没有投递状态/)).toBeVisible();
      expect(
        screen.getByText("取消订阅没成功: -32603: network down"),
      ).toBeVisible();
      expect(screen.getByRole("button", { name: "继续" })).toBeVisible();
    });

    it("offers to retry a failed unsubscribe", async () => {
      const p = props({ subscription: stoppedWebhook });
      renderWithMantine(<EventSubscriptionCard {...p} />);
      await userEvent.click(
        screen.getByRole("button", { name: "再试取消订阅" }),
      );
      expect(p.onStop).toHaveBeenCalledOnce();
    });

    it.each([
      ["pending", "正在取消订阅…"],
      ["done", "已在服务端取消订阅。"],
      ["gone", /服务端上已经没有了/],
    ] as const)("labels an unsubscribe that is %s", (status, label) => {
      renderWithMantine(
        <EventSubscriptionCard
          {...props({
            subscription: {
              ...stoppedWebhook,
              webhook: { ...stoppedWebhook.webhook!, unsubscribe: { status } },
            },
          })}
        />,
      );
      expect(screen.getByText(label)).toBeVisible();
    });

    it("labels a failed unsubscribe that carries no error", () => {
      renderWithMantine(
        <EventSubscriptionCard
          {...props({
            subscription: {
              ...stoppedWebhook,
              webhook: {
                ...stoppedWebhook.webhook!,
                unsubscribe: { status: "failed" },
              },
            },
          })}
        />,
      );
      expect(screen.getByText("取消订阅没成功")).toBeVisible();
    });

    it("explains a CallbackEndpointError termination", () => {
      renderWithMantine(
        <EventSubscriptionCard {...props({ subscription: rejectedWebhook })} />,
      );
      expect(
        screen.getByText(
          /没能核实这个回调地址（challenge_failed）/,
        ),
      ).toBeVisible();
      expect(
        screen.queryByRole("button", { name: "继续" }),
      ).not.toBeInTheDocument();
    });

    it("explains a webhook's last error the webhook way", () => {
      renderWithMantine(
        <EventSubscriptionCard
          {...props({
            subscription: {
              ...activeWebhook,
              lastError: { code: -32024, message: "Forbidden" },
            },
          })}
        />,
      );
      expect(screen.getByText(/Webhook 订阅要先登录/)).toBeVisible();
    });
  });
});
