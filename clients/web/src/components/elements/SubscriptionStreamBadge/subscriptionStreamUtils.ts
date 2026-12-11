import type { ResourceSubscriptionStreamStatus } from "../../../../../../core/mcp/types.js";
import { NEVER_ACKNOWLEDGED_SUBSCRIPTION_MESSAGE } from "../../../../../../core/mcp/subscriptionAck.js";

export interface StreamPresentation {
  /** Mantine palette color name conveying the status. */
  color: string;
  /** Short label shown on the panel badge. */
  label: string;
  /** Full explanation shown in the tooltip (both variants). */
  tooltip: string;
}

const STREAM_INTRO =
  "在新版（2026-07-28）服务端上，资源订阅是一条长期 subscriptions/listen 流上的筛选。";

// Keyed by status so it's exhaustive at compile time: a new
// `ResourceSubscriptionStreamStatus` that isn't handled here is a type error
// (no unreachable `default` needed, so it stays fully covered).
const PRESENTATION: Record<
  ResourceSubscriptionStreamStatus,
  StreamPresentation
> = {
  connecting: {
    color: "blue",
    label: "连接中…",
    tooltip: `${STREAM_INTRO}正在打开流，等服务端确认订阅。`,
  },
  acknowledged: {
    color: "green",
    label: "监听中",
    tooltip: `${STREAM_INTRO}服务端已确认订阅，流开着，会带上 resources/updated 通知。`,
  },
  reconnecting: {
    color: "yellow",
    label: "重连中…",
    tooltip: `${STREAM_INTRO}流意外断了，正在重新监听（不能断点续传，会把完整筛选再发一遍）。`,
  },
  ended: {
    color: "gray",
    label: "流已结束",
    tooltip: `${STREAM_INTRO}流已关闭，不会自己重连。可能是服务端结束了（比如关闭时），也可能是多次失败后不再重连。可以重新订阅再试。`,
  },
  "never-acknowledged": {
    color: "orange",
    label: "未确认",
    tooltip: `${STREAM_INTRO}${NEVER_ACKNOWLEDGED_SUBSCRIPTION_MESSAGE} 可以重新订阅再试。`,
  },
  refused: {
    color: "red",
    label: "已拒绝",
    tooltip: `${STREAM_INTRO}服务端拒绝了 HTTP 上的 subscriptions/listen 请求，流没打开。不再重试，服务端还会同样拒绝。HTTP 状态在订阅面板里。可以重新订阅再试。`,
  },
};

/**
 * Maps a modern listen-stream status to its badge color, label, and tooltip
 * copy (#1630). Kept in its own module so the badge component file exports only
 * a component (react-refresh rule).
 */
export function subscriptionStreamPresentation(
  status: ResourceSubscriptionStreamStatus,
): StreamPresentation {
  return PRESENTATION[status];
}
