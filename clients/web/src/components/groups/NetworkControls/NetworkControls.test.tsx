import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { renderWithMantine, screen } from "../../../test/renderWithMantine";
import { NetworkControls } from "./NetworkControls";

const baseProps = {
  filterText: "",
  visibleCategories: { auth: true, transport: true } as const,
  onFilterChange: vi.fn(),
  onToggleCategory: vi.fn(),
  onToggleAllCategories: vi.fn(),
};

describe("NetworkControls", () => {
  it("renders the title and inputs", () => {
    renderWithMantine(<NetworkControls {...baseProps} />);
    expect(screen.getByText("网络")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("搜索…")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "认证" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "传输" }),
    ).toBeInTheDocument();
  });

  it("fires onFilterChange when the user types", async () => {
    const user = userEvent.setup();
    const onFilterChange = vi.fn();
    renderWithMantine(
      <NetworkControls {...baseProps} onFilterChange={onFilterChange} />,
    );
    await user.type(screen.getByPlaceholderText("搜索…"), "x");
    expect(onFilterChange).toHaveBeenLastCalledWith("x");
  });

  it("clears the filter text when the clear button is clicked", async () => {
    const user = userEvent.setup();
    const onFilterChange = vi.fn();
    renderWithMantine(
      <NetworkControls
        {...baseProps}
        filterText="auth"
        onFilterChange={onFilterChange}
      />,
    );
    await user.click(screen.getByRole("button", { name: "清空" }));
    expect(onFilterChange).toHaveBeenCalledWith("");
  });

  it("reflects category visibility via aria-pressed", () => {
    renderWithMantine(
      <NetworkControls
        {...baseProps}
        visibleCategories={{ auth: true, transport: false }}
      />,
    );
    expect(screen.getByRole("button", { name: "认证" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "传输" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("fires onToggleCategory with inverted visibility when clicked", async () => {
    const user = userEvent.setup();
    const onToggleCategory = vi.fn();
    renderWithMantine(
      <NetworkControls {...baseProps} onToggleCategory={onToggleCategory} />,
    );
    await user.click(screen.getByRole("button", { name: "认证" }));
    expect(onToggleCategory).toHaveBeenCalledWith("auth", false);
  });

  it("toggles between Select All and Deselect All", () => {
    const { rerender } = renderWithMantine(<NetworkControls {...baseProps} />);
    expect(
      screen.getByRole("button", { name: "取消全选" }),
    ).toBeInTheDocument();
    rerender(
      <NetworkControls
        {...baseProps}
        visibleCategories={{ auth: false, transport: false }}
      />,
    );
    expect(
      screen.getByRole("button", { name: "全选" }),
    ).toBeInTheDocument();
  });

  it("fires onToggleAllCategories when the toggle button is clicked", async () => {
    const user = userEvent.setup();
    const onToggleAllCategories = vi.fn();
    renderWithMantine(
      <NetworkControls
        {...baseProps}
        onToggleAllCategories={onToggleAllCategories}
      />,
    );
    await user.click(screen.getByRole("button", { name: "取消全选" }));
    expect(onToggleAllCategories).toHaveBeenCalledTimes(1);
  });
});
