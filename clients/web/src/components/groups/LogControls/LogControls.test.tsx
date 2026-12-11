import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import type { LoggingLevel } from "@modelcontextprotocol/client";
import { renderWithMantine, screen } from "../../../test/renderWithMantine";
import { LogControls } from "./LogControls";

const allVisible: Record<LoggingLevel, boolean> = {
  debug: true,
  info: true,
  notice: true,
  warning: true,
  error: true,
  critical: true,
  alert: true,
  emergency: true,
};

const someVisible: Record<LoggingLevel, boolean> = {
  debug: false,
  info: false,
  notice: false,
  warning: true,
  error: true,
  critical: true,
  alert: true,
  emergency: true,
};

const baseProps = {
  currentLevel: "info" as LoggingLevel,
  filterText: "",
  visibleLevels: allVisible,
  onSetLevel: vi.fn(),
  onFilterChange: vi.fn(),
  onToggleLevel: vi.fn(),
  onToggleAllLevels: vi.fn(),
};

describe("LogControls", () => {
  it("renders the title and search input", () => {
    renderWithMantine(<LogControls {...baseProps} />);
    expect(screen.getByText("日志")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("搜索…")).toBeInTheDocument();
    expect(screen.getByText("设置当前级别")).toBeInTheDocument();
    expect(screen.getByText("按级别筛选")).toBeInTheDocument();
  });

  it("renders a button for each log level", () => {
    renderWithMantine(<LogControls {...baseProps} />);
    expect(screen.getByRole("button", { name: "调试" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "信息" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "通知" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "警告" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "出错" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "严重" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "警报" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "紧急" }),
    ).toBeInTheDocument();
  });

  it("displays the current active level in the select", () => {
    renderWithMantine(<LogControls {...baseProps} currentLevel="warning" />);
    const inputs = screen.getAllByDisplayValue("警告");
    expect(inputs.length).toBeGreaterThan(0);
  });

  it("invokes onFilterChange when typing in search", async () => {
    const user = userEvent.setup();
    const onFilterChange = vi.fn();
    renderWithMantine(
      <LogControls {...baseProps} onFilterChange={onFilterChange} />,
    );
    await user.type(screen.getByPlaceholderText("搜索…"), "x");
    expect(onFilterChange).toHaveBeenCalledWith("x");
  });

  it("clears the search via the clear button, invoking onFilterChange with empty string", async () => {
    const user = userEvent.setup();
    const onFilterChange = vi.fn();
    renderWithMantine(
      <LogControls
        {...baseProps}
        filterText="warn"
        onFilterChange={onFilterChange}
      />,
    );
    // The clear button only renders when filterText is non-empty (line 62).
    const clearButton = screen.getByRole("button", { name: "清空" });
    await user.click(clearButton);
    expect(onFilterChange).toHaveBeenCalledWith("");
  });

  it("invokes onSetLevel when Set is clicked", async () => {
    const user = userEvent.setup();
    const onSetLevel = vi.fn();
    renderWithMantine(
      <LogControls
        {...baseProps}
        currentLevel="warning"
        onSetLevel={onSetLevel}
      />,
    );
    await user.click(screen.getByRole("button", { name: "设置" }));
    expect(onSetLevel).toHaveBeenCalledWith("warning");
  });

  it("invokes onSetLevel when a level is selected from dropdown", async () => {
    const user = userEvent.setup();
    const onSetLevel = vi.fn();
    renderWithMantine(<LogControls {...baseProps} onSetLevel={onSetLevel} />);
    // Open the select dropdown
    const inputs = screen.getAllByDisplayValue("信息");
    await user.click(inputs[0]);
    const errorOption = await screen.findByRole("option", {
      name: "出错",
      hidden: true,
    });
    await user.click(errorOption);
    expect(onSetLevel).toHaveBeenCalledWith("error");
  });

  it("does not invoke onSetLevel when the dropdown selection is cleared", async () => {
    // The Select allows deselect (no allowDeselect override): clicking the
    // already-selected option fires onChange(null), exercising the falsy-`value`
    // arm of the guard (line 73) so onSetLevel is not called.
    const user = userEvent.setup();
    const onSetLevel = vi.fn();
    renderWithMantine(<LogControls {...baseProps} onSetLevel={onSetLevel} />);
    const inputs = screen.getAllByDisplayValue("信息");
    await user.click(inputs[0]);
    const infoOption = await screen.findByRole("option", {
      name: "信息",
      hidden: true,
    });
    await user.click(infoOption);
    expect(onSetLevel).not.toHaveBeenCalled();
  });

  it("renders Deselect All when all levels are visible", () => {
    renderWithMantine(<LogControls {...baseProps} />);
    expect(
      screen.getByRole("button", { name: "取消全选" }),
    ).toBeInTheDocument();
  });

  it("renders Select All when not all levels are visible", () => {
    renderWithMantine(
      <LogControls {...baseProps} visibleLevels={someVisible} />,
    );
    expect(
      screen.getByRole("button", { name: "全选" }),
    ).toBeInTheDocument();
  });

  it("invokes onToggleAllLevels when toggle-all button is clicked", async () => {
    const user = userEvent.setup();
    const onToggleAllLevels = vi.fn();
    renderWithMantine(
      <LogControls {...baseProps} onToggleAllLevels={onToggleAllLevels} />,
    );
    await user.click(screen.getByRole("button", { name: "取消全选" }));
    expect(onToggleAllLevels).toHaveBeenCalledTimes(1);
  });

  it("reflects level visibility via aria-pressed", () => {
    renderWithMantine(
      <LogControls {...baseProps} visibleLevels={someVisible} />,
    );
    expect(screen.getByRole("button", { name: "调试" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(screen.getByRole("button", { name: "警告" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("invokes onToggleLevel when a level button is clicked", async () => {
    const user = userEvent.setup();
    const onToggleLevel = vi.fn();
    renderWithMantine(
      <LogControls {...baseProps} onToggleLevel={onToggleLevel} />,
    );
    await user.click(screen.getByRole("button", { name: "调试" }));
    expect(onToggleLevel).toHaveBeenCalledWith("debug", false);
  });

  it("invokes onToggleLevel with true when an inactive level is clicked", async () => {
    const user = userEvent.setup();
    const onToggleLevel = vi.fn();
    renderWithMantine(
      <LogControls
        {...baseProps}
        visibleLevels={someVisible}
        onToggleLevel={onToggleLevel}
      />,
    );
    await user.click(screen.getByRole("button", { name: "调试" }));
    expect(onToggleLevel).toHaveBeenCalledWith("debug", true);
  });

  describe("modern era (#1629)", () => {
    it("replaces the legacy Set selector with the per-request control", () => {
      renderWithMantine(<LogControls {...baseProps} protocolEra="modern" />);
      // Legacy affordances are gone...
      expect(screen.queryByText("设置当前级别")).toBeNull();
      expect(screen.queryByRole("button", { name: "设置" })).toBeNull();
      // ...replaced by the per-request opt-in control + its explanation.
      expect(screen.getByText("每次请求的日志级别")).toBeInTheDocument();
      expect(
        screen.getByText(/logs arrive on the originating request/i),
      ).toBeInTheDocument();
      // Filter-by-level survives the era fork.
      expect(screen.getByText("按级别筛选")).toBeInTheDocument();
    });

    it("shows Off when not opted in", () => {
      renderWithMantine(
        <LogControls
          {...baseProps}
          protocolEra="modern"
          modernLogLevel={null}
        />,
      );
      expect(
        screen.getAllByDisplayValue("关（不要日志）").length,
      ).toBeGreaterThan(0);
    });

    it("shows the stamped level when opted in", () => {
      renderWithMantine(
        <LogControls
          {...baseProps}
          protocolEra="modern"
          modernLogLevel="warning"
        />,
      );
      expect(screen.getAllByDisplayValue("警告").length).toBeGreaterThan(0);
    });

    it("invokes onSetModernLogLevel with the chosen level", async () => {
      const user = userEvent.setup();
      const onSetModernLogLevel = vi.fn();
      renderWithMantine(
        <LogControls
          {...baseProps}
          protocolEra="modern"
          modernLogLevel={null}
          onSetModernLogLevel={onSetModernLogLevel}
        />,
      );
      await user.click(screen.getAllByDisplayValue("关（不要日志）")[0]);
      const errorOption = await screen.findByRole("option", {
        name: "出错",
        hidden: true,
      });
      await user.click(errorOption);
      expect(onSetModernLogLevel).toHaveBeenCalledWith("error");
    });

    it("invokes onSetModernLogLevel with null when Off is chosen", async () => {
      const user = userEvent.setup();
      const onSetModernLogLevel = vi.fn();
      renderWithMantine(
        <LogControls
          {...baseProps}
          protocolEra="modern"
          modernLogLevel="debug"
          onSetModernLogLevel={onSetModernLogLevel}
        />,
      );
      await user.click(screen.getAllByDisplayValue("调试")[0]);
      const offOption = await screen.findByRole("option", {
        name: "关（不要日志）",
        hidden: true,
      });
      await user.click(offOption);
      expect(onSetModernLogLevel).toHaveBeenCalledWith(null);
    });
  });
});
