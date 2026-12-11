import { describe, it, expect } from "vitest";
import { renderWithMantine, screen } from "../../../test/renderWithMantine";
import { SubscriptionStreamBadge } from "./SubscriptionStreamBadge";
import { subscriptionStreamPresentation } from "./subscriptionStreamUtils";
import { NEVER_ACKNOWLEDGED_SUBSCRIPTION_MESSAGE } from "@inspector/core/mcp/subscriptionAck.js";

describe("subscriptionStreamPresentation", () => {
  it("maps each status to a color and label", () => {
    expect(subscriptionStreamPresentation("connecting")).toMatchObject({
      color: "blue",
      label: "连接中…",
    });
    expect(subscriptionStreamPresentation("acknowledged")).toMatchObject({
      color: "green",
      label: "监听中",
    });
    expect(subscriptionStreamPresentation("reconnecting")).toMatchObject({
      color: "yellow",
      label: "重连中…",
    });
    expect(subscriptionStreamPresentation("ended")).toMatchObject({
      color: "gray",
      label: "流已结束",
    });
    expect(subscriptionStreamPresentation("never-acknowledged")).toMatchObject({
      color: "orange",
      label: "未确认",
    });
    expect(subscriptionStreamPresentation("refused")).toMatchObject({
      color: "red",
      label: "已拒绝",
    });
  });

  // The refused tooltip has to say nothing is retried — the silent retry run is
  // what #2722 is about. The HTTP status itself is per-event, so it lives in the
  // panel notice rather than this static copy.
  it("says a refused listen is not retried", () => {
    expect(subscriptionStreamPresentation("refused").tooltip).toMatch(
      /拒绝了 HTTP 上的 subscriptions\/listen 请求.*不再重试/,
    );
  });

  // The never-acknowledged tooltip must carry the *reason*, not just the generic
  // stream explanation — that silence is what #2097 is about.
  it("says why a never-acknowledged stream closed", () => {
    expect(
      subscriptionStreamPresentation("never-acknowledged").tooltip,
    ).toContain(NEVER_ACKNOWLEDGED_SUBSCRIPTION_MESSAGE);
  });

  it("explains the listen stream in every tooltip", () => {
    for (const status of [
      "connecting",
      "acknowledged",
      "reconnecting",
      "ended",
      "never-acknowledged",
      "refused",
    ] as const) {
      expect(subscriptionStreamPresentation(status).tooltip).toContain(
        "subscriptions/listen",
      );
    }
  });
});

describe("SubscriptionStreamBadge", () => {
  it("renders a labelled badge by default", () => {
    renderWithMantine(<SubscriptionStreamBadge status="acknowledged" />);
    expect(screen.getByText("监听中")).toBeInTheDocument();
  });

  it("renders a labelled reconnecting badge", () => {
    renderWithMantine(<SubscriptionStreamBadge status="reconnecting" />);
    expect(screen.getByText("重连中…")).toBeInTheDocument();
  });

  it("renders a labelled ended badge", () => {
    renderWithMantine(<SubscriptionStreamBadge status="ended" />);
    expect(screen.getByText("流已结束")).toBeInTheDocument();
  });

  it("renders a labelled never-acknowledged badge", () => {
    renderWithMantine(<SubscriptionStreamBadge status="never-acknowledged" />);
    expect(screen.getByText("未确认")).toBeInTheDocument();
  });

  it("renders a labelled refused badge", () => {
    renderWithMantine(<SubscriptionStreamBadge status="refused" />);
    expect(screen.getByText("已拒绝")).toBeInTheDocument();
  });
});
