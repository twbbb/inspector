import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  Divider,
  Group,
  Stack,
  Table,
  Text,
  TextInput,
  Textarea,
  Title,
} from "@mantine/core";
import { ClearButton } from "../../elements/ClearButton/ClearButton";
import { JsonEditor } from "../../elements/JsonEditor/JsonEditor";
import type {
  ClientCapabilities,
  JSONRPCErrorResponse,
  JSONRPCResponse,
  ServerCapabilities,
} from "@modelcontextprotocol/client";

export interface HeaderPair {
  key: string;
  value: string;
}

export interface RequestHistoryItem {
  timestamp: Date;
  method: string;
  status: string;
  durationMs: number;
}

export interface ExperimentalFeaturesPanelProps {
  serverExperimental: ServerCapabilities["experimental"];
  clientExperimental: ClientCapabilities["experimental"];
  requestDraft: string;
  response?: JSONRPCResponse | JSONRPCErrorResponse;
  customHeaders: HeaderPair[];
  requestHistory: RequestHistoryItem[];
  onToggleClientCapability: (name: string, enabled: boolean) => void;
  onRequestChange: (json: string) => void;
  onSendRequest: () => void;
  onAddHeader: () => void;
  onRemoveHeader: (index: number) => void;
  onHeaderChange: (index: number, key: string, value: string) => void;
  onCopyResponse: () => void;
  onTestCapability: (name: string) => void;
}

interface ClientToggleMetadata {
  label: string;
  description: string;
}

const CLIENT_EXPERIMENTAL_TOGGLE_METADATA: Record<
  string,
  ClientToggleMetadata
> = {
  "experimental/customSampling": {
    label: "自定义采样",
    description:
      "允许服务器通过 experimental/sampling.* 方法调用客户端自己定义的采样策略。",
  },
  "experimental/batchRequests": {
    label: "批量请求",
    description: "一次调用里发多条 JSON-RPC 请求，并收到打包的响应。",
  },
};

const HintText = Text.withProps({
  size: "sm",
  c: "dimmed",
});

const MetaText = Text.withProps({
  size: "xs",
  c: "dimmed",
});

const CapCard = Card.withProps({
  withBorder: true,
  p: "sm",
});

const CompactButton = Button.withProps({
  size: "xs",
  variant: "light",
});

const RemoveIcon = ActionIcon.withProps({
  variant: "light",
  color: "red",
});

const HeaderNameInput = TextInput.withProps({
  placeholder: "请求头名",
  rightSectionPointerEvents: "auto",
});

const HeaderValueInput = TextInput.withProps({
  placeholder: "请求头值",
  rightSectionPointerEvents: "auto",
});

const ResponseTextarea = Textarea.withProps({
  "aria-label": "响应",
  ff: "monospace",
  readOnly: true,
  autosize: true,
  minRows: 4,
});

const ResponseLabel = Text.withProps({
  fw: 500,
  size: "sm",
});

const ErrorBadge = Badge.withProps({
  color: "red",
  size: "sm",
});

function formatDuration(ms: number): string {
  return `${ms} 毫秒`;
}

function formatTimestamp(date: Date): string {
  return date.toLocaleString();
}

function formatResponse(
  response: JSONRPCResponse | JSONRPCErrorResponse,
): string {
  return JSON.stringify(response, null, 2);
}

function isErrorResponse(
  response: JSONRPCResponse | JSONRPCErrorResponse,
): response is JSONRPCErrorResponse {
  return "error" in response;
}

function getCapabilityEntries(
  experimental: ServerCapabilities["experimental"],
): [string, object][] {
  if (!experimental) return [];
  return Object.entries(experimental);
}

function getCapabilityDescription(value: object): string | undefined {
  if ("description" in value && typeof value.description === "string") {
    return value.description;
  }
  return undefined;
}

function getCapabilityMethods(value: object): string[] | undefined {
  if (
    "methods" in value &&
    Array.isArray(value.methods) &&
    value.methods.every((m: unknown) => typeof m === "string")
  ) {
    return value.methods as string[];
  }
  return undefined;
}

function formatMethods(methods: string[]): string {
  return `方法：${methods.join(", ")}`;
}

function getClientToggleNames(
  clientExperimental: ClientCapabilities["experimental"],
): string[] {
  const known = Object.keys(CLIENT_EXPERIMENTAL_TOGGLE_METADATA);
  const recordKeys = Object.keys(clientExperimental ?? {});
  const unknown = recordKeys.filter(
    (name) => !(name in CLIENT_EXPERIMENTAL_TOGGLE_METADATA),
  );
  return [...known, ...unknown];
}

export function ExperimentalFeaturesPanel({
  serverExperimental,
  clientExperimental,
  requestDraft,
  response,
  customHeaders,
  requestHistory,
  onToggleClientCapability,
  onRequestChange,
  onSendRequest,
  onAddHeader,
  onRemoveHeader,
  onHeaderChange,
  onCopyResponse,
  onTestCapability,
}: ExperimentalFeaturesPanelProps) {
  const serverEntries = getCapabilityEntries(serverExperimental);

  return (
    <Stack gap="md">
      <Alert variant="warning">
        这些功能不在标准里，以后可能改掉或拿掉。
      </Alert>

      <Title order={5}>服务器的实验功能：</Title>

      {serverEntries.length === 0 ? (
        <Text c="dimmed">还没有实验功能</Text>
      ) : (
        serverEntries.map(([name, value]) => {
          const description = getCapabilityDescription(value);
          const methods = getCapabilityMethods(value);
          return (
            <CapCard key={name}>
              <Stack gap="xs">
                <Text fw={600}>{name}</Text>
                {description && <HintText>{description}</HintText>}
                {methods && methods.length > 0 && (
                  <MetaText>{formatMethods(methods)}</MetaText>
                )}
                <Group>
                  <CompactButton onClick={() => onTestCapability(name)}>
                    试试
                  </CompactButton>
                </Group>
              </Stack>
            </CapCard>
          );
        })
      )}

      <Divider />

      <Title order={5}>客户端的实验功能：</Title>

      {getClientToggleNames(clientExperimental).map((name) => {
        const metadata = CLIENT_EXPERIMENTAL_TOGGLE_METADATA[name];
        const enabled = clientExperimental?.[name] !== undefined;
        return (
          <Stack key={name} gap={4}>
            <Checkbox
              label={metadata?.label ?? name}
              checked={enabled}
              onChange={(e) =>
                onToggleClientCapability(name, e.currentTarget.checked)
              }
            />
            {metadata?.description && (
              <HintText pl="xl">{metadata.description}</HintText>
            )}
          </Stack>
        );
      })}

      <Divider />

      <Title order={5}>JSON-RPC 高级测试</Title>

      <HintText>发原始 JSON-RPC 请求，测任意方法</HintText>

      {customHeaders.map((header, index) => (
        <Group key={index}>
          <HeaderNameInput
            value={header.key}
            onChange={(e) =>
              onHeaderChange(index, e.currentTarget.value, header.value)
            }
            rightSection={
              header.key ? (
                <ClearButton
                  onClick={() => onHeaderChange(index, "", header.value)}
                />
              ) : null
            }
          />
          <HeaderValueInput
            value={header.value}
            onChange={(e) =>
              onHeaderChange(index, header.key, e.currentTarget.value)
            }
            rightSection={
              header.value ? (
                <ClearButton
                  onClick={() => onHeaderChange(index, header.key, "")}
                />
              ) : null
            }
          />
          <RemoveIcon onClick={() => onRemoveHeader(index)}>
            <Text size="xs">✕</Text>
          </RemoveIcon>
        </Group>
      ))}

      <Group>
        <CompactButton onClick={onAddHeader}>添加请求头</CompactButton>
      </Group>

      <JsonEditor
        label="请求"
        ariaLabel="请求"
        value={requestDraft}
        onChange={onRequestChange}
        minLines={6}
        maxLines={20}
      />

      <Group>
        <Button onClick={onSendRequest}>发送请求</Button>
        {/* Beside Send rather than inside the editor: Ace renders its own
            DOM and has no `rightSection` to hang a control in. */}
        {requestDraft ? (
          <Button variant="default" onClick={() => onRequestChange("")}>
            清除
          </Button>
        ) : null}
      </Group>

      {response && (
        <>
          <Group gap="xs">
            <ResponseLabel>响应</ResponseLabel>
            {isErrorResponse(response) && <ErrorBadge>出错</ErrorBadge>}
          </Group>
          <ResponseTextarea value={formatResponse(response)} />
          <Group>
            <CompactButton onClick={onCopyResponse}>复制</CompactButton>
          </Group>
        </>
      )}

      {requestHistory.length > 0 && (
        <>
          <Title order={5}>请求记录：</Title>
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>时间</Table.Th>
                <Table.Th>方法</Table.Th>
                <Table.Th>状态</Table.Th>
                <Table.Th>耗时</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {requestHistory.map((item, index) => (
                <Table.Tr key={index}>
                  <Table.Td>{formatTimestamp(item.timestamp)}</Table.Td>
                  <Table.Td>{item.method}</Table.Td>
                  <Table.Td>{item.status}</Table.Td>
                  <Table.Td>{formatDuration(item.durationMs)}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </>
      )}
    </Stack>
  );
}
