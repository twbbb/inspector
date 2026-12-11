import { Badge } from "@mantine/core";
import type { Role } from "@modelcontextprotocol/client";
import { filledBadgeColor } from "../filledBadgeColor";

export type AnnotationFacet =
  | "audience"
  | "priority"
  | "readOnlyHint"
  | "destructiveHint"
  | "idempotentHint"
  | "openWorldHint"
  | "longRunHint";

export interface AnnotationBadgeProps {
  facet: AnnotationFacet;
  value: Role[] | number | boolean;
}

const colorMap: Record<AnnotationFacet, string> = {
  audience: "blue",
  priority: "orange",
  readOnlyHint: "green",
  destructiveHint: "red",
  idempotentHint: "teal",
  openWorldHint: "grape",
  longRunHint: "yellow",
};

const FilledBadge = Badge.withProps({
  variant: "filled",
  fw: 500,
  autoContrast: true,
});

function formatLabel(
  facet: AnnotationFacet,
  value: Role[] | number | boolean,
): string {
  switch (facet) {
    case "audience":
      return `受众：${(value as Role[]).join("、")}`;
    case "priority": {
      const n = value as number;
      if (n >= 0.7) return "优先级：高";
      if (n >= 0.4) return "优先级：中";
      return "优先级：低";
    }
    case "readOnlyHint":
      return "只读";
    case "destructiveHint":
      return "有破坏性";
    case "idempotentHint":
      return "可重复";
    case "openWorldHint":
      return "会访问外部";
    case "longRunHint":
      return "耗时较长";
  }
}

export function AnnotationBadge({ facet, value }: AnnotationBadgeProps) {
  const color = filledBadgeColor(colorMap[facet]);
  // `autoContrast` picks black or white text per the fill's luminance in each
  // scheme, so the label stays legible (WCAG AA) on both the lighter light-mode
  // fills and the darker dark-mode `-filled` shades — unlike a fixed
  // scheme→black/white mapping, which inverted the contrast in dark mode.
  // Amber fills are pinned to shade 5 first (see `filledBadgeColor`).
  return <FilledBadge color={color}>{formatLabel(facet, value)}</FilledBadge>;
}
