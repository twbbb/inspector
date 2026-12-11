import { Stack, Text } from "@mantine/core";
import { ToastLinkButton } from "./ToastPrimitives";

// Body of the non-spec URLElicitationRequired toast: the server returned a
// -32042 error with no `elicitations` list, so there's no URL to open. We keep
// the toast short and link to a modal with the raw error body.
export const UrlElicitationErrorToastMessage = ({
  onViewDetails,
}: {
  onViewDetails: () => void;
}) => (
  <Stack gap={4}>
    <Text size="sm">
      服务端报了 URLElicitationRequired，但没有列出要完成的询问，所以没有可打开的内容。
    </Text>
    <ToastLinkButton onClick={onViewDetails}>查看出错详情</ToastLinkButton>
  </Stack>
);
