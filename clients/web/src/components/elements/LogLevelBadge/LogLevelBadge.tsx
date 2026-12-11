import { Badge } from "@mantine/core";
import type { LoggingLevel } from "@modelcontextprotocol/client";
import { filledBadgeColor } from "../filledBadgeColor";

export interface LogLevelBadgeProps {
  level: LoggingLevel;
}

const levelColor: Record<LoggingLevel, string> = {
  debug: "gray",
  info: "blue",
  notice: "teal",
  warning: "yellow",
  error: "red",
  critical: "red",
  alert: "red",
  emergency: "red",
};

const levelLabel: Record<LoggingLevel, string> = {
  debug: "调试",
  info: "信息",
  notice: "通知",
  warning: "警告",
  error: "出错",
  critical: "严重",
  alert: "警报",
  emergency: "紧急",
};

const boldLevels: Set<LoggingLevel> = new Set(["alert", "emergency"]);

const FilledBadge = Badge.withProps({
  variant: "filled",
  autoContrast: true,
});

export function LogLevelBadge({ level }: LogLevelBadgeProps) {
  const fw = boldLevels.has(level) ? 500 : undefined;

  // `autoContrast` keeps the label legible (WCAG AA) on both the light-mode
  // fills and the darker dark-mode `-filled` shades — see AnnotationBadge.
  return (
    <FilledBadge color={filledBadgeColor(levelColor[level])} fw={fw}>
      {levelLabel[level]}
    </FilledBadge>
  );
}
