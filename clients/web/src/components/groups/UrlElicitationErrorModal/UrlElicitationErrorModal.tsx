import {
  CloseButton,
  Group,
  Modal,
  Stack,
  Text,
  Textarea,
} from "@mantine/core";

export interface UrlElicitationErrorModalProps {
  opened: boolean;
  onClose: () => void;
  /** The tool whose call returned the URL-elicitation-required error. */
  toolName?: string;
  /** The raw error body (message + data), pretty-printed for inspection. */
  details?: string;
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
  "aria-label": "出错详情",
  readOnly: true,
  autosize: true,
  minRows: 6,
  maxRows: 18,
});

/**
 * Surfaces the raw body of a `URLElicitationRequired` (`-32042`) error that
 * carried no `elicitations` list — a non-spec server response the inspector
 * can't act on (there's no URL to open). The Tools screen shows a short toast;
 * this modal, opened from that toast, exposes the full error so a server
 * developer can see what the server actually returned.
 */
export function UrlElicitationErrorModal({
  opened,
  onClose,
  toolName,
  details,
}: UrlElicitationErrorModalProps) {
  return (
    <DetailModal opened={opened} onClose={onClose}>
      <Stack gap="md">
        <HeaderRow>
          {/* `Modal.Title` names the dialog (wires `aria-labelledby`). */}
          <Modal.Title flex={1}>需要 URL 询问</Modal.Title>
          <CloseButton aria-label="关闭" onClick={onClose} />
        </HeaderRow>
        <DimText>
          {toolName
            ? `"${toolName}" 返回了 URLElicitationRequired（-32042），但没有列出要完成的询问。按 MCP 规范，重试前必须列出要完成的 URL 询问，所以 Inspector 没有可打开的内容。`
            : "服务端返回了 URLElicitationRequired（-32042），但没有列出要完成的询问。按 MCP 规范，重试前必须列出要完成的 URL 询问，所以 Inspector 没有可打开的内容。"}
        </DimText>
        <DetailsTextarea value={details ?? ""} />
      </Stack>
    </DetailModal>
  );
}
