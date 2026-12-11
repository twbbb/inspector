import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Group,
  Modal,
  Stack,
  Table,
  Text,
  Tooltip,
  VisuallyHidden,
} from "@mantine/core";
import { MdOpenInNew, MdRefresh } from "react-icons/md";
import type { RemoteSessionSummary } from "@inspector/core/mcp/remote/index.js";
import { TransportBadge } from "../../elements/TransportBadge/TransportBadge";
import { useTickingClock } from "../../../hooks/useTickingClock";
import { sessionAge } from "../../../utils/sessionAge";

/**
 * Every MCP session the web backend holds (#2831), so a session whose tab
 * went away — and the stdio child behind it — can be found and terminated
 * without restarting the Inspector. Presentational: the list, the in-flight
 * state and both actions come from `useActiveSessions`.
 */
export interface ActiveSessionsModalProps {
  opened: boolean;
  sessions: RemoteSessionSummary[];
  /** `Date.now()` when `sessions` was fetched; ages are measured from it. */
  capturedAt: number;
  loading: boolean;
  error?: string;
  /** The session a terminate is in flight for. */
  terminatingId?: string;
  /** This tab's own backend session, flagged so it is not ended by mistake. */
  currentSessionId?: string;
  onRefresh: () => void;
  onTerminate: (sessionId: string) => void;
  /**
   * Open a new Inspector tab on the full launch URL, so it can run a session
   * of its own (#3105) — the address bar loses the launch query string after
   * an OAuth redirect, so copying it into a new tab is not enough.
   */
  onOpenNewTab: () => void;
  /**
   * This tab cannot reach the backend because the browser's connections to
   * it are all held by other Inspector tabs (#3107).
   */
  connectionLimitReached?: boolean;
  onClose: () => void;
}

const SessionsModal = Modal.withProps({
  size: "xl",
  centered: true,
  title: "正在开着的连接",
});

const HeaderRow = Group.withProps({
  justify: "space-between",
  wrap: "nowrap",
  align: "flex-start",
});

const HintText = Text.withProps({ size: "sm", c: "dimmed" });

const HeaderActions = Group.withProps({ gap: "xs", wrap: "nowrap" });

const NewTabButton = Button.withProps({
  size: "xs",
  variant: "light",
  leftSection: <MdOpenInNew size={16} />,
});

const RefreshIcon = ActionIcon.withProps({
  variant: "subtle",
  size: 36,
  "aria-label": "刷新",
});

const SessionsTable = Table.withProps({
  striped: true,
  highlightOnHover: true,
  verticalSpacing: "xs",
});

const ServerNameText = Text.withProps({ size: "sm", fw: 600 });
const SessionIdText = Text.withProps({
  size: "xs",
  c: "dimmed",
  ff: "monospace",
});
// The table otherwise squeezes this column until its badges truncate.
const StatusCell = Table.Td.withProps({ miw: 110 });
// Stacked rather than side by side: two badges in a row truncate in the column.
const StatusBadges = Stack.withProps({ gap: 4, align: "flex-start" });
const SmallBadge = Badge.withProps({ size: "sm", variant: "light" });

const TerminateButton = Button.withProps({
  size: "xs",
  color: "red",
  variant: "light",
});

function SessionStatus({
  session,
  current,
}: {
  session: RemoteSessionSummary;
  current: boolean;
}) {
  return (
    <StatusBadges>
      {current && <SmallBadge color="blue">当前标签页</SmallBadge>}
      {session.transportDead ? (
        <SmallBadge color="red">已关闭</SmallBadge>
      ) : session.consumerAttached ? (
        <SmallBadge color="green">有人在用</SmallBadge>
      ) : (
        <SmallBadge color="yellow">没人在用</SmallBadge>
      )}
    </StatusBadges>
  );
}

export function ActiveSessionsModal({
  opened,
  sessions,
  capturedAt,
  loading,
  error,
  terminatingId,
  currentSessionId,
  onRefresh,
  onTerminate,
  onOpenNewTab,
  connectionLimitReached,
  onClose,
}: ActiveSessionsModalProps) {
  // Ages keep moving while the modal is open; a closed one runs no timer.
  const now = useTickingClock(capturedAt, 1000, opened);

  return (
    <SessionsModal opened={opened} onClose={onClose}>
      <Stack gap="md">
        <HeaderRow>
          <HintText>
            各个标签页里，Inspector 后台还开着这些连接。断开一个会关掉它的连接，并停掉本地进程（stdio）。
          </HintText>
          <HeaderActions>
            <Tooltip label="新开一个 Inspector 标签页，用自己的连接">
              <NewTabButton onClick={onOpenNewTab}>新标签页</NewTabButton>
            </Tooltip>
            <Tooltip label="刷新">
              <RefreshIcon onClick={onRefresh} loading={loading}>
                <MdRefresh size={20} />
              </RefreshIcon>
            </Tooltip>
          </HeaderActions>
        </HeaderRow>
        {connectionLimitReached && (
          <Alert color="yellow" title="浏览器连接数满了">
            浏览器连 Inspector 的连接数满了。先关掉别的 Inspector
            标签页，这个标签页才能正常用。
          </Alert>
        )}
        {error && (
          <Alert color="red" title="连接列表">
            {error}
          </Alert>
        )}
        {sessions.length === 0 ? (
          <HintText>
            {loading ? "加载中…" : "还没有正在开着的连接。"}
          </HintText>
        ) : (
          <SessionsTable>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>服务器</Table.Th>
                <Table.Th>传输方式</Table.Th>
                <Table.Th>状态</Table.Th>
                <Table.Th>创建时间</Table.Th>
                <Table.Th>上次有人用</Table.Th>
                <Table.Th>排队</Table.Th>
                <Table.Th>
                  <VisuallyHidden>操作</VisuallyHidden>
                </Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {sessions.map((session) => (
                <Table.Tr key={session.sessionId}>
                  <Table.Td>
                    <ServerNameText>
                      {session.serverName ?? "未命名服务器"}
                    </ServerNameText>
                    <SessionIdText>{session.sessionId}</SessionIdText>
                  </Table.Td>
                  <Table.Td>
                    <TransportBadge transport={session.transport} />
                  </Table.Td>
                  <StatusCell>
                    <SessionStatus
                      session={session}
                      current={session.sessionId === currentSessionId}
                    />
                  </StatusCell>
                  <Table.Td>{sessionAge(session.createdAt, now)}</Table.Td>
                  <Table.Td>
                    {session.consumerAttached
                      ? "正在用"
                      : sessionAge(session.lastConsumerSeenAt, now)}
                  </Table.Td>
                  <Table.Td>{session.queuedEvents}</Table.Td>
                  <Table.Td>
                    <TerminateButton
                      aria-label={`断开 ${session.sessionId}`}
                      loading={terminatingId === session.sessionId}
                      disabled={
                        terminatingId !== undefined &&
                        terminatingId !== session.sessionId
                      }
                      onClick={() => onTerminate(session.sessionId)}
                    >
                      断开
                    </TerminateButton>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </SessionsTable>
        )}
      </Stack>
    </SessionsModal>
  );
}
