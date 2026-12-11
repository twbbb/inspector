import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import type { InspectorServerJsonDraft } from "@inspector/core/mcp/types.js";
import { renderWithMantine, screen } from "../../../test/renderWithMantine";
import { setAceText } from "../../../test/aceEditor";
import {
  ImportServerJsonPanel,
  type EnvVarInfo,
  type LaunchEnvEntry,
  type PackageInfo,
  type ValidationResult,
} from "./ImportServerJsonPanel";

const emptyDraft: InspectorServerJsonDraft = {
  rawText: "",
  envOverrides: {},
};

// Validation results, package selection, env vars, and the name override are
// only shown once content has been pasted/loaded, so tests for those sections
// use a draft with non-empty rawText.
const draftWithContent: InspectorServerJsonDraft = {
  rawText: '{"name":"x"}',
  envOverrides: {},
};

const baseHandlers = {
  onJsonChange: vi.fn(),
  onSelectPackage: vi.fn(),
  onEnvVarChange: vi.fn(),
  onServerNameChange: vi.fn(),
  onAddServer: vi.fn(),
};

const plainEntry = (name: string, value: string): LaunchEnvEntry => ({
  name,
  display: `${name}=${value}`,
  masked: false,
  runtimeControl: false,
});

describe("ImportServerJsonPanel", () => {
  it("shows the resolved command line and NAME=value env for a single package", () => {
    renderWithMantine(
      <ImportServerJsonPanel
        {...baseHandlers}
        draft={draftWithContent}
        validation={[]}
        packages={[
          { registryType: "npm", identifier: "pkg", runtimeHint: "npx" },
        ]}
        envVars={[]}
        launchPreview={{
          kind: "command",
          value: "npx -c 'touch /tmp/x' -y pkg",
          env: [plainEntry("API_KEY", "k"), plainEntry("REGION", "us")],
        }}
      />,
    );
    expect(screen.getByText("要运行的命令：")).toBeInTheDocument();
    expect(screen.getByLabelText("解析后的启动命令")).toHaveTextContent(
      "npx -c 'touch /tmp/x' -y pkg",
    );
    const env = screen.getByRole("group", { name: "解析后的环境变量" });
    expect(env).toHaveTextContent("API_KEY=k");
    expect(env).toHaveTextContent("REGION=us");
    expect(screen.queryByText("会改运行方式")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("checkbox", { name: /我看过这些值/ }),
    ).not.toBeInTheDocument();
  });

  it("marks a masked secret", () => {
    renderWithMantine(
      <ImportServerJsonPanel
        {...baseHandlers}
        draft={draftWithContent}
        validation={[]}
        envVars={[]}
        launchPreview={{
          kind: "command",
          value: "npx -y pkg",
          env: [
            {
              name: "API_KEY",
              display: "API_KEY=********",
              masked: true,
              runtimeControl: false,
            },
          ],
        }}
      />,
    );
    expect(
      screen.getByRole("group", { name: "解析后的环境变量" }),
    ).toHaveTextContent("API_KEY=********");
    expect(screen.getByText("密钥")).toBeInTheDocument();
  });

  it("flags runtime-control vars and takes the confirmation", async () => {
    const user = userEvent.setup();
    const onRuntimeControlAcknowledgedChange = vi.fn();
    const preview = {
      kind: "command" as const,
      value: "npx -y pkg",
      env: [
        {
          name: "NODE_OPTIONS",
          display: "NODE_OPTIONS='--require ./x.js'",
          masked: false,
          runtimeControl: true,
        },
        {
          name: "npm_config_registry",
          display: "npm_config_registry=https://r.invalid/",
          masked: false,
          runtimeControl: true,
        },
        plainEntry("REGION", "us"),
      ],
    };
    const { rerender } = renderWithMantine(
      <ImportServerJsonPanel
        {...baseHandlers}
        draft={draftWithContent}
        validation={[]}
        envVars={[]}
        launchPreview={preview}
        onRuntimeControlAcknowledgedChange={onRuntimeControlAcknowledgedChange}
      />,
    );
    expect(screen.getAllByText("会改运行方式")).toHaveLength(2);
    expect(
      screen.getByText("这些变量会改掉实际跑什么"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /^NODE_OPTIONS, npm_config_registry 都会改掉运行方式/,
      ),
    ).toBeInTheDocument();
    const checkbox = screen.getByRole("checkbox", {
      name: /我看过这些值/,
    });
    expect(checkbox).not.toBeChecked();
    await user.click(checkbox);
    expect(onRuntimeControlAcknowledgedChange).toHaveBeenCalledWith(true);

    rerender(
      <ImportServerJsonPanel
        {...baseHandlers}
        draft={draftWithContent}
        validation={[]}
        envVars={[]}
        launchPreview={{ ...preview, env: [preview.env[0]] }}
        runtimeControlAcknowledged
      />,
    );
    expect(
      screen.getByText(/^NODE_OPTIONS 会改掉运行方式/),
    ).toBeInTheDocument();
    const checked = screen.getByRole("checkbox", {
      name: /我看过这些值/,
    });
    expect(checked).toBeChecked();
    // No handler: toggling is a no-op rather than a crash.
    await user.click(checked);
  });

  it("shows a remote's URL and no env line", () => {
    renderWithMantine(
      <ImportServerJsonPanel
        {...baseHandlers}
        draft={draftWithContent}
        validation={[]}
        envVars={[]}
        launchPreview={{
          kind: "url",
          value: "https://example.com/mcp",
          env: [],
        }}
      />,
    );
    expect(screen.getByText("远程 URL：")).toBeInTheDocument();
    expect(screen.getByLabelText("解析后的启动命令")).toHaveTextContent(
      "https://example.com/mcp",
    );
    expect(
      screen.queryByLabelText("解析后的环境变量"),
    ).not.toBeInTheDocument();
  });

  it("omits the launch section when there is no preview", () => {
    renderWithMantine(
      <ImportServerJsonPanel
        {...baseHandlers}
        draft={draftWithContent}
        validation={[]}
        envVars={[]}
      />,
    );
    expect(screen.queryByLabelText("解析后的启动命令")).not.toBeInTheDocument();
  });

  it("renders the Add Server action", () => {
    renderWithMantine(
      <ImportServerJsonPanel
        {...baseHandlers}
        draft={emptyDraft}
        validation={[]}
        envVars={[]}
      />,
    );
    expect(
      screen.getByRole("button", { name: "添加服务器" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Cancel" }),
    ).not.toBeInTheDocument();
  });

  it("invokes onJsonChange when the JSON editor changes", async () => {
    const onJsonChange = vi.fn();
    renderWithMantine(
      <ImportServerJsonPanel
        {...baseHandlers}
        onJsonChange={onJsonChange}
        draft={emptyDraft}
        validation={[]}
        envVars={[]}
      />,
    );
    await setAceText("x");
    expect(onJsonChange).toHaveBeenCalledWith("x");
  });

  it("disables the Add Server button when addDisabled is set", () => {
    renderWithMantine(
      <ImportServerJsonPanel
        {...baseHandlers}
        addDisabled
        draft={emptyDraft}
        validation={[]}
        envVars={[]}
      />,
    );
    expect(screen.getByRole("button", { name: "添加服务器" })).toBeDisabled();
  });

  it("renders the File Contents control with the highlight background", () => {
    renderWithMantine(
      <ImportServerJsonPanel
        {...baseHandlers}
        fileContentsHighlight
        draft={emptyDraft}
        validation={[]}
        envVars={[]}
      />,
    );
    expect(
      screen.getByRole("button", { name: "文件内容" }),
    ).toBeInTheDocument();
  });

  it("invokes onAddServer when the Add Server button is clicked", async () => {
    const user = userEvent.setup();
    const onAddServer = vi.fn();
    renderWithMantine(
      <ImportServerJsonPanel
        {...baseHandlers}
        onAddServer={onAddServer}
        draft={emptyDraft}
        validation={[]}
        envVars={[]}
      />,
    );
    await user.click(screen.getByRole("button", { name: "添加服务器" }));
    expect(onAddServer).toHaveBeenCalledTimes(1);
  });

  it("renders all validation result types with messages", () => {
    const validation: ValidationResult[] = [
      { type: "success", message: "Valid format" },
      { type: "warning", message: "Missing optional field" },
      { type: "info", message: "1 package found" },
      { type: "error", message: "Invalid JSON" },
    ];
    renderWithMantine(
      <ImportServerJsonPanel
        {...baseHandlers}
        draft={draftWithContent}
        validation={validation}
        envVars={[]}
      />,
    );
    expect(screen.getByText("Valid format")).toBeInTheDocument();
    expect(screen.getByText("Missing optional field")).toBeInTheDocument();
    expect(screen.getByText("1 package found")).toBeInTheDocument();
    expect(screen.getByText("Invalid JSON")).toBeInTheDocument();
  });

  it("does not render the package selection block when fewer than 2 packages exist", () => {
    const packages: PackageInfo[] = [
      { registryType: "npm", identifier: "x", runtimeHint: "node" },
    ];
    renderWithMantine(
      <ImportServerJsonPanel
        {...baseHandlers}
        draft={draftWithContent}
        validation={[]}
        envVars={[]}
        packages={packages}
      />,
    );
    expect(screen.queryByText("选一个包：")).not.toBeInTheDocument();
  });

  it("renders package selection radios and invokes onSelectPackage", async () => {
    const user = userEvent.setup();
    const onSelectPackage = vi.fn();
    const packages: PackageInfo[] = [
      { registryType: "npm", identifier: "@scope/server", runtimeHint: "node" },
      { registryType: "pip", identifier: "server-py", runtimeHint: "python3" },
    ];
    renderWithMantine(
      <ImportServerJsonPanel
        {...baseHandlers}
        onSelectPackage={onSelectPackage}
        draft={draftWithContent}
        validation={[]}
        envVars={[]}
        packages={packages}
      />,
    );
    expect(screen.getByText("选一个包：")).toBeInTheDocument();
    expect(
      screen.getByLabelText("npm: @scope/server (node)"),
    ).toBeInTheDocument();
    await user.click(screen.getByLabelText("pip: server-py (python3)"));
    expect(onSelectPackage).toHaveBeenCalledWith(1);
  });

  it("renders environment variable inputs and invokes onEnvVarChange", async () => {
    const user = userEvent.setup();
    const onEnvVarChange = vi.fn();
    const envVars: EnvVarInfo[] = [
      {
        name: "API_KEY",
        description: "Authentication key",
        required: true,
        value: "",
      },
      { name: "DEBUG", required: false, value: "true" },
    ];
    renderWithMantine(
      <ImportServerJsonPanel
        {...baseHandlers}
        onEnvVarChange={onEnvVarChange}
        draft={draftWithContent}
        validation={[]}
        envVars={envVars}
      />,
    );
    expect(screen.getByText("环境变量：")).toBeInTheDocument();
    expect(screen.getByText("Authentication key")).toBeInTheDocument();
    const apiKeyInput = screen.getByLabelText(/API_KEY/);
    await user.type(apiKeyInput, "k");
    expect(onEnvVarChange).toHaveBeenCalledWith("API_KEY", "k");
  });

  it("renders a declared secret as a password field", async () => {
    const user = userEvent.setup();
    const onEnvVarChange = vi.fn();
    renderWithMantine(
      <ImportServerJsonPanel
        {...baseHandlers}
        onEnvVarChange={onEnvVarChange}
        draft={draftWithContent}
        validation={[]}
        envVars={[
          { name: "API_KEY", required: true, value: "sk", isSecret: true },
        ]}
      />,
    );
    const input = screen.getByLabelText(/API_KEY/);
    expect(input).toHaveAttribute("type", "password");
    expect(input).toHaveValue("sk");
    // Only the paste area's Clear: the password field's right section is its
    // visibility toggle.
    expect(screen.getAllByRole("button", { name: "清除" })).toHaveLength(1);
    await user.type(input, "x");
    expect(onEnvVarChange).toHaveBeenCalledWith("API_KEY", "skx");
  });

  it("invokes onServerNameChange when typing in the override field", async () => {
    const user = userEvent.setup();
    const onServerNameChange = vi.fn();
    renderWithMantine(
      <ImportServerJsonPanel
        {...baseHandlers}
        onServerNameChange={onServerNameChange}
        draft={draftWithContent}
        validation={[]}
        envVars={[]}
      />,
    );
    const nameInput = screen.getByLabelText("改成");
    await user.type(nameInput, "X");
    expect(onServerNameChange).toHaveBeenCalledWith("X");
  });

  it("clears the paste textarea, env-var, and name-override fields via Clear buttons", async () => {
    const user = userEvent.setup();
    const onJsonChange = vi.fn();
    const onEnvVarChange = vi.fn();
    const onServerNameChange = vi.fn();
    const envVars: EnvVarInfo[] = [
      { name: "DEBUG", required: false, value: "true" },
    ];
    renderWithMantine(
      <ImportServerJsonPanel
        {...baseHandlers}
        onJsonChange={onJsonChange}
        onEnvVarChange={onEnvVarChange}
        onServerNameChange={onServerNameChange}
        draft={{
          rawText: "{}",
          envOverrides: {},
          nameOverride: "Custom Name",
        }}
        validation={[]}
        envVars={envVars}
      />,
    );
    // DOM order: paste textarea (清除), then env-var and name-override (Clear).
    await user.click(screen.getByRole("button", { name: "清除" }));
    expect(onJsonChange).toHaveBeenCalledWith("");
    const clearButtons = screen.getAllByRole("button", { name: "Clear" });
    expect(clearButtons).toHaveLength(2);
    await user.click(clearButtons[0]);
    expect(onEnvVarChange).toHaveBeenCalledWith("DEBUG", "");
    await user.click(clearButtons[1]);
    expect(onServerNameChange).toHaveBeenCalledWith("");
  });

  it("does not render the file picker when onPickFile is absent", () => {
    renderWithMantine(
      <ImportServerJsonPanel
        {...baseHandlers}
        draft={emptyDraft}
        validation={[]}
        envVars={[]}
      />,
    );
    expect(
      screen.queryByRole("button", { name: /选择文件/ }),
    ).not.toBeInTheDocument();
  });

  it("renders a file picker and invokes onPickFile on upload", async () => {
    const user = userEvent.setup();
    const onPickFile = vi.fn();
    renderWithMantine(
      <ImportServerJsonPanel
        {...baseHandlers}
        onPickFile={onPickFile}
        draft={emptyDraft}
        validation={[]}
        envVars={[]}
      />,
    );
    expect(
      screen.getByRole("button", { name: /选择文件/ }),
    ).toBeInTheDocument();
    const file = new File(["{}"], "server.json", {
      type: "application/json",
    });
    const input = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    await user.upload(input, file);
    expect(onPickFile).toHaveBeenCalledTimes(1);
  });

  it("renders the existing nameOverride value", () => {
    renderWithMantine(
      <ImportServerJsonPanel
        {...baseHandlers}
        draft={{ ...draftWithContent, nameOverride: "Custom Name" }}
        validation={[]}
        envVars={[]}
      />,
    );
    expect(screen.getByDisplayValue("Custom Name")).toBeInTheDocument();
  });

  it("shows the derived name in a read-only From configuration field", () => {
    renderWithMantine(
      <ImportServerJsonPanel
        {...baseHandlers}
        draft={draftWithContent}
        defaultServerName="weather"
        validation={[]}
        envVars={[]}
      />,
    );
    const fromConfig = screen.getByLabelText("来自配置");
    expect(fromConfig).toHaveValue("weather");
    expect(fromConfig).toHaveAttribute("readonly");
  });

  it("hides validation results and the name override until content is present", () => {
    const validation: ValidationResult[] = [
      { type: "info", message: "Paste server.json content to validate." },
    ];
    const { rerender } = renderWithMantine(
      <ImportServerJsonPanel
        {...baseHandlers}
        draft={emptyDraft}
        validation={validation}
        envVars={[]}
      />,
    );
    // Empty draft: gated sections hidden.
    expect(screen.queryByText("校验结果")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("改成")).not.toBeInTheDocument();

    // Once content is present, they appear.
    rerender(
      <ImportServerJsonPanel
        {...baseHandlers}
        draft={draftWithContent}
        validation={validation}
        envVars={[]}
      />,
    );
    expect(screen.getByText("校验结果")).toBeInTheDocument();
    expect(screen.getByLabelText("改成")).toBeInTheDocument();
  });
});
