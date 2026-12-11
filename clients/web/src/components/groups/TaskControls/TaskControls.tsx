import { Button, Group, Select, Stack, TextInput, Title } from "@mantine/core";
import { ClearButton } from "../../elements/ClearButton/ClearButton";
import type { TaskStatus } from "@modelcontextprotocol/client";

// h2 under the page's visually hidden h1 (#2827), sized as the h4 it was so
// the look is unchanged; sections below it are h3 (axe `heading-order`).
const PanelHeading = Title.withProps({ order: 2, size: "h4" });

// h3: a section under this screen's h2 panel heading (#2827), sized as the h5
// it was so the look is unchanged.
const SubHeading = Title.withProps({ order: 3, size: "h5" });

const STATUS_OPTIONS: { value: TaskStatus; label: string }[] = [
  { value: "working", label: "正在做" },
  { value: "input_required", label: "需要输入" },
  { value: "completed", label: "已完成" },
  { value: "failed", label: "没成功" },
  { value: "cancelled", label: "已取消" },
];

const ToolbarButton = Button.withProps({
  variant: "subtle",
  size: "sm",
});

const HeaderRow = Group.withProps({
  flex: 1,
  justify: "space-between",
});

const SearchInput = TextInput.withProps({
  placeholder: "搜索…",
  rightSectionPointerEvents: "auto",
});

// h3 (not h6) to sit one level below the screen's h2 heading (#2827; avoids
// an axe `heading-order` skip); `size="h6"` preserves the visual size.
const FilterTitle = Title.withProps({
  order: 3,
  size: "h6",
});

const StatusSelect = Select.withProps({
  placeholder: "全部状态",
  clearable: true,
});

export interface TaskControlsProps {
  searchText: string;
  statusFilter?: TaskStatus;
  onSearchChange: (text: string) => void;
  onStatusFilterChange: (status: TaskStatus | undefined) => void;
  onRefresh: () => void;
}

export function TaskControls({
  searchText,
  statusFilter,
  onSearchChange,
  onStatusFilterChange,
  onRefresh,
}: TaskControlsProps) {
  return (
    <Stack gap="md">
      <HeaderRow>
        <PanelHeading>任务</PanelHeading>
        <ToolbarButton onClick={onRefresh}>刷新</ToolbarButton>
      </HeaderRow>
      <SubHeading>搜索</SubHeading>
      <SearchInput
        value={searchText}
        onChange={(event) => onSearchChange(event.currentTarget.value)}
        rightSection={
          searchText ? <ClearButton onClick={() => onSearchChange("")} /> : null
        }
      />

      <FilterTitle>按状态筛选</FilterTitle>
      <StatusSelect
        data={STATUS_OPTIONS}
        value={statusFilter ?? null}
        onChange={(value) =>
          onStatusFilterChange(
            STATUS_OPTIONS.some((option) => option.value === value)
              ? (value as TaskStatus)
              : undefined,
          )
        }
      />
    </Stack>
  );
}
