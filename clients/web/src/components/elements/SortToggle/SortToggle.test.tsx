import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { renderWithMantine, screen } from "../../../test/renderWithMantine";
import { SortToggle } from "./SortToggle";

describe("SortToggle", () => {
  it("renders the current value as the selected option", () => {
    renderWithMantine(<SortToggle value="newest-first" onChange={() => {}} />);
    expect(screen.getByDisplayValue("最新在前")).toBeInTheDocument();
  });

  it("renders 'Oldest First' when value is oldest-first", () => {
    renderWithMantine(<SortToggle value="oldest-first" onChange={() => {}} />);
    expect(screen.getByDisplayValue("最早在前")).toBeInTheDocument();
  });

  it("uses the default aria-label", () => {
    renderWithMantine(<SortToggle value="newest-first" onChange={() => {}} />);
    expect(
      screen.getByRole("textbox", { name: "排序方向" }),
    ).toBeInTheDocument();
  });

  it("honors a custom aria-label", () => {
    renderWithMantine(
      <SortToggle
        value="newest-first"
        onChange={() => {}}
        aria-label="Logs sort"
      />,
    );
    expect(
      screen.getByRole("textbox", { name: "Logs sort" }),
    ).toBeInTheDocument();
  });

  it("invokes onChange with the new direction when the user picks another option", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderWithMantine(<SortToggle value="newest-first" onChange={onChange} />);
    await user.click(screen.getByRole("textbox", { name: "排序方向" }));
    await user.click(await screen.findByText("最早在前"));
    expect(onChange).toHaveBeenCalledWith("oldest-first");
  });

  it("invokes onChange when picking the descending (newest-first) option", async () => {
    // Covers the `value === "newest-first"` arm of the isSortDirection guard.
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderWithMantine(<SortToggle value="oldest-first" onChange={onChange} />);
    await user.click(screen.getByRole("textbox", { name: "排序方向" }));
    await user.click(await screen.findByText("最新在前"));
    expect(onChange).toHaveBeenCalledWith("newest-first");
  });

  it("does not invoke onChange when re-selecting the already-current option", async () => {
    // allowDeselect={false} means clicking the selected option is a no-op:
    // Mantine does not fire onChange, so the parent callback stays silent.
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderWithMantine(<SortToggle value="newest-first" onChange={onChange} />);
    await user.click(screen.getByRole("textbox", { name: "排序方向" }));
    await user.click(await screen.findByText("最新在前"));
    expect(onChange).not.toHaveBeenCalled();
  });
});
