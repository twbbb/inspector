import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import type { PromptMessage } from "@modelcontextprotocol/client";
import { renderWithMantine, screen } from "../../../test/renderWithMantine";
import { PromptMessagesDisplay } from "./PromptMessagesDisplay";

const messages: PromptMessage[] = [
  { role: "user", content: { type: "text", text: "hello" } },
  { role: "assistant", content: { type: "text", text: "hi there" } },
];

describe("PromptMessagesDisplay", () => {
  it("renders the empty state when there are no messages", () => {
    renderWithMantine(<PromptMessagesDisplay messages={[]} />);
    expect(screen.getByText("还没有消息")).toBeInTheDocument();
  });

  it("renders all messages with role labels", () => {
    renderWithMantine(<PromptMessagesDisplay messages={messages} />);
    expect(screen.getByText("[0] role: user")).toBeInTheDocument();
    expect(screen.getByText("[1] role: assistant")).toBeInTheDocument();
  });

  it("hides Copy All when no callback is provided", () => {
    renderWithMantine(<PromptMessagesDisplay messages={messages} />);
    expect(
      screen.queryByRole("button", { name: "全部复制" }),
    ).not.toBeInTheDocument();
  });

  it("hides Copy All when there are no messages even with the callback", () => {
    renderWithMantine(
      <PromptMessagesDisplay messages={[]} onCopyAll={() => {}} />,
    );
    expect(
      screen.queryByRole("button", { name: "全部复制" }),
    ).not.toBeInTheDocument();
  });

  it("invokes onCopyAll when Copy All is clicked", async () => {
    const user = userEvent.setup();
    const onCopyAll = vi.fn();
    renderWithMantine(
      <PromptMessagesDisplay messages={messages} onCopyAll={onCopyAll} />,
    );
    await user.click(screen.getByRole("button", { name: "全部复制" }));
    expect(onCopyAll).toHaveBeenCalledTimes(1);
  });

  it("renders a close button when onClose is provided and invokes it on click", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithMantine(
      <PromptMessagesDisplay messages={messages} onClose={onClose} />,
    );
    await user.click(screen.getByRole("button", { name: "关闭消息" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("does not render a close button when onClose is omitted", () => {
    renderWithMantine(<PromptMessagesDisplay messages={messages} />);
    expect(
      screen.queryByRole("button", { name: "关闭消息" }),
    ).not.toBeInTheDocument();
  });
});

// The `data-testid` the headless tab smoke waits on (#2148). It asserts the
// messages RENDERED, which `data-get-status="ok"` alone does not — that flips
// as soon as `prompts/get` resolves. Pinned here so a rename fails loudly in a
// unit test rather than as an opaque timeout in a five-minute gate.
describe("automation contract (#2148)", () => {
  it("exposes a stable data-testid on the panel", () => {
    renderWithMantine(<PromptMessagesDisplay messages={messages} />);
    expect(screen.getByTestId("prompt-messages")).toBeInTheDocument();
  });
});
