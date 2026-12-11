import {
  ActionIcon,
  Alert,
  Button,
  Divider,
  Group,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { ClearButton } from "../../elements/ClearButton/ClearButton";
import type { Root } from "@modelcontextprotocol/client";
import { listRowKey } from "../../../utils/listRowKey";

export type RootDraft = { name: string; uri: string };

export interface RootsTableProps {
  roots: Root[];
  newRootDraft: RootDraft;
  onRemoveRoot: (uri: string) => void;
  onNewRootDraftChange: (draft: RootDraft) => void;
  onAddRoot: () => void;
  onBrowse: () => void;
}

const HintText = Text.withProps({
  size: "sm",
  c: "dimmed",
});

const RemoveIcon = ActionIcon.withProps({
  color: "red",
  variant: "subtle",
});

const AddRootButton = Button.withProps({
  variant: "light",
  fullWidth: true,
});

export function RootsTable({
  roots,
  newRootDraft,
  onRemoveRoot,
  onNewRootDraftChange,
  onAddRoot,
  onBrowse,
}: RootsTableProps) {
  return (
    <Stack gap="md">
      <Title order={4}>根目录</Title>
      <HintText>连上的服务器能看到这些目录：</HintText>

      {roots.length > 0 && (
        <Table>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>名字</Table.Th>
              <Table.Th>URI</Table.Th>
              <Table.Th>操作</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {/* Keyed on position as well as URI: nothing dedupes the roots
                list, so the same URI can appear twice and collide (#2206). */}
            {roots.map((root, index) => (
              <Table.Tr key={listRowKey(root.uri, index)}>
                <Table.Td>{root.name}</Table.Td>
                <Table.Td>{root.uri}</Table.Td>
                <Table.Td>
                  <RemoveIcon onClick={() => onRemoveRoot(root.uri)}>
                    X
                  </RemoveIcon>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}

      <AddRootButton onClick={onAddRoot}>添加根目录</AddRootButton>

      <Divider />

      <Title order={5}>添加根目录：</Title>
      <TextInput
        label="名字"
        value={newRootDraft.name}
        onChange={(e) =>
          onNewRootDraftChange({
            ...newRootDraft,
            name: e.currentTarget.value,
          })
        }
        rightSectionPointerEvents="auto"
        rightSection={
          newRootDraft.name ? (
            <ClearButton
              onClick={() =>
                onNewRootDraftChange({ ...newRootDraft, name: "" })
              }
            />
          ) : null
        }
      />
      <TextInput
        label="URI"
        value={newRootDraft.uri}
        onChange={(e) =>
          onNewRootDraftChange({
            ...newRootDraft,
            uri: e.currentTarget.value,
          })
        }
        rightSectionPointerEvents="auto"
        rightSection={
          newRootDraft.uri ? (
            <ClearButton
              onClick={() => onNewRootDraftChange({ ...newRootDraft, uri: "" })}
            />
          ) : null
        }
      />
      <Group justify="flex-end">
        <Button variant="light" onClick={onBrowse}>
          浏览
        </Button>
        <Button onClick={onAddRoot}>添加</Button>
      </Group>

      <Alert variant="warning" title="注意">
        根目录会让服务器读到这些文件夹。只添加你放心让服务器访问的目录。
      </Alert>
    </Stack>
  );
}
