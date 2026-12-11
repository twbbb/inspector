import {
  Alert,
  CloseButton,
  Code,
  Group,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { classifyToolCallError } from "./toolResultUtils";

export interface ToolCallErrorPanelProps {
  /** The thrown error's message (already stringified in App). */
  error: string;
  /**
   * The JSON-RPC error code, when the throw was a `ProtocolError`. Under SDK v2
   * an unknown-tool `tools/call` REJECTS with `-32602 Invalid params` instead of
   * resolving an `isError` result, so it arrives here as a thrown error rather
   * than a `CallToolResult` (which the ToolResultPanel would render). The same
   * `-32602` is also thrown for a known tool called with invalid arguments, so
   * the heading/hint are chosen from the message, not the code alone.
   */
  errorCode?: number;
  /** Dismiss the error and return to the input form (mirrors ToolResultPanel). */
  onClear: () => void;
}

// Mirrors ToolResultPanel's column so an error dismisses the same way a result
// does: header with the close X pins, the alert fills and scrolls below it.
const PanelStack = Stack.withProps({
  gap: "md",
  miw: 0,
  mih: 0,
  flex: 1,
});

const HeaderRow = Group.withProps({
  gap: "xs",
  wrap: "nowrap",
  flex: "0 0 auto",
});

const HintText = Text.withProps({
  size: "sm",
  c: "var(--inspector-text-secondary)",
});

// h2, size h4: a panel heading under the page's visually hidden h1 (#2827),
// which also keeps request modals' `h2` `Modal.Title` from being skipped to
// (axe `heading-order`); `size="h4"` keeps the visual size.
const PanelTitle = Title.withProps({ order: 2, size: "h4" });

const ErrorAlert = Alert.withProps({ color: "red", variant: "light" });

const ERROR_TITLES: Record<string, string> = {
  "unknown-tool": "不认识这个工具",
  "invalid-params": "参数不对",
  generic: "工具出错",
};

/**
 * Renders a thrown tool-call error (a protocol/SDK-level rejection) as a
 * distinct error panel. This is separate from ToolResultPanel, which renders a
 * `CallToolResult` (including a tool-level `isError` result). An `-32602`
 * rejection carries no result, so it would otherwise be invisible.
 */
export function ToolCallErrorPanel({
  error,
  errorCode,
  onClear,
}: ToolCallErrorPanelProps) {
  const kind = classifyToolCallError(errorCode, error);
  return (
    <PanelStack>
      <HeaderRow>
        <CloseButton aria-label="关闭报错" onClick={onClear} />
        <PanelTitle>工具调用没成功</PanelTitle>
      </HeaderRow>
      <ErrorAlert title={ERROR_TITLES[kind]}>
        <Stack gap="xs">
          <Text size="sm">{error}</Text>
          {kind === "unknown-tool" && (
            <HintText>
              服务端用 <Code>-32602</Code>（Invalid params）拒绝了这次调用，它不认识这个工具。可能是{" "}
              <Code>x-mcp-header</Code>{" "}
              标注不合法被排除了，或者上次拉列表之后被删了。试着刷新工具列表。
            </HintText>
          )}
          {kind === "invalid-params" && (
            <HintText>
              服务端用 <Code>-32602</Code>（Invalid params）拒绝了这次调用。对照工具的 schema 检查参数。
            </HintText>
          )}
        </Stack>
      </ErrorAlert>
    </PanelStack>
  );
}
