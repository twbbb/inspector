import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  Code,
  Group,
  Input,
  Modal,
  NumberInput,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  TextInput,
} from "@mantine/core";
import {
  formatLoadProgress,
  type LoadProgress,
  type LoadSummary,
} from "@inspector/core/cli/handlers/load-test.js";
import type { LoadStepBy } from "@inspector/core/cli/handlers/load-stages.js";
import type { RunLoadTest } from "../../../lib/loadTest";
import {
  buildLoadTestRequest,
  DEFAULT_LOAD_TEST_FORM,
  isSteppedLoad,
  type LoadTestFormValues,
  type LoadTestTarget,
  type LoadTestTool,
} from "../../../utils/loadTest";
import { LoadTestSummary } from "../LoadTestSummary/LoadTestSummary";

/**
 * The web load panel (#2911): drive the shared `--load` engine over the
 * current connection — the selected tool with the Tools form's arguments, or
 * a pasted scenario — set its concurrency, duration and rate, watch progress,
 * and read the summary as tables. The run itself is `onRun`, so this
 * component holds only the form and the run's state.
 */
export interface LoadTestModalProps {
  opened: boolean;
  /** The Tools screen's selection; absent, only a scenario can be run. */
  tool?: LoadTestTool;
  onRun: RunLoadTest;
  onClose: () => void;
}

type RunState =
  | { phase: "idle" }
  | { phase: "running"; progress?: LoadProgress }
  | { phase: "done"; summary: LoadSummary }
  | { phase: "failed"; error: string };

/** The target switch: the tool named when there is one, else disabled. */
function targetOptions(
  tool: LoadTestTool | undefined,
): { value: LoadTestTarget; label: string; disabled?: boolean }[] {
  return [
    tool
      ? { value: "tool", label: `工具：${tool.name}` }
      : { value: "tool", label: "工具", disabled: true },
    { value: "scenario", label: "场景" },
  ];
}

const STEP_BY_OPTIONS: { value: LoadStepBy; label: string }[] = [
  { value: "concurrency", label: "并发" },
  { value: "rate", label: "速率" },
];

const SCENARIO_PLACEHOLDER = `[
  { "method": "tools/call", "tool": "echo", "args": { "message": "hi {{seq}}" }, "weight": 3 },
  { "method": "resources/read", "uri": "demo://resource/1" }
]`;

const LoadModal = Modal.withProps({
  size: "xl",
  title: "压测",
});

const BodyStack = Stack.withProps({ gap: "md" });

const FieldGrid = SimpleGrid.withProps({ cols: 3, spacing: "sm" });

const HintText = Text.withProps({ size: "sm", c: "dimmed" });

const ScenarioInput = Textarea.withProps({
  label: "场景",
  description:
    "按权重混合 tools/call、resources/read、prompts/get，格式和命令行 --load-scenario 文件一样。",
  autosize: true,
  minRows: 6,
  maxRows: 14,
  variant: "code",
});

const PositiveInput = NumberInput.withProps({ min: 0, allowNegative: false });

const WholeInput = NumberInput.withProps({
  min: 1,
  allowNegative: false,
  allowDecimal: false,
});

const FormError = Text.withProps({ size: "sm", c: "red" });

const Footer = Group.withProps({ justify: "flex-start", gap: "sm" });

const StopButton = Button.withProps({ variant: "light", color: "red" });

const ProgressText = Text.withProps({ size: "sm", ff: "monospace" });

const FailedAlert = Alert.withProps({
  variant: "light",
  color: "red",
  title: "压测没成功",
});

/**
 * The modal's body, split out so the form and the run are owned by a
 * component Mantine unmounts on close: reopening starts clean, and unmounting
 * stops a run still going.
 */
function LoadTestForm({
  tool,
  onRun,
}: Pick<LoadTestModalProps, "tool" | "onRun">) {
  const [values, setValues] = useState<LoadTestFormValues>(() => ({
    ...DEFAULT_LOAD_TEST_FORM,
    target: tool ? "tool" : "scenario",
  }));
  const [run, setRun] = useState<RunState>({ phase: "idle" });
  const controllerRef = useRef<AbortController | null>(null);

  // Closing the modal mid-run stops the run: its calls go over the user's
  // live connection, and nothing would be left to show the result.
  useEffect(
    () => () => {
      controllerRef.current?.abort();
    },
    [],
  );

  const built = buildLoadTestRequest(values, tool);
  const running = run.phase === "running";
  const stepped = isSteppedLoad(values);
  const set = (patch: Partial<LoadTestFormValues>) =>
    setValues((current) => ({ ...current, ...patch }));

  const start = () => {
    /* v8 ignore next -- Start is disabled while the form is invalid */
    if (!built.ok) return;
    const controller = new AbortController();
    controllerRef.current = controller;
    setRun({ phase: "running" });
    onRun(built.request, {
      signal: controller.signal,
      onProgress: (progress) => setRun({ phase: "running", progress }),
    }).then(
      (summary) => setRun({ phase: "done", summary }),
      (err: unknown) =>
        setRun({
          phase: "failed",
          error: err instanceof Error ? err.message : String(err),
        }),
    );
  };

  return (
    <BodyStack>
      <SegmentedControl
        aria-label="压测目标"
        data={targetOptions(tool)}
        value={values.target}
        disabled={running}
        onChange={(value) => set({ target: value as LoadTestTarget })}
      />
      {values.target === "tool" ? (
        <HintText>
          每次调用都用工具表单里当前的参数，并按次填入 <Code>{"{{seq}}"}</Code>、
          <Code>{"{{worker}}"}</Code>、<Code>{"{{uuid}}"}</Code> 和{" "}
          <Code>{"{{rand:1-100}}"}</Code>。
        </HintText>
      ) : (
        <ScenarioInput
          placeholder={SCENARIO_PLACEHOLDER}
          value={values.scenarioText}
          disabled={running}
          onChange={(event) => set({ scenarioText: event.currentTarget.value })}
        />
      )}

      <HintText>
        调用走这条连接，经过 Inspector 的后端，页面会把每一次记到监控侧栏，所以延迟里包含这两段。关掉侧栏，测的才是服务端，不是这个页面。
      </HintText>

      <FieldGrid>
        <WholeInput
          label="并发"
          description={
            stepped && values.stepBy === "concurrency"
              ? "由阶梯决定"
              : "同时在飞的调用数"
          }
          value={values.concurrency}
          disabled={running || (stepped && values.stepBy === "concurrency")}
          onChange={(value) => set({ concurrency: value })}
        />
        {!(stepped && values.stepBy === "rate") && (
          <PositiveInput
            label="速率（次/秒）"
            description="留空表示尽快"
            value={values.rate}
            disabled={running}
            onChange={(value) => set({ rate: value })}
          />
        )}
        {!stepped && (
          <>
            <PositiveInput
              label="时长（秒）"
              description="到这个时间后不再发起新调用"
              value={values.durationSec}
              disabled={running}
              onChange={(value) => set({ durationSec: value })}
            />
            <WholeInput
              label="请求数"
              description="达到这个次数后停止"
              value={values.requests}
              disabled={running}
              onChange={(value) => set({ requests: value })}
            />
            <PositiveInput
              label="预热（秒）"
              description="先跑这段，不计入结果"
              value={values.warmupSec}
              disabled={running}
              onChange={(value) => set({ warmupSec: value })}
            />
          </>
        )}
      </FieldGrid>

      <FieldGrid>
        <TextInput
          label="阶梯"
          description="用逗号分隔，每一档一个阶段"
          placeholder="5,10,20"
          value={values.steps}
          disabled={running}
          onChange={(event) => set({ steps: event.currentTarget.value })}
        />
        {stepped && (
          <>
            <Input.Wrapper label="按什么加" description="每一档设置什么">
              <SegmentedControl
                aria-label="按什么加"
                data={STEP_BY_OPTIONS}
                value={values.stepBy}
                disabled={running}
                onChange={(value) => set({ stepBy: value as LoadStepBy })}
              />
            </Input.Wrapper>
            <PositiveInput
              label="每档时长（秒）"
              description="每个阶段跑多久"
              value={values.stepDurationSec}
              disabled={running}
              onChange={(value) => set({ stepDurationSec: value })}
            />
          </>
        )}
      </FieldGrid>

      {!built.ok && <FormError role="alert">{built.error}</FormError>}

      <Footer>
        <Button
          disabled={!built.ok || running}
          loading={running}
          onClick={start}
        >
          开始
        </Button>
        {running && (
          <StopButton onClick={() => controllerRef.current?.abort()}>
            停止
          </StopButton>
        )}
      </Footer>

      {run.phase === "running" && (
        <ProgressText aria-live="polite">
          {run.progress ? formatLoadProgress(run.progress) : "正在开始…"}
        </ProgressText>
      )}
      {run.phase === "failed" && <FailedAlert>{run.error}</FailedAlert>}
      {run.phase === "done" && <LoadTestSummary summary={run.summary} />}
      {run.phase === "idle" && (
        <HintText>
          和命令行的 <Code>--load</Code> 是同一个引擎：工人共用一个计数器，并发限制同时在飞的调用，速率把启动时间均匀拉开。
        </HintText>
      )}
    </BodyStack>
  );
}

export function LoadTestModal({
  opened,
  tool,
  onRun,
  onClose,
}: LoadTestModalProps) {
  return (
    <LoadModal opened={opened} onClose={onClose}>
      <LoadTestForm tool={tool} onRun={onRun} />
    </LoadModal>
  );
}
