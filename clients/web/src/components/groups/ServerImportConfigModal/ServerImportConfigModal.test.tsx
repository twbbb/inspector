import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import {
  renderWithMantine,
  screen,
  waitFor,
  within,
} from "../../../test/renderWithMantine";
import type { ImportSourceResult } from "@inspector/core/mcp/import/index.js";
import { ServerImportConfigModal } from "./ServerImportConfigModal";

const sourceWithConflict: ImportSourceResult = {
  type: "cursor",
  found: true,
  path: "/home/u/.cursor/mcp.json",
  searched: ["/home/u/.cursor/mcp.json"],
  config: {
    mcpServers: {
      alpha: { type: "stdio", command: "a" },
      existing: { type: "stdio", command: "e" },
    },
  },
};

interface Handlers {
  onClose: ReturnType<typeof vi.fn>;
  onFetchSource: ReturnType<typeof vi.fn>;
  onAddServer: ReturnType<typeof vi.fn>;
  onUpdateServer: ReturnType<typeof vi.fn>;
}

function setup(
  fetchResult: ImportSourceResult | Error = sourceWithConflict,
  existingIds: string[] = ["existing"],
): Handlers & { container: HTMLElement } {
  const onClose = vi.fn();
  const onFetchSource = vi.fn(() =>
    fetchResult instanceof Error
      ? Promise.reject(fetchResult)
      : Promise.resolve(fetchResult),
  );
  const onAddServer = vi.fn().mockResolvedValue(undefined);
  const onUpdateServer = vi.fn().mockResolvedValue(undefined);
  const { container } = renderWithMantine(
    <ServerImportConfigModal
      opened
      existingIds={existingIds}
      onClose={onClose}
      onFetchSource={onFetchSource}
      onAddServer={onAddServer}
      onUpdateServer={onUpdateServer}
    />,
  );
  return { onClose, onFetchSource, onAddServer, onUpdateServer, container };
}

/** Choose a client in the source dropdown and click Import. */
async function pickClientAndImport(
  user: ReturnType<typeof userEvent.setup>,
  label: string,
) {
  await user.selectOptions(screen.getByLabelText("客户端"), label);
  await user.click(screen.getByRole("button", { name: "导入" }));
}

describe("ServerImportConfigModal", () => {
  it("renders nothing when closed", () => {
    renderWithMantine(
      <ServerImportConfigModal
        opened={false}
        existingIds={[]}
        onClose={vi.fn()}
        onFetchSource={vi.fn()}
        onAddServer={vi.fn()}
        onUpdateServer={vi.fn()}
      />,
    );
    expect(
      screen.queryByText("从客户端配置导入"),
    ).not.toBeInTheDocument();
  });

  it("renders a client dropdown, an Import button, and a file picker", () => {
    setup();
    // Import is disabled until a client is chosen.
    expect(screen.getByRole("button", { name: "导入" })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: /从文件/ }),
    ).toBeInTheDocument();
    // The dropdown exposes every strategy as an option.
    for (const label of ["Claude Desktop", "Cursor", "Cline", "VS Code"]) {
      expect(screen.getByRole("option", { name: label })).toBeInTheDocument();
    }
  });

  it("enables Import once a client is selected", async () => {
    const user = userEvent.setup({ delay: null });
    setup();
    await user.selectOptions(screen.getByLabelText("客户端"), "Cursor");
    expect(screen.getByRole("button", { name: "导入" })).toBeEnabled();
  });

  it("fetches a source and shows additions + conflicts in review", async () => {
    const user = userEvent.setup({ delay: null });
    const h = setup();
    await pickClientAndImport(user, "Cursor");
    await waitFor(() =>
      expect(screen.getByText("新服务器（1）")).toBeInTheDocument(),
    );
    expect(h.onFetchSource).toHaveBeenCalledWith("cursor");
    expect(screen.getByText("alpha")).toBeInTheDocument();
    expect(screen.getByText("已经有了（1）")).toBeInTheDocument();
    expect(screen.getByText("existing")).toBeInTheDocument();
  });

  it("imports additions and skips conflicts by default", async () => {
    const user = userEvent.setup({ delay: null });
    const h = setup();
    await pickClientAndImport(user, "Cursor");
    await waitFor(() => screen.getByText("新服务器（1）"));
    // Default: 1 addition + 0 non-skipped conflicts.
    await user.click(screen.getByRole("button", { name: /导入 1 个服务器/ }));
    await waitFor(() =>
      expect(screen.getByText("导入完成")).toBeInTheDocument(),
    );
    expect(h.onAddServer).toHaveBeenCalledWith("alpha", {
      type: "stdio",
      command: "a",
    });
    expect(h.onUpdateServer).not.toHaveBeenCalled();
    const addedRow = screen.getByText("alpha").parentElement as HTMLElement;
    expect(within(addedRow).getByText("已导入")).toBeInTheDocument();
    const skippedRow = screen.getByText("existing")
      .parentElement as HTMLElement;
    expect(within(skippedRow).getByText("已跳过")).toBeInTheDocument();
  });

  it("lets the user skip an individual new server", async () => {
    const user = userEvent.setup({ delay: null });
    setup();
    await pickClientAndImport(user, "Cursor");
    await waitFor(() => screen.getByText("新服务器（1）"));
    // Toggle the new server "alpha" to Skip (its row's segmented control).
    const alphaRow = screen.getByText("alpha").parentElement as HTMLElement;
    await user.click(within(alphaRow).getByText("跳过"));
    // alpha skipped + conflict "existing" skipped by default → nothing to import.
    expect(
      screen.getByRole("button", { name: /导入 0 个服务器/ }),
    ).toBeDisabled();
  });

  it("skips a deselected new server while still importing others", async () => {
    const user = userEvent.setup({ delay: null });
    const h = setup();
    await pickClientAndImport(user, "Cursor");
    await waitFor(() => screen.getByText("新服务器（1）"));
    const alphaRow = screen.getByText("alpha").parentElement as HTMLElement;
    await user.click(within(alphaRow).getByText("跳过"));
    // Overwrite the conflict so there's still one server to import.
    await user.click(screen.getByText("覆盖"));
    await user.click(screen.getByRole("button", { name: /导入 1 个服务器/ }));
    await waitFor(() => screen.getByText("导入完成"));
    expect(h.onAddServer).not.toHaveBeenCalled();
    expect(h.onUpdateServer).toHaveBeenCalledWith("existing", "existing", {
      type: "stdio",
      command: "e",
    });
    const alphaSummaryRow = screen.getByText("alpha")
      .parentElement as HTMLElement;
    expect(within(alphaSummaryRow).getByText("已跳过")).toBeInTheDocument();
  });

  it("overwrites a conflict when chosen", async () => {
    const user = userEvent.setup({ delay: null });
    const h = setup();
    await pickClientAndImport(user, "Cursor");
    await waitFor(() => screen.getByText("已经有了（1）"));
    await user.click(screen.getByText("覆盖"));
    await user.click(screen.getByRole("button", { name: /导入 2 个服务器/ }));
    await waitFor(() => screen.getByText("导入完成"));
    expect(h.onUpdateServer).toHaveBeenCalledWith("existing", "existing", {
      type: "stdio",
      command: "e",
    });
  });

  it("renames a conflict to the supplied id", async () => {
    const user = userEvent.setup({ delay: null });
    const h = setup();
    await pickClientAndImport(user, "Cursor");
    await waitFor(() => screen.getByText("已经有了（1）"));
    await user.click(screen.getByText("改名"));
    const renameInput = screen.getByLabelText("existing 的新 id");
    // Default rename value is existing-2.
    expect((renameInput as HTMLInputElement).value).toBe("existing-2");
    await user.clear(renameInput);
    await user.type(renameInput, "existing-copy");
    await user.click(screen.getByRole("button", { name: /导入 2 个服务器/ }));
    await waitFor(() => screen.getByText("导入完成"));
    expect(h.onAddServer).toHaveBeenCalledWith("existing-copy", {
      type: "stdio",
      command: "e",
    });
  });

  it("flags an invalid/colliding rename target and blocks import", async () => {
    const user = userEvent.setup({ delay: null });
    setup();
    await pickClientAndImport(user, "Cursor");
    await waitFor(() => screen.getByText("已经有了（1）"));
    await user.click(screen.getByText("改名"));
    const renameInput = screen.getByLabelText("existing 的新 id");

    // Collides with the incoming addition "alpha".
    await user.clear(renameInput);
    await user.type(renameInput, "alpha");
    expect(await screen.findByText(/already in use/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /导入 \d 个服务器/ }),
    ).toBeDisabled();

    // Invalid characters.
    await user.clear(renameInput);
    await user.type(renameInput, "bad id!");
    expect(
      await screen.findByText(/letters, numbers, hyphens/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /导入 \d 个服务器/ }),
    ).toBeDisabled();

    // A unique, valid id clears the error and re-enables import.
    await user.clear(renameInput);
    await user.type(renameInput, "existing-copy");
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /导入 2 个服务器/ }),
      ).toBeEnabled(),
    );
  });

  it("reports a per-server failure in the summary", async () => {
    const user = userEvent.setup({ delay: null });
    const h = setup();
    h.onAddServer.mockRejectedValueOnce(new Error("boom"));
    await pickClientAndImport(user, "Cursor");
    await waitFor(() => screen.getByText("新服务器（1）"));
    await user.click(screen.getByRole("button", { name: /导入 1 个服务器/ }));
    await waitFor(() => screen.getByText("导入完成"));
    const failedRow = screen.getByText("alpha").parentElement as HTMLElement;
    expect(within(failedRow).getByText("没成功")).toBeInTheDocument();
    expect(screen.getByText("boom")).toBeInTheDocument();
  });

  it("shows the searched-paths notice when no config is found", async () => {
    const user = userEvent.setup({ delay: null });
    setup({
      type: "cursor",
      found: false,
      searched: ["/home/u/.cursor/mcp.json"],
    });
    await pickClientAndImport(user, "Cursor");
    await waitFor(() =>
      expect(screen.getByText(/No config found/)).toBeInTheDocument(),
    );
  });

  it("shows an error when the source has a parse error", async () => {
    const user = userEvent.setup({ delay: null });
    setup({
      type: "cursor",
      found: true,
      error: "Invalid JSON: bad",
      searched: ["/home/u/.cursor/mcp.json"],
    });
    await pickClientAndImport(user, "Cursor");
    await waitFor(() =>
      expect(screen.getByText(/Invalid JSON: bad/)).toBeInTheDocument(),
    );
  });

  it("shows an error when the fetch rejects", async () => {
    const user = userEvent.setup({ delay: null });
    setup(new Error("network down"));
    await pickClientAndImport(user, "Cursor");
    await waitFor(() =>
      expect(screen.getByText(/network down/)).toBeInTheDocument(),
    );
  });

  it("parses an uploaded file (mcpServers) into review", async () => {
    const user = userEvent.setup({ delay: null });
    setup();
    const file = new File(
      [JSON.stringify({ mcpServers: { fromfile: { command: "x" } } })],
      "mcp.json",
      { type: "application/json" },
    );
    const input = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    await user.upload(input, file);
    await waitFor(() =>
      expect(screen.getByText("fromfile")).toBeInTheDocument(),
    );
  });

  it("parses an uploaded VS Code file (servers) into review", async () => {
    const user = userEvent.setup({ delay: null });
    setup();
    const file = new File(
      [JSON.stringify({ servers: { vscodesrv: { command: "x" } } })],
      "mcp.json",
      { type: "application/json" },
    );
    const input = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    await user.upload(input, file);
    await waitFor(() =>
      expect(screen.getByText("vscodesrv")).toBeInTheDocument(),
    );
  });

  it("shows an error for an unparseable uploaded file", async () => {
    const user = userEvent.setup({ delay: null });
    setup();
    const file = new File(["{not json"], "mcp.json", {
      type: "application/json",
    });
    const input = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    await user.upload(input, file);
    await waitFor(() =>
      expect(screen.getByText(/Invalid JSON/)).toBeInTheDocument(),
    );
  });

  it("reports when the selected source has no servers", async () => {
    const user = userEvent.setup({ delay: null });
    setup({
      type: "cursor",
      found: true,
      searched: [],
      config: { mcpServers: {} },
    });
    await pickClientAndImport(user, "Cursor");
    await waitFor(() =>
      expect(screen.getByText(/No servers found/)).toBeInTheDocument(),
    );
  });

  it("reflects the chosen client as the dropdown value", async () => {
    const user = userEvent.setup({ delay: null });
    setup();
    // Selecting a client makes the dropdown's value non-empty (the truthy
    // branch of `vm.selectedType ?? ""`).
    await user.selectOptions(screen.getByLabelText("客户端"), "Cursor");
    expect(screen.getByLabelText("客户端")).toHaveValue("cursor");
  });

  it("resets the dropdown to no selection when the placeholder is re-chosen", async () => {
    const user = userEvent.setup({ delay: null });
    setup();
    const dropdown = screen.getByLabelText("客户端");
    await user.selectOptions(dropdown, "Cursor");
    expect(dropdown).toHaveValue("cursor");
    // Re-selecting the leading placeholder emits "" → `value || null` resolves
    // to null and the Import button disables again.
    await user.selectOptions(dropdown, "Select a client…");
    expect(dropdown).toHaveValue("");
    expect(screen.getByRole("button", { name: "导入" })).toBeDisabled();
  });

  it("renders a conflicts-only review without a new-servers section", async () => {
    const user = userEvent.setup({ delay: null });
    // Every incoming server already exists → no additions, only conflicts (the
    // false branch of `plan.additions.length > 0`).
    setup(
      {
        type: "cursor",
        found: true,
        path: "/home/u/.cursor/mcp.json",
        searched: ["/home/u/.cursor/mcp.json"],
        config: { mcpServers: { existing: { type: "stdio", command: "e" } } },
      },
      ["existing"],
    );
    await pickClientAndImport(user, "Cursor");
    await waitFor(() =>
      expect(screen.getByText("已经有了（1）")).toBeInTheDocument(),
    );
    expect(screen.queryByText(/新服务器/)).not.toBeInTheDocument();
  });

  it("renders an additions-only review without a conflicts section", async () => {
    const user = userEvent.setup({ delay: null });
    // No existing ids → every incoming server is a brand-new addition, so the
    // "Already exists" conflicts section never renders (the false branch of
    // `plan.conflicts.length > 0`).
    setup(sourceWithConflict, []);
    await pickClientAndImport(user, "Cursor");
    await waitFor(() =>
      expect(screen.getByText("新服务器（2）")).toBeInTheDocument(),
    );
    expect(screen.queryByText(/已经有了/)).not.toBeInTheDocument();
    // The default per-addition action renders as "import"; flipping one to Skip
    // exercises the explicit-action branch of `additionActions[a.id] ?? "import"`.
    const alphaRow = screen.getByText("alpha").parentElement as HTMLElement;
    await user.click(within(alphaRow).getByText("跳过"));
    expect(
      screen.getByRole("button", { name: /导入 1 个服务器/ }),
    ).toBeInTheDocument();
  });

  it("goes back from review to the source picker", async () => {
    const user = userEvent.setup({ delay: null });
    setup();
    await pickClientAndImport(user, "Cursor");
    await waitFor(() => screen.getByText("新服务器（1）"));
    await user.click(screen.getByRole("button", { name: "返回" }));
    // Back to the source picker (dropdown + Import button).
    expect(screen.getByLabelText("客户端")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "导入" })).toBeInTheDocument();
  });

  it("closes from the summary via Done", async () => {
    const user = userEvent.setup({ delay: null });
    const h = setup({
      type: "cursor",
      found: true,
      searched: [],
      config: { mcpServers: { only: { command: "x" } } },
    });
    await pickClientAndImport(user, "Cursor");
    await waitFor(() => screen.getByText("新服务器（1）"));
    await user.click(screen.getByRole("button", { name: /导入 1 个服务器/ }));
    await waitFor(() => screen.getByText("导入完成"));
    await user.click(screen.getByRole("button", { name: "完成" }));
    expect(h.onClose).toHaveBeenCalled();
  });
});
