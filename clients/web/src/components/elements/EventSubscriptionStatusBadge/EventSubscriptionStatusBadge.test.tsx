import { describe, it, expect } from "vitest";
import type { EventSubscriptionStatus } from "@inspector/core/mcp/state/eventSubscriptionsState.js";
import { renderWithMantine, screen } from "../../../test/renderWithMantine";
import { EventSubscriptionStatusBadge } from "./EventSubscriptionStatusBadge";

describe("EventSubscriptionStatusBadge", () => {
  const statuses: EventSubscriptionStatus[] = [
    "starting",
    "active",
    "reconnecting",
    "terminated",
    "stopped",
  ];

  const label: Record<EventSubscriptionStatus, string> = {
    starting: "启动中",
    active: "活动中",
    reconnecting: "重连中",
    terminated: "已终止",
    stopped: "已停止",
  };

  it.each(statuses)("renders %s", (status) => {
    renderWithMantine(<EventSubscriptionStatusBadge status={status} />);
    expect(screen.getByText(label[status])).toBeInTheDocument();
  });
});
