import { describe, it, expect, vi } from "vitest";
import { renderWithMantine, screen } from "../../../test/renderWithMantine";
import userEvent from "@testing-library/user-event";
import { ListChangedIndicator } from "./ListChangedIndicator";

describe("ListChangedIndicator", () => {
  it("renders nothing when not visible", () => {
    renderWithMantine(
      <ListChangedIndicator visible={false} onRefresh={() => {}} />,
    );
    expect(screen.queryByText("列表有更新")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "刷新" }),
    ).not.toBeInTheDocument();
  });

  it("renders the message and refresh button when visible", () => {
    renderWithMantine(<ListChangedIndicator visible onRefresh={() => {}} />);
    expect(screen.getByText("列表有更新")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "刷新" })).toBeInTheDocument();
  });

  it("invokes onRefresh on click", async () => {
    const user = userEvent.setup();
    const onRefresh = vi.fn();
    renderWithMantine(<ListChangedIndicator visible onRefresh={onRefresh} />);
    await user.click(screen.getByRole("button", { name: "刷新" }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });
});
