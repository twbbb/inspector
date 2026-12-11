import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { renderWithMantine, screen } from "../../../test/renderWithMantine";
import { ServerListControls } from "./ServerListControls";

const baseProps = {
  compact: false,
  serverCount: 0,
  onToggleList: vi.fn(),
  onAddManually: vi.fn(),
  onImportConfig: vi.fn(),
  onImportServerJson: vi.fn(),
  onExport: vi.fn(),
};

describe("ServerListControls", () => {
  it("hides the list toggle when there are no servers (Export + Add Servers remain)", () => {
    renderWithMantine(<ServerListControls {...baseProps} />);
    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(2);
    expect(screen.getByRole("button", { name: /导出/ })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /添加服务器/ }),
    ).toBeInTheDocument();
  });

  it("shows the list toggle alongside Export + Add Servers when servers exist", () => {
    renderWithMantine(<ServerListControls {...baseProps} serverCount={2} />);
    expect(screen.getAllByRole("button")).toHaveLength(3);
  });

  it("calls onToggleList when the list toggle is clicked", async () => {
    const user = userEvent.setup();
    const onToggleList = vi.fn();
    renderWithMantine(
      <ServerListControls
        {...baseProps}
        serverCount={1}
        onToggleList={onToggleList}
      />,
    );
    await user.click(
      screen.getByRole("button", { name: /全部展开|全部收起/ }),
    );
    expect(onToggleList).toHaveBeenCalledTimes(1);
  });

  it("disables Export when the list is empty (nothing to download)", () => {
    renderWithMantine(<ServerListControls {...baseProps} />);
    expect(screen.getByRole("button", { name: /导出/ })).toBeDisabled();
  });

  it("enables Export when at least one server exists", () => {
    renderWithMantine(<ServerListControls {...baseProps} serverCount={1} />);
    expect(screen.getByRole("button", { name: /导出/ })).not.toBeDisabled();
  });

  it("calls onExport when Export is clicked (with at least one server)", async () => {
    const user = userEvent.setup();
    const onExport = vi.fn();
    renderWithMantine(
      <ServerListControls {...baseProps} serverCount={1} onExport={onExport} />,
    );
    await user.click(screen.getByRole("button", { name: /导出/ }));
    expect(onExport).toHaveBeenCalledTimes(1);
  });
});
