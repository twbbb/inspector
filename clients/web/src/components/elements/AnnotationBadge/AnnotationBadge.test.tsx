import { describe, it, expect } from "vitest";
import { renderWithMantine, screen } from "../../../test/renderWithMantine";
import { AnnotationBadge } from "./AnnotationBadge";

describe("AnnotationBadge", () => {
  it("renders audience labels", () => {
    renderWithMantine(<AnnotationBadge facet="audience" value={["user"]} />);
    expect(screen.getByText("受众：user")).toBeInTheDocument();
  });

  it("joins multiple audience entries", () => {
    renderWithMantine(
      <AnnotationBadge facet="audience" value={["user", "assistant"]} />,
    );
    expect(screen.getByText("受众：user、assistant")).toBeInTheDocument();
  });

  it.each([
    [0.9, "优先级：高"],
    [0.5, "优先级：中"],
    [0.2, "优先级：低"],
  ])("maps priority %s to %s", (value, label) => {
    renderWithMantine(<AnnotationBadge facet="priority" value={value} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it.each([
    ["readOnlyHint", "只读"],
    ["destructiveHint", "有破坏性"],
    ["idempotentHint", "可重复"],
    ["openWorldHint", "会访问外部"],
    ["longRunHint", "耗时较长"],
  ] as const)("renders hint label for %s", (facet, label) => {
    renderWithMantine(<AnnotationBadge facet={facet} value={true} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });
});
