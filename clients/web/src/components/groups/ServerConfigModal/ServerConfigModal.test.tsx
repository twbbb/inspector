import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { waitFor, within } from "@testing-library/react";
import type { MCPServerConfig } from "@inspector/core/mcp/types.js";
import { renderWithMantine, screen } from "../../../test/renderWithMantine";
import { ServerConfigModal } from "./ServerConfigModal";

/** Find the "Clear" button living in the rightSection of `input`'s field. */
function clearButtonFor(input: HTMLElement): HTMLElement {
  const root =
    input.closest('[class*="mantine-TextInput-root"]') ??
    input.closest('[class*="Input-wrapper"]');
  return within(root as HTMLElement).getByRole("button", { name: "清空" });
}

describe("ServerConfigModal", () => {
  function base(overrides: Partial<{ existingIds: string[] }> = {}) {
    return {
      opened: true,
      mode: "add" as const,
      existingIds: overrides.existingIds ?? [],
      onClose: vi.fn(),
      onSubmit: vi.fn().mockResolvedValue(undefined),
    };
  }

  it("does not render when opened is false", () => {
    renderWithMantine(<ServerConfigModal {...base()} opened={false} />);
    expect(screen.queryByText("添加服务器")).not.toBeInTheDocument();
  });

  it("renders the add title and stdio fields by default", () => {
    renderWithMantine(<ServerConfigModal {...base()} />);
    expect(screen.getByText("添加服务器")).toBeInTheDocument();
    expect(screen.getByLabelText(/服务器 ID/)).toBeInTheDocument();
    expect(screen.getByLabelText(/命令/)).toBeInTheDocument();
    expect(screen.getByLabelText(/参数/)).toBeInTheDocument();
  });

  it("rejects an id containing illegal characters", async () => {
    const user = userEvent.setup({ delay: null });
    renderWithMantine(<ServerConfigModal {...base()} />);
    await user.type(screen.getByLabelText(/服务器 ID/), "bad id!");
    expect(
      screen.getByText(/字母、数字、连字符和下划线/),
    ).toBeInTheDocument();
  });

  it("flags duplicate ids against existingIds", async () => {
    const user = userEvent.setup({ delay: null });
    renderWithMantine(
      <ServerConfigModal {...base({ existingIds: ["alpha"] })} />,
    );
    await user.type(screen.getByLabelText(/服务器 ID/), "alpha");
    expect(screen.getByText(/已经有这个 id/)).toBeInTheDocument();
  });

  it("calls onSubmit with a valid stdio config", async () => {
    const user = userEvent.setup({ delay: null });
    const props = base();
    renderWithMantine(<ServerConfigModal {...props} />);

    await user.type(screen.getByLabelText(/服务器 ID/), "alpha");
    await user.type(screen.getByLabelText(/命令/), "node");
    await user.type(screen.getByLabelText(/参数/), "x.js\n--port=3000");
    await user.click(screen.getByRole("button", { name: /^添加$/ }));

    await waitFor(() => expect(props.onSubmit).toHaveBeenCalledOnce());
    expect(props.onSubmit).toHaveBeenCalledWith("alpha", {
      type: "stdio",
      command: "node",
      args: ["x.js", "--port=3000"],
    });
  });

  it("requires a command for stdio submission", async () => {
    const user = userEvent.setup({ delay: null });
    const props = base();
    renderWithMantine(<ServerConfigModal {...props} />);

    await user.type(screen.getByLabelText(/服务器 ID/), "alpha");
    await user.click(screen.getByRole("button", { name: /^添加$/ }));

    expect(screen.getByRole("alert")).toHaveTextContent(/要填命令/);
    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it("rejects malformed env lines", async () => {
    const user = userEvent.setup({ delay: null });
    const props = base();
    renderWithMantine(<ServerConfigModal {...props} />);

    await user.type(screen.getByLabelText(/服务器 ID/), "alpha");
    await user.type(screen.getByLabelText(/命令/), "node");
    await user.type(screen.getByLabelText(/环境变量/), "BAD_LINE");
    await user.click(screen.getByRole("button", { name: /^添加$/ }));

    expect(screen.getByRole("alert")).toHaveTextContent(/环境变量这一行不对/);
    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  // Mantine Select uses a portal-mounted dropdown that happy-dom doesn't
  // open reliably; we exercise the sse rendering branch by seeding the form
  // with an sse initialConfig (the same code path the Select onChange takes).

  it("renders url (and hides stdio fields) when transport is sse", () => {
    renderWithMantine(
      <ServerConfigModal
        {...base()}
        mode="edit"
        initialId="remote"
        initialConfig={{ type: "sse", url: "https://x.test/sse" }}
      />,
    );
    expect(screen.getByLabelText(/^URL/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Headers/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^命令/)).not.toBeInTheDocument();
  });

  it("submits an sse config with just the url (headers move to the settings form)", async () => {
    const user = userEvent.setup({ delay: null });
    const props = base();
    renderWithMantine(
      <ServerConfigModal
        {...props}
        mode="edit"
        initialId="remote"
        initialConfig={{ type: "sse", url: "" }}
      />,
    );

    await user.type(screen.getByLabelText(/^URL/), "https://x.test/sse");
    await user.click(screen.getByRole("button", { name: /^保存$/ }));

    await waitFor(() => expect(props.onSubmit).toHaveBeenCalledOnce());
    expect(props.onSubmit).toHaveBeenCalledWith("remote", {
      type: "sse",
      url: "https://x.test/sse",
    });
  });

  it("submits a streamable-http config", async () => {
    const user = userEvent.setup({ delay: null });
    const props = base();
    renderWithMantine(
      <ServerConfigModal
        {...props}
        mode="edit"
        initialId="http-srv"
        initialConfig={{ type: "streamable-http", url: "https://x.test/mcp" }}
      />,
    );
    await user.click(screen.getByRole("button", { name: /^保存$/ }));
    await waitFor(() => expect(props.onSubmit).toHaveBeenCalledOnce());
    expect(props.onSubmit).toHaveBeenCalledWith("http-srv", {
      type: "streamable-http",
      url: "https://x.test/mcp",
    });
  });

  it("loads the url from a streamable-http config", () => {
    renderWithMantine(
      <ServerConfigModal
        {...base()}
        mode="edit"
        initialId="http-srv"
        initialConfig={{
          type: "streamable-http",
          url: "https://x.test/mcp",
        }}
      />,
    );
    expect(screen.getByLabelText(/^URL/)).toHaveValue("https://x.test/mcp");
  });

  it("rejects an empty URL on sse submission", async () => {
    const user = userEvent.setup({ delay: null });
    const props = base();
    renderWithMantine(
      <ServerConfigModal
        {...props}
        mode="edit"
        initialId="remote"
        initialConfig={{ type: "sse", url: "" }}
      />,
    );
    await user.click(screen.getByRole("button", { name: /^保存$/ }));
    expect(screen.getByRole("alert")).toHaveTextContent(/要填 URL/);
    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it("pre-populates fields in edit mode", () => {
    const initialConfig: MCPServerConfig = {
      type: "stdio",
      command: "node",
      args: ["server.js"],
      env: { DEBUG: "1" },
      cwd: "/tmp/here",
    };
    renderWithMantine(
      <ServerConfigModal
        {...base()}
        mode="edit"
        initialId="alpha"
        initialConfig={initialConfig}
      />,
    );
    expect(screen.getByText("编辑服务器")).toBeInTheDocument();
    expect(screen.getByLabelText(/服务器 ID/)).toHaveValue("alpha");
    expect(screen.getByLabelText(/命令/)).toHaveValue("node");
    expect(screen.getByLabelText(/参数/)).toHaveValue("server.js");
    expect(screen.getByLabelText(/环境变量/)).toHaveValue("DEBUG=1");
    expect(screen.getByLabelText(/工作目录/)).toHaveValue(
      "/tmp/here",
    );
  });

  it("clears the id field in clone mode (everything else carries over)", () => {
    const initialConfig: MCPServerConfig = {
      type: "stdio",
      command: "node",
    };
    renderWithMantine(
      <ServerConfigModal
        {...base()}
        mode="clone"
        initialId="alpha"
        initialConfig={initialConfig}
      />,
    );
    expect(screen.getByText("复制服务器")).toBeInTheDocument();
    expect(screen.getByLabelText(/服务器 ID/)).toHaveValue("");
    expect(screen.getByLabelText(/命令/)).toHaveValue("node");
  });

  it("shows the error message and stays open when onSubmit rejects", async () => {
    const user = userEvent.setup({ delay: null });
    const props = {
      ...base(),
      onSubmit: vi.fn().mockRejectedValue(new Error("server full")),
    };
    renderWithMantine(<ServerConfigModal {...props} />);

    await user.type(screen.getByLabelText(/服务器 ID/), "alpha");
    await user.type(screen.getByLabelText(/命令/), "node");
    await user.click(screen.getByRole("button", { name: /^添加$/ }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/server full/);
    });
    expect(props.onClose).not.toHaveBeenCalled();
  });

  it("blocks submit and shows the id error message on bad-id submit click", async () => {
    const user = userEvent.setup({ delay: null });
    const props = base({ existingIds: ["alpha"] });
    renderWithMantine(<ServerConfigModal {...props} />);

    await user.type(screen.getByLabelText(/服务器 ID/), "alpha");
    await user.type(screen.getByLabelText(/命令/), "node");
    await user.click(screen.getByRole("button", { name: /^添加$/ }));

    expect(screen.getByRole("alert")).toHaveTextContent(/已经有这个 id/);
    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it("supports editing the working directory field", async () => {
    const user = userEvent.setup({ delay: null });
    const props = base();
    renderWithMantine(<ServerConfigModal {...props} />);

    await user.type(screen.getByLabelText(/服务器 ID/), "alpha");
    await user.type(screen.getByLabelText(/命令/), "node");
    await user.type(screen.getByLabelText(/工作目录/), "/tmp/cwd");
    await user.click(screen.getByRole("button", { name: /^添加$/ }));

    await waitFor(() => expect(props.onSubmit).toHaveBeenCalledOnce());
    expect(props.onSubmit).toHaveBeenCalledWith("alpha", {
      type: "stdio",
      command: "node",
      cwd: "/tmp/cwd",
    });
  });

  it("clears the Server ID field via its Clear button", async () => {
    const user = userEvent.setup({ delay: null });
    renderWithMantine(
      <ServerConfigModal
        {...base()}
        mode="edit"
        initialId="alpha"
        initialConfig={{ type: "stdio", command: "node" }}
      />,
    );
    const idInput = screen.getByLabelText(/服务器 ID/);
    expect(idInput).toHaveValue("alpha");
    await user.click(clearButtonFor(idInput));
    expect(idInput).toHaveValue("");
  });

  it("clears the Command field via its Clear button", async () => {
    const user = userEvent.setup({ delay: null });
    renderWithMantine(
      <ServerConfigModal
        {...base()}
        mode="edit"
        initialId="alpha"
        initialConfig={{ type: "stdio", command: "node" }}
      />,
    );
    const cmdInput = screen.getByLabelText(/命令/);
    expect(cmdInput).toHaveValue("node");
    await user.click(clearButtonFor(cmdInput));
    expect(cmdInput).toHaveValue("");
  });

  it("clears the URL field via its Clear button", async () => {
    const user = userEvent.setup({ delay: null });
    renderWithMantine(
      <ServerConfigModal
        {...base()}
        mode="edit"
        initialId="remote"
        initialConfig={{ type: "sse", url: "https://x.test/sse" }}
      />,
    );
    const urlInput = screen.getByLabelText(/^URL/);
    expect(urlInput).toHaveValue("https://x.test/sse");
    await user.click(clearButtonFor(urlInput));
    expect(urlInput).toHaveValue("");
  });

  it("clears the Arguments field via its Clear button", async () => {
    const user = userEvent.setup({ delay: null });
    renderWithMantine(
      <ServerConfigModal
        {...base()}
        mode="edit"
        initialId="alpha"
        initialConfig={{
          type: "stdio",
          command: "node",
          args: ["server.js", "--port=3000"],
        }}
      />,
    );
    const argsInput = screen.getByLabelText(/参数/);
    expect(argsInput).toHaveValue("server.js\n--port=3000");
    await user.click(clearButtonFor(argsInput));
    expect(argsInput).toHaveValue("");
  });

  it("clears the Environment field via its Clear button", async () => {
    const user = userEvent.setup({ delay: null });
    renderWithMantine(
      <ServerConfigModal
        {...base()}
        mode="edit"
        initialId="alpha"
        initialConfig={{
          type: "stdio",
          command: "node",
          env: { DEBUG: "1" },
        }}
      />,
    );
    const envInput = screen.getByLabelText(/环境变量/);
    expect(envInput).toHaveValue("DEBUG=1");
    await user.click(clearButtonFor(envInput));
    expect(envInput).toHaveValue("");
  });

  it("clears the Working directory field via its Clear button", async () => {
    const user = userEvent.setup({ delay: null });
    renderWithMantine(
      <ServerConfigModal
        {...base()}
        mode="edit"
        initialId="alpha"
        initialConfig={{
          type: "stdio",
          command: "node",
          cwd: "/tmp/here",
        }}
      />,
    );
    const cwdInput = screen.getByLabelText(/工作目录/);
    expect(cwdInput).toHaveValue("/tmp/here");
    await user.click(clearButtonFor(cwdInput));
    expect(cwdInput).toHaveValue("");
  });

  it("switches transport via the Transport select, revealing the URL field", async () => {
    const user = userEvent.setup({ delay: null });
    renderWithMantine(<ServerConfigModal {...base()} />);

    // Starts on stdio — Command is shown, URL is not.
    expect(screen.getByLabelText(/^命令/)).toBeInTheDocument();

    await user.click(screen.getByRole("textbox", { name: /传输方式/ }));
    const option = await screen.findByRole("option", {
      name: /SSE（旧版推送）/,
      hidden: true,
    });
    await user.click(option);

    // The onChange handler set transport to sse, so the URL field renders
    // and the stdio Command field is gone.
    expect(await screen.findByLabelText(/^URL/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/^命令/)).not.toBeInTheDocument();
  });

  it("requires a server id before submitting", async () => {
    const user = userEvent.setup({ delay: null });
    const props = base();
    renderWithMantine(<ServerConfigModal {...props} />);

    // No id typed at all — handleSubmit short-circuits on the empty id
    // before it ever validates the transport config.
    await user.type(screen.getByLabelText(/命令/), "node");
    await user.click(screen.getByRole("button", { name: /^添加$/ }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      /要填服务器 ID/,
    );
    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it("rejects an env line whose '=' is at the start (no key)", async () => {
    const user = userEvent.setup({ delay: null });
    const props = base();
    renderWithMantine(<ServerConfigModal {...props} />);

    await user.type(screen.getByLabelText(/服务器 ID/), "alpha");
    await user.type(screen.getByLabelText(/命令/), "node");
    // "=value" has the "=" at index 0 (eq === 0), the falsy-index guard.
    await user.type(screen.getByLabelText(/环境变量/), "=value");
    await user.click(screen.getByRole("button", { name: /^添加$/ }));

    expect(screen.getByRole("alert")).toHaveTextContent(/KEY=VALUE/);
    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it("discards in-progress edits when reopened, and leaves them alone while closed", async () => {
    const user = userEvent.setup({ delay: null });
    const props = base();
    const { rerender } = renderWithMantine(
      <ServerConfigModal {...props} opened={false} />,
    );

    // Open: the form is seeded from `initial`.
    rerender(<ServerConfigModal {...props} opened />);
    await user.type(screen.getByLabelText(/服务器 ID/), "alpha");
    expect(screen.getByLabelText(/服务器 ID/)).toHaveValue("alpha");

    // Close: nothing is reset while the modal is closed (it is unmounted, so
    // there is nothing to observe) — this exercises the closed-path guard.
    rerender(<ServerConfigModal {...props} opened={false} />);
    expect(screen.queryByText("添加服务器")).not.toBeInTheDocument();

    // Reopen: the abandoned "alpha" is gone.
    rerender(<ServerConfigModal {...props} opened />);
    expect(screen.getByLabelText(/服务器 ID/)).toHaveValue("");
  });

  it("calls onClose when Cancel is clicked", async () => {
    const user = userEvent.setup({ delay: null });
    const props = base();
    renderWithMantine(<ServerConfigModal {...props} />);
    await user.click(screen.getByRole("button", { name: /取消/ }));
    expect(props.onClose).toHaveBeenCalledOnce();
  });
});

describe("secret-storage footer (#1950 review r20)", () => {
  it("discloses where stdio env values will be kept", () => {
    // This dialog takes stdio `env` values, which are extracted into the
    // secret store exactly as Server Settings' are — so it is a secret-entry
    // surface. It had no disclosure at all, which made it the one place a
    // user could type a secret without being told where it goes.
    renderWithMantine(
      <ServerConfigModal
        opened
        mode="add"
        existingIds={[]}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        secretStorage={{
          kind: "memory",
          reason: "fallback",
          durable: false,
        }}
      />,
    );
    expect(screen.getByTestId("secret-storage-footer")).toHaveTextContent(
      "密钥： Memory (this session only)",
    );
  });

  it("renders no footer when the backend didn't report a store", () => {
    renderWithMantine(
      <ServerConfigModal
        opened
        mode="add"
        existingIds={[]}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );
    expect(screen.queryByTestId("secret-storage-footer")).toBeNull();
  });
});
