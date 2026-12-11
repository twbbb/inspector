import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import type {
  CreateMessageRequestParams,
  CreateMessageResult,
} from "@modelcontextprotocol/client";
import { renderWithMantine, screen } from "../../../test/renderWithMantine";
import { SamplingRequestPanel } from "./SamplingRequestPanel";

const simpleRequest: CreateMessageRequestParams = {
  messages: [
    {
      role: "user",
      content: { type: "text", text: "What is the capital of France?" },
    },
  ],
  maxTokens: 1024,
};

const fullRequest: CreateMessageRequestParams = {
  messages: [
    {
      role: "user",
      content: { type: "text", text: "Write a haiku about programming." },
    },
  ],
  maxTokens: 2048,
  modelPreferences: {
    hints: [{ name: "claude-sonnet-4" }, { name: "gpt-4" }],
    costPriority: 0.2,
    speedPriority: 0.5,
    intelligencePriority: 0.9,
  },
  stopSequences: ["END"],
  temperature: 0.7,
  includeContext: "thisServer",
};

const blankDraft: CreateMessageResult = {
  role: "assistant",
  model: "claude-sonnet-4-20250514",
  content: { type: "text", text: "" },
};

const imageDraft: CreateMessageResult = {
  role: "assistant",
  model: "claude-sonnet-4-20250514",
  content: { type: "image", data: "abc", mimeType: "image/png" },
};

const baseProps = {
  onResultChange: vi.fn(),
  onSend: vi.fn(),
  onReject: vi.fn(),
};

describe("SamplingRequestPanel", () => {
  it("renders the helper text and message section", () => {
    renderWithMantine(
      <SamplingRequestPanel
        {...baseProps}
        request={simpleRequest}
        draftResult={blankDraft}
      />,
    );
    expect(
      screen.getByText("服务端在要一段模型补全。"),
    ).toBeInTheDocument();
    expect(screen.getByText("消息：")).toBeInTheDocument();
    expect(
      screen.getByText("What is the capital of France?"),
    ).toBeInTheDocument();
  });

  it("renders 'not specified' for missing optional params", () => {
    renderWithMantine(
      <SamplingRequestPanel
        {...baseProps}
        request={{ messages: [] } as never}
        draftResult={blankDraft}
      />,
    );
    expect(screen.getByText("最大 token： 未指定")).toBeInTheDocument();
    expect(
      screen.getByText("停止词： 未指定"),
    ).toBeInTheDocument();
    expect(screen.getByText("温度： 未指定")).toBeInTheDocument();
  });

  it("renders model preferences with hints, priorities, and includeContext", () => {
    renderWithMantine(
      <SamplingRequestPanel
        {...baseProps}
        request={fullRequest}
        draftResult={blankDraft}
      />,
    );
    expect(screen.getByText("模型偏好：")).toBeInTheDocument();
    expect(screen.getByText("claude-sonnet-4")).toBeInTheDocument();
    expect(screen.getByText("gpt-4")).toBeInTheDocument();
    expect(screen.getByText("费用优先级： 低（0.2）")).toBeInTheDocument();
    expect(
      screen.getByText("速度优先级： 中（0.5）"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("智能优先级： 高（0.9）"),
    ).toBeInTheDocument();
    expect(screen.getByText("最大 token： 2048")).toBeInTheDocument();
    expect(screen.getByText('停止词： ["END"]')).toBeInTheDocument();
    expect(screen.getByText("温度： 0.7")).toBeInTheDocument();
    expect(screen.getByText("附带上下文：")).toBeInTheDocument();
    expect(screen.getByText("thisServer")).toBeInTheDocument();
  });

  it("does not render preferences container when modelPreferences is absent", () => {
    renderWithMantine(
      <SamplingRequestPanel
        {...baseProps}
        request={simpleRequest}
        draftResult={blankDraft}
      />,
    );
    expect(screen.queryByText("模型偏好：")).not.toBeInTheDocument();
  });

  it("does not render Hints row when hints are absent", () => {
    renderWithMantine(
      <SamplingRequestPanel
        {...baseProps}
        request={{
          ...simpleRequest,
          modelPreferences: { costPriority: 0.5 },
        }}
        draftResult={blankDraft}
      />,
    );
    expect(screen.getByText("模型偏好：")).toBeInTheDocument();
    expect(screen.queryByText("提示：")).not.toBeInTheDocument();
  });

  it("renders the response textarea pre-populated for text drafts", () => {
    const filledDraft: CreateMessageResult = {
      ...blankDraft,
      content: { type: "text", text: "filled draft" },
    };
    renderWithMantine(
      <SamplingRequestPanel
        {...baseProps}
        request={simpleRequest}
        draftResult={filledDraft}
      />,
    );
    expect(screen.getByDisplayValue("filled draft")).toBeInTheDocument();
  });

  it("renders an empty textarea for non-text draft content", () => {
    renderWithMantine(
      <SamplingRequestPanel
        {...baseProps}
        request={simpleRequest}
        draftResult={imageDraft}
      />,
    );
    const textarea = screen.getByRole("textbox", {
      name: "回复",
    }) as HTMLTextAreaElement;
    expect(textarea.value).toBe("");
  });

  it("invokes onResultChange when typing into the response textarea", async () => {
    const user = userEvent.setup();
    const onResultChange = vi.fn();
    renderWithMantine(
      <SamplingRequestPanel
        {...baseProps}
        request={simpleRequest}
        draftResult={blankDraft}
        onResultChange={onResultChange}
      />,
    );
    const textareas = screen.getAllByRole("textbox");
    await user.type(textareas[0], "x");
    expect(onResultChange).toHaveBeenCalled();
    const last = onResultChange.mock.calls.at(-1)?.[0];
    expect(last.content).toEqual({ type: "text", text: "x" });
  });

  it("invokes onResultChange when typing into the model input", async () => {
    const user = userEvent.setup();
    const onResultChange = vi.fn();
    renderWithMantine(
      <SamplingRequestPanel
        {...baseProps}
        request={simpleRequest}
        draftResult={blankDraft}
        onResultChange={onResultChange}
      />,
    );
    await user.type(screen.getByLabelText("使用的模型"), "x");
    expect(onResultChange).toHaveBeenCalled();
  });

  it("invokes onSend and onReject when their buttons are clicked", async () => {
    const user = userEvent.setup();
    const onSend = vi.fn();
    const onReject = vi.fn();
    renderWithMantine(
      <SamplingRequestPanel
        {...baseProps}
        request={simpleRequest}
        draftResult={blankDraft}
        onSend={onSend}
        onReject={onReject}
      />,
    );
    await user.click(screen.getByRole("button", { name: "发送回复" }));
    await user.click(screen.getByRole("button", { name: "拒绝" }));
    expect(onSend).toHaveBeenCalledTimes(1);
    expect(onReject).toHaveBeenCalledTimes(1);
  });

  it("clears the response textarea via its Clear button", async () => {
    const user = userEvent.setup();
    const onResultChange = vi.fn();
    const filledDraft: CreateMessageResult = {
      role: "assistant",
      model: "",
      content: { type: "text", text: "some response" },
    };
    renderWithMantine(
      <SamplingRequestPanel
        {...baseProps}
        request={simpleRequest}
        draftResult={filledDraft}
        onResultChange={onResultChange}
      />,
    );
    // Only the textarea is populated, so there is a single Clear button.
    await user.click(screen.getByRole("button", { name: "清空" }));
    expect(onResultChange).toHaveBeenCalledWith({
      ...filledDraft,
      content: { type: "text", text: "" },
    });
  });

  it("clears the Model Used input via its Clear button", async () => {
    const user = userEvent.setup();
    const onResultChange = vi.fn();
    // model populated, content empty → only the model Clear button renders.
    renderWithMantine(
      <SamplingRequestPanel
        {...baseProps}
        request={simpleRequest}
        draftResult={blankDraft}
        onResultChange={onResultChange}
      />,
    );
    await user.click(screen.getByRole("button", { name: "清空" }));
    expect(onResultChange).toHaveBeenCalledWith({ ...blankDraft, model: "" });
  });

  it("displays the existing stopReason in the Select", () => {
    renderWithMantine(
      <SamplingRequestPanel
        {...baseProps}
        request={simpleRequest}
        draftResult={{ ...blankDraft, stopReason: "endTurn" }}
      />,
    );
    const inputs = screen.getAllByDisplayValue("endTurn");
    expect(inputs.length).toBeGreaterThan(0);
  });
});
