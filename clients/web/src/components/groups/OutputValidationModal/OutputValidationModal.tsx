import {
  CloseButton,
  Group,
  Modal,
  Stack,
  Text,
  Textarea,
} from "@mantine/core";

export interface OutputValidationModalProps {
  opened: boolean;
  onClose: () => void;
  /** The app tool whose result failed output-schema validation. */
  toolName?: string;
  /** The full validation error message (one issue per line). */
  message?: string;
}

const DetailModal = Modal.withProps({
  withCloseButton: false,
  size: "lg",
  centered: true,
});
const HeaderRow = Group.withProps({
  justify: "space-between",
  wrap: "nowrap",
});
const DimText = Text.withProps({ size: "sm", c: "dimmed" });
const DetailsTextarea = Textarea.withProps({
  "aria-label": "校验详情",
  readOnly: true,
  autosize: true,
  minRows: 6,
  maxRows: 18,
});

/**
 * Shows the full output-schema validation error for an MCP App tool result.
 * The inspector still renders the app (the result is forwarded verbatim to the
 * view), but the result violates the tool's declared `outputSchema`, so strict
 * MCP clients may refuse to render it — this modal surfaces the details a
 * server developer needs to fix it. Opened from the warning toast.
 */
export function OutputValidationModal({
  opened,
  onClose,
  toolName,
  message,
}: OutputValidationModalProps) {
  return (
    <DetailModal opened={opened} onClose={onClose}>
      <Stack gap="md">
        <HeaderRow>
          {/* `Modal.Title` names the dialog (wires `aria-labelledby`). */}
          <Modal.Title flex={1}>输出 schema 校验</Modal.Title>
          <CloseButton aria-label="关闭" onClick={onClose} />
        </HeaderRow>
        <DimText>
          {toolName
            ? `"${toolName}" 返回的 structuredContent 和它声明的 outputSchema 不一致。Inspector 仍会渲染这个应用，但严格的 MCP 客户端可能不显示它。`
            : "工具结果里的 structuredContent 和声明的 outputSchema 不一致。Inspector 仍会渲染这个应用，但严格的 MCP 客户端可能不显示它。"}
        </DimText>
        <DetailsTextarea value={message ?? ""} />
      </Stack>
    </DetailModal>
  );
}
