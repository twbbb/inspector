import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { renderWithMantine, screen } from "../../../test/renderWithMantine";
import { ClearOAuthConfirmModal } from "./ClearOAuthConfirmModal";

describe("ClearOAuthConfirmModal", () => {
  it("does not render when closed", () => {
    renderWithMantine(
      <ClearOAuthConfirmModal
        opened={false}
        serverName="remote"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(screen.queryByText(/确定要清除吗/)).not.toBeInTheDocument();
  });

  it("asks for confirmation, naming the server", () => {
    renderWithMantine(
      <ClearOAuthConfirmModal
        opened
        serverName="remote"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(screen.getByRole("dialog", { name: "清除登录状态" })).toBeVisible();
    expect(screen.getByText(/确定要清除吗/)).toBeInTheDocument();
    expect(screen.getByText("remote")).toBeInTheDocument();
  });

  it("says the session will disconnect by default", () => {
    renderWithMantine(
      <ClearOAuthConfirmModal
        opened
        serverName="remote"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(screen.getByText(/当前连接会断开/)).toBeInTheDocument();
  });

  it("says only that the stored state goes when nothing disconnects", () => {
    renderWithMantine(
      <ClearOAuthConfirmModal
        opened
        serverName="remote"
        disconnects={false}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(screen.queryByText(/会断开/)).not.toBeInTheDocument();
    expect(screen.getByText(/连接时会再走一遍授权/)).toBeInTheDocument();
  });

  it("says the grant will be revoked by default (#3099)", () => {
    renderWithMantine(
      <ClearOAuthConfirmModal
        opened
        serverName="remote"
        disconnects={false}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(
      screen.getByText(/授权也会撤掉/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/仍然有效/)).not.toBeInTheDocument();
  });

  it("warns that issued tokens stay valid when revoke on clear is off (#3099)", () => {
    renderWithMantine(
      <ClearOAuthConfirmModal
        opened
        serverName="remote"
        revokes={false}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(screen.queryByText(/授权也会撤掉/)).not.toBeInTheDocument();
    expect(
      screen.getByText(/已经发出的 token 在过期前仍然有效/),
    ).toBeInTheDocument();
    expect(screen.getByText(/当前连接会断开/)).toBeInTheDocument();
  });

  it("confirms with the Clear OAuth button", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    renderWithMantine(
      <ClearOAuthConfirmModal
        opened
        serverName="remote"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    await user.click(screen.getByRole("button", { name: "清除登录状态" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("cancels with the Cancel button", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    renderWithMantine(
      <ClearOAuthConfirmModal
        opened
        serverName="remote"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    await user.click(screen.getByRole("button", { name: "取消" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
