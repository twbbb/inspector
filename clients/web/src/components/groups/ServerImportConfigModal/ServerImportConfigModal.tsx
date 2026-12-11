import {
  Alert,
  Badge,
  Button,
  FileButton,
  Group,
  Loader,
  Modal,
  NativeSelect,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import {
  IMPORT_STRATEGY_LIST,
  type ConflictResolution,
  type ImportSourceResult,
} from "@inspector/core/mcp/import/index.js";
import type { MCPServerConfig } from "@inspector/core/mcp/types.js";
import {
  useImportClientConfig,
  type AdditionAction,
  type ImportOutcome,
} from "../../../hooks/useImportClientConfig";

export interface ServerImportConfigModalProps {
  opened: boolean;
  /** Ids already in the catalog — drives conflict detection + rename defaults. */
  existingIds: string[];
  onClose: () => void;
  /** Read a client's well-known config on the backend (authed GET). */
  onFetchSource: (type: string) => Promise<ImportSourceResult>;
  onAddServer: (id: string, config: MCPServerConfig) => Promise<void>;
  onUpdateServer: (
    originalId: string,
    newId: string,
    config: MCPServerConfig,
  ) => Promise<void>;
}

const SectionStack = Stack.withProps({ gap: "md" });
const SourceRow = Group.withProps({
  gap: "sm",
  align: "flex-end",
  wrap: "nowrap",
});
const Actions = Group.withProps({ justify: "flex-end", gap: "sm", mt: "md" });
const RowGroup = Group.withProps({
  justify: "space-between",
  wrap: "nowrap",
  gap: "sm",
});
const DimText = Text.withProps({ size: "sm", c: "dimmed" });
const ModalTitle = Text.withProps({ fw: 700, span: true });
// Heading above a review/summary group (New servers / Already exists / Import
// complete).
const GroupHeading = Text.withProps({ fw: 600, size: "sm" });
const AppModalLg = Modal.withProps({ size: "lg", centered: true });
const DetailError = Text.withProps({
  size: "xs",
  c: "var(--inspector-status-error)",
});
const ImportErrorAlert = Alert.withProps({
  color: "red",
  title: "导入没成功",
});
const ClientSelect = NativeSelect.withProps({ label: "客户端", flex: 1 });

/**
 * Source-picker dropdown options, derived from the strategy registry. A leading
 * empty option acts as the "nothing selected yet" placeholder (Import stays
 * disabled until a real client is chosen).
 */
const SOURCE_OPTIONS = [
  { value: "", label: "选一个客户端…" },
  ...IMPORT_STRATEGY_LIST.map((s) => ({ value: s.id, label: s.label })),
];

const RESOLUTION_DATA = [
  { value: "overwrite", label: "覆盖" },
  { value: "skip", label: "跳过" },
  { value: "rename", label: "改名" },
];

const ADDITION_DATA = [
  { value: "import", label: "导入" },
  { value: "skip", label: "跳过" },
];

/** Display label + badge color for each per-server import outcome. */
const OUTCOME_META: Record<
  ImportOutcome["status"],
  { label: string; color: string }
> = {
  added: { label: "已导入", color: "green" },
  overwritten: { label: "已覆盖", color: "blue" },
  renamed: { label: "已改名", color: "blue" },
  skipped: { label: "已跳过", color: "gray" },
  failed: { label: "没成功", color: "red" },
};

/**
 * Display shell for the "Import from client config" flow (#1348): a source picker /
 * file upload, a per-server review with conflict resolution, and an outcome
 * summary. All orchestration lives in `useImportClientConfig`.
 */
export function ServerImportConfigModal({
  opened,
  existingIds,
  onClose,
  onFetchSource,
  onAddServer,
  onUpdateServer,
}: ServerImportConfigModalProps) {
  const vm = useImportClientConfig({
    opened,
    existingIds,
    onFetchSource,
    onAddServer,
    onUpdateServer,
  });
  const { plan } = vm;

  return (
    <AppModalLg
      opened={opened}
      onClose={onClose}
      title={<ModalTitle>从客户端配置导入</ModalTitle>}
    >
      <SectionStack>
        {vm.error ? <ImportErrorAlert>{vm.error}</ImportErrorAlert> : null}
        {vm.notice ? <Alert variant="warning">{vm.notice}</Alert> : null}

        {vm.phase === "select" ? (
          <SectionStack>
            <DimText>
              从别的客户端导入 MCP 服务器。选一个已知客户端（在这台机器上读），或上传它的配置文件。
            </DimText>
            <SourceRow>
              <ClientSelect
                data={SOURCE_OPTIONS}
                value={vm.selectedType ?? ""}
                onChange={(e) =>
                  vm.setSelectedType(e.currentTarget.value || null)
                }
              />
              <Button
                disabled={!vm.selectedType}
                onClick={() => {
                  if (vm.selectedType) void vm.pickSource(vm.selectedType);
                }}
              >
                导入
              </Button>
              <FileButton
                accept="application/json,.json"
                onChange={(file) => void vm.pickFile(file)}
              >
                {(props) => (
                  <Button {...props} variant="default">
                    从文件…
                  </Button>
                )}
              </FileButton>
            </SourceRow>
          </SectionStack>
        ) : null}

        {vm.phase === "loading" ? (
          <Group gap="sm">
            <Loader size="sm" />
            <Text size="sm">处理中…</Text>
          </Group>
        ) : null}

        {vm.phase === "review" && plan ? (
          <SectionStack>
            {plan.additions.length > 0 ? (
              <Stack gap="xs">
                <GroupHeading>
                  新服务器（{plan.additions.length}）
                </GroupHeading>
                {plan.additions.map((a) => (
                  <RowGroup key={a.id}>
                    <Text size="sm">{a.id}</Text>
                    <SegmentedControl
                      size="xs"
                      data={ADDITION_DATA}
                      /* v8 ignore next -- the `?? "import"` fallback is dead:
                         the hook seeds additionActions[id] = "import" for every
                         addition before review renders, so the value is always
                         present. */
                      value={vm.additionActions[a.id] ?? "import"}
                      onChange={(value) =>
                        vm.setAdditionAction(a.id, value as AdditionAction)
                      }
                    />
                  </RowGroup>
                ))}
              </Stack>
            ) : null}

            {plan.conflicts.length > 0 ? (
              <Stack gap="xs">
                <GroupHeading>
                  已经有了（{plan.conflicts.length}）
                </GroupHeading>
                {plan.conflicts.map((conflict) => {
                  const res = vm.resolutions[conflict.id];
                  return (
                    <Stack key={conflict.id} gap="xs">
                      <RowGroup>
                        <Text size="sm">{conflict.id}</Text>
                        <SegmentedControl
                          size="xs"
                          data={RESOLUTION_DATA}
                          /* v8 ignore next -- the `res?.` / `?? "skip"`
                             fallback is dead: the hook seeds resolutions[id]
                             with action "skip" for every conflict before review
                             renders, so `res` and `res.action` are always
                             present. */
                          value={res?.action ?? "skip"}
                          onChange={(value) =>
                            vm.setResolution(
                              conflict.id,
                              value as ConflictResolution,
                            )
                          }
                        />
                      </RowGroup>
                      {res?.action === "rename" ? (
                        <TextInput
                          size="xs"
                          aria-label={`${conflict.id} 的新 id`}
                          value={res.renameTo}
                          error={vm.renameErrors[conflict.id]}
                          onChange={(e) =>
                            vm.setRenameTo(conflict.id, e.currentTarget.value)
                          }
                        />
                      ) : null}
                    </Stack>
                  );
                })}
              </Stack>
            ) : null}

            <Actions>
              <Button variant="default" onClick={vm.back}>
                返回
              </Button>
              <Button
                onClick={() => void vm.runImport()}
                disabled={!vm.canImport}
              >
                导入 {vm.importCount} 个服务器
              </Button>
            </Actions>
          </SectionStack>
        ) : null}

        {vm.phase === "summary" ? (
          <SectionStack>
            <GroupHeading>导入完成</GroupHeading>
            {vm.outcomes.map((o) => {
              const meta = OUTCOME_META[o.status];
              return (
                <Stack key={`${o.id}-${o.status}`} gap={2}>
                  <RowGroup>
                    <Text size="sm">{o.id}</Text>
                    <Badge color={meta.color} variant="light">
                      {meta.label}
                    </Badge>
                  </RowGroup>
                  {o.detail ? <DetailError>{o.detail}</DetailError> : null}
                </Stack>
              );
            })}
            <Actions>
              <Button onClick={onClose}>完成</Button>
            </Actions>
          </SectionStack>
        ) : null}
      </SectionStack>
    </AppModalLg>
  );
}
