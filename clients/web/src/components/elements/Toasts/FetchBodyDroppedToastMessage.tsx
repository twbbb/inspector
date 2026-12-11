import { List, Stack, Text } from "@mantine/core";
import { ToastCauseList, ToastLinkButton } from "./ToastPrimitives";

// Body of the "response body dropped" warning toast: a one-line summary of what
// happened, the likely causes, and a link that opens this server's settings
// (on the Options section) so the user can raise the Network Log Size if it's
// just a high-traffic server. Surfaces the otherwise-invisible rotation drop
// described in #1390.
export const FetchBodyDroppedToastMessage = ({
  maxFetchRequests,
  onAdjust,
}: {
  maxFetchRequests: number;
  onAdjust: () => void;
}) => (
  <Stack gap={4}>
    <Text size="sm">
      响应正文到的时候，网络日志里对应的那条已经被挤掉了（日志上限是{" "}
      {maxFetchRequests} 条请求），所以正文显示不出来。常见原因：
    </Text>
    <ToastCauseList>
      <List.Item>服务端话太多或行为异常（通知风暴、频繁拉取）</List.Item>
      <List.Item>SSE 或传输反复重连、重试</List.Item>
      <List.Item>慢的流式调用碰上请求太多</List.Item>
      <List.Item>这个服务的网络日志条数上限设得太低</List.Item>
    </ToastCauseList>
    <ToastLinkButton onClick={onAdjust}>
      调高这个服务的网络日志条数
    </ToastLinkButton>
  </Stack>
);
