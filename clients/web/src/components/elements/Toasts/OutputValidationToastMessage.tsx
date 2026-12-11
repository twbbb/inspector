import { Stack, Text } from "@mantine/core";
import { ToastLinkButton } from "./ToastPrimitives";

// Body of the output-schema-mismatch warning toast: a one-line summary plus a
// link that opens the full validation details in a modal (the raw error is far
// too long for a toast).
export const OutputValidationToastMessage = ({
  onViewDetails,
}: {
  onViewDetails: () => void;
}) => (
  <Stack gap={4}>
    <Text size="sm">
      工具结果的 structuredContent 和工具的 outputSchema
      对不上。Inspector 还是会显示，但严格的 MCP 客户端可能不会。
    </Text>
    <ToastLinkButton onClick={onViewDetails}>查看校验详情</ToastLinkButton>
  </Stack>
);
