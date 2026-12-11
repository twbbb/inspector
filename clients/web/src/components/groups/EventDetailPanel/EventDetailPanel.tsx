import { useState } from "react";
import {
  Accordion,
  Alert,
  Button,
  Checkbox,
  Code,
  Divider,
  Group,
  NumberInput,
  ScrollArea,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import type { EventType } from "@inspector/core/extension/events/schemas.js";
import type { EventSubscriptionMode } from "@inspector/core/mcp/state/eventSubscriptionsState.js";
import { DeliveryModeBadge } from "../../elements/DeliveryModeBadge/DeliveryModeBadge";
import { WebhookSecretField } from "../../elements/WebhookSecretField/WebhookSecretField";
import { SchemaForm } from "../SchemaForm/SchemaForm";
import {
  hasMissingRequiredFields,
  toFormSchema,
} from "../../../utils/jsonUtils";
import {
  callbackUrlError,
  formatPayload,
  isTuningValid,
  mirroredEventHeaders,
  optionalWholeNumber,
  subscribableModes,
  type SubscribeTuning,
} from "../../../utils/eventsUtils";

export interface EventDetailPanelProps {
  eventType: EventType;
  formValues: Record<string, unknown>;
  onFormChange: (values: Record<string, unknown>) => void;
  /**
   * The mode to subscribe with, already resolved against what the type
   * offers; `undefined` when it offers no mode this tab subscribes with.
   */
  mode: EventSubscriptionMode | undefined;
  onModeChange: (mode: EventSubscriptionMode) => void;
  tuning: SubscribeTuning;
  onTuningChange: (tuning: SubscribeTuning) => void;
  onSubscribe: () => void;
  /**
   * Set when the form's name, arguments and mode address a subscription that
   * is already running: the button then stops it instead of subscribing
   * again, which the engine would treat as a no-op (#3042).
   */
  onUnsubscribe?: () => void;
  /** Why the last subscribe was refused, shown above the button. */
  subscribeError?: string;
  /** Per-selection identity for the schema form; see `SchemaFormProps`. */
  resetKey?: string;
  /**
   * The signing secret a webhook subscribe will send, generated before the
   * subscribe so it can be copied into the receiver first (the endpoint
   * verification runs during the subscribe). Without one the engine generates
   * it, and it is copyable from the subscription card instead.
   */
  webhookSecret?: string;
  onRegenerateWebhookSecret?: () => void;
  /**
   * The Inspector's own webhook receiver URL (#3064). When set, the form
   * offers it as the callback URL, and deliveries to it are shown in the
   * occurrence log.
   */
  webhookReceiverUrl?: string;
}

// Header pinned, body scrolls, Subscribe footer pinned — ToolDetailPanel's
// layout, so the form and its action stay in view together.
const PanelStack = Stack.withProps({
  gap: "md",
  miw: 0,
  mih: 0,
});

const PinnedHeader = Stack.withProps({
  gap: "xs",
  flex: "0 0 auto",
});

const BodyScroll = ScrollArea.withProps({
  flex: "0 1 auto",
  miw: 0,
  mih: 0,
  scrollbars: "y",
  offsetScrollbars: true,
});

const BodyStack = Stack.withProps({
  gap: "md",
});

const EventTitle = Text.withProps({
  fw: 700,
  size: "lg",
  truncate: "end",
});

const DescriptionText = Text.withProps({
  size: "sm",
  c: "dimmed",
});

const ModeRow = Group.withProps({
  gap: 4,
});

const SectionTitle = Text.withProps({
  size: "sm",
  fw: 600,
});

const SectionNote = Text.withProps({
  size: "xs",
  c: "var(--inspector-text-secondary)",
});

const HeaderSection = Stack.withProps({
  gap: "xs",
});

// Wraps rather than squeezing a header name into a narrow column.
const HeaderRow = Group.withProps({
  gap: 6,
});

const HeaderArrow = Text.withProps({
  size: "sm",
  c: "var(--inspector-text-secondary)",
});

// The schemas are shown as text, in a block that wraps rather than scrolling
// sideways inside an already narrow column.
const SchemaBlock = Code.withProps({
  block: true,
  variant: "wrapping",
});

const TuningRow = Group.withProps({
  gap: "sm",
  grow: true,
  align: "flex-start",
});

const TuningInput = NumberInput.withProps({
  min: 0,
  allowDecimal: false,
  allowNegative: false,
  size: "sm",
});

// A batch cap or a heartbeat interval of zero means nothing a server can
// honor (the test fixture answers InvalidParams), so these start at 1.
const PositiveTuningInput = NumberInput.withProps({
  min: 1,
  allowDecimal: false,
  allowNegative: false,
  size: "sm",
});

const UnsubscribeButton = Button.withProps({
  size: "md",
  variant: "outline",
  color: "red",
});

const FooterRow = Group.withProps({
  justify: "flex-start",
  flex: "0 0 auto",
});

const ErrorAlert = Alert.withProps({
  color: "red",
  variant: "light",
});

const NoModeNote = Text.withProps({
  size: "sm",
  c: "var(--inspector-text-secondary)",
});

const WebhookStack = Stack.withProps({
  gap: "sm",
});

const CallbackInput = TextInput.withProps({
  label: "回调 URL",
  placeholder: "https://",
  size: "sm",
});

const SecretLabel = Text.withProps({
  size: "sm",
  fw: 500,
});

const WebhookNote = Alert.withProps({
  color: "blue",
  variant: "light",
});

// Stacked, not side by side: the form column can be narrow.
const ReceiverRow = Stack.withProps({
  gap: 4,
  align: "flex-start",
});

const UseReceiverButton = Button.withProps({
  variant: "light",
  size: "compact-sm",
});

const ReceiverUrlText = Text.withProps({
  size: "xs",
  c: "var(--inspector-text-secondary)",
  truncate: "end",
  maw: "100%",
});

const MODE_LABELS: Record<EventSubscriptionMode, string> = {
  poll: "轮询",
  push: "推送",
  webhook: "Webhook",
};

/**
 * The selected event type and the form that subscribes to it (SEP-3415,
 * #3030): its description and delivery modes, its `inputSchema` and
 * `payloadSchema`, the `Mcp-Param-*` headers its arguments mirror into, an
 * argument form generated from `inputSchema`, a mode picker limited to the
 * modes it advertises, and the replay and pacing options each mode accepts.
 */
export function EventDetailPanel({
  eventType,
  formValues,
  onFormChange,
  mode,
  onModeChange,
  tuning,
  onTuningChange,
  onSubscribe,
  onUnsubscribe,
  subscribeError,
  resetKey,
  webhookSecret,
  onRegenerateWebhookSecret,
  webhookReceiverUrl,
}: EventDetailPanelProps) {
  const { name, description, delivery, inputSchema, payloadSchema } = eventType;
  const formSchema = toFormSchema(inputSchema) ?? {};
  const modes = subscribableModes(eventType);
  const mirrored = mirroredEventHeaders(eventType);
  // A field holding text it could not turn into a value (#2020).
  const [hasInvalidDraft, setHasInvalidDraft] = useState(false);

  const subscribeDisabled =
    mode === undefined ||
    hasMissingRequiredFields(formSchema, formValues) ||
    hasInvalidDraft ||
    !isTuningValid(mode, tuning);

  return (
    <PanelStack>
      <PinnedHeader>
        <EventTitle>{name}</EventTitle>
        <ModeRow>
          {delivery.map((m) => (
            <DeliveryModeBadge key={m} mode={m} />
          ))}
        </ModeRow>
      </PinnedHeader>

      <BodyScroll>
        <BodyStack>
          {description && <DescriptionText>{description}</DescriptionText>}

          {/* Inline: `Accordion` is a compound, `multiple`-discriminated
              generic whose `.withProps` loses its JSX signature (AGENTS.md). */}
          <Accordion multiple variant="contained">
            <Accordion.Item value="input">
              <Accordion.Control>输入 schema</Accordion.Control>
              <Accordion.Panel>
                <SchemaBlock>{formatPayload(inputSchema)}</SchemaBlock>
              </Accordion.Panel>
            </Accordion.Item>
            <Accordion.Item value="payload">
              <Accordion.Control>内容 schema</Accordion.Control>
              <Accordion.Panel>
                {payloadSchema ? (
                  <SchemaBlock>{formatPayload(payloadSchema)}</SchemaBlock>
                ) : (
                  <SectionNote>
                    没有内容 schema，出现的事件不会校验。
                  </SectionNote>
                )}
              </Accordion.Panel>
            </Accordion.Item>
          </Accordion>

          <HeaderSection>
            <SectionTitle>请求头</SectionTitle>
            <HeaderRow>
              <Code>Mcp-Name</Code>
              <HeaderArrow>=</HeaderArrow>
              <Code>{name}</Code>
            </HeaderRow>
            {mirrored.map((param) => (
              <HeaderRow key={param.path}>
                <Code>{param.path}</Code>
                <HeaderArrow>→</HeaderArrow>
                <Code>{param.header}</Code>
              </HeaderRow>
            ))}
            <SectionNote>
              这个事件类型的每次轮询、流、订阅和取消订阅请求都会带上这些头，这样
              Streamable HTTP 服务端不用读请求体就能转发。
            </SectionNote>
          </HeaderSection>

          <Divider />

          <SchemaForm
            schema={formSchema}
            values={formValues}
            onChange={onFormChange}
            resetKey={resetKey ?? name}
            onValidityChange={setHasInvalidDraft}
            // The arguments go through the `tools/call` conversion
            // (`eventArguments`), so a raw-JSON draft the conversion would
            // retype is refused rather than sent as something other than
            // what the editor shows (#2171).
            enforceToolArgumentTypes
          />

          {mode !== undefined ? (
            <>
              <SegmentedControl
                aria-label="投递方式"
                value={mode}
                onChange={(value) => {
                  const picked = modes.find((m) => m === value);
                  /* v8 ignore next -- the control only offers `modes` */
                  if (picked) onModeChange(picked);
                }}
                data={modes.map((m) => ({ value: m, label: MODE_LABELS[m] }))}
              />
              <TuningRow>
                <TuningInput
                  label="maxAgeMs"
                  description="只回放这么近的"
                  value={tuning.maxAgeMs ?? ""}
                  onChange={(value) =>
                    onTuningChange({
                      ...tuning,
                      maxAgeMs: optionalWholeNumber(value),
                    })
                  }
                />
                {mode === "webhook" ? (
                  <TuningInput
                    label="ttlMs"
                    description="建议的有效期，以服务端给的为准"
                    disabled={tuning.noExpiry === true}
                    value={tuning.ttlMs ?? ""}
                    onChange={(value) =>
                      onTuningChange({
                        ...tuning,
                        ttlMs: optionalWholeNumber(value),
                      })
                    }
                  />
                ) : mode === "poll" ? (
                  <PositiveTuningInput
                    label="maxEvents"
                    description="每次轮询最多几条"
                    value={tuning.maxEvents ?? ""}
                    onChange={(value) =>
                      onTuningChange({
                        ...tuning,
                        maxEvents: optionalWholeNumber(value),
                      })
                    }
                  />
                ) : (
                  <PositiveTuningInput
                    label="heartbeatMs"
                    description="建议值，以服务端给的为准"
                    value={tuning.heartbeatMs ?? ""}
                    onChange={(value) =>
                      onTuningChange({
                        ...tuning,
                        heartbeatMs: optionalWholeNumber(value),
                      })
                    }
                  />
                )}
              </TuningRow>
              {mode === "webhook" && (
                <WebhookStack>
                  <Checkbox
                    label="不过期（ttlMs 为 null）"
                    description="直到你取消订阅，服务端都会留着，断开连接也一样"
                    checked={tuning.noExpiry === true}
                    onChange={(event) =>
                      onTuningChange({
                        ...tuning,
                        noExpiry: event.currentTarget.checked,
                      })
                    }
                  />
                  <CallbackInput
                    description="服务端 POST 投递到这里：你自己跑的接收端，比如隧道或请求收集器"
                    value={tuning.callbackUrl ?? ""}
                    error={callbackUrlError(tuning.callbackUrl)}
                    onChange={(event) =>
                      onTuningChange({
                        ...tuning,
                        callbackUrl: event.currentTarget.value,
                      })
                    }
                  />
                  {webhookReceiverUrl !== undefined && (
                    <ReceiverRow>
                      <UseReceiverButton
                        disabled={tuning.callbackUrl === webhookReceiverUrl}
                        onClick={() =>
                          onTuningChange({
                            ...tuning,
                            callbackUrl: webhookReceiverUrl,
                          })
                        }
                      >
                        用 Inspector 的接收地址
                      </UseReceiverButton>
                      <ReceiverUrlText title={webhookReceiverUrl}>
                        {webhookReceiverUrl}
                      </ReceiverUrlText>
                    </ReceiverRow>
                  )}
                  {webhookSecret !== undefined && (
                    <Stack gap={4}>
                      <SecretLabel>签名密钥</SecretLabel>
                      <WebhookSecretField
                        secret={webhookSecret}
                        onRegenerate={onRegenerateWebhookSecret}
                      />
                      <SectionNote>
                        随机生成。订阅前先复制到接收端：订阅时服务端会用它核对地址。
                      </SectionNote>
                    </Stack>
                  )}
                  <WebhookNote>
                    {webhookReceiverUrl !== undefined
                      ? "Inspector 会管这条订阅（订阅、到期前刷新、投递状态、取消订阅）。发到它自己接收地址的内容会校验，并显示在记录里。服务端必须能用 https 访问那个 URL，所以要开一条隧道，把公网地址填到客户端设置里。"
                      : "Inspector 会管这条订阅（订阅、到期前刷新、投递状态、取消订阅），但收不到投递内容。"}
                    服务端必须核对回调地址，而且 Webhook 投递需要已登录的连接。
                  </WebhookNote>
                </WebhookStack>
              )}
            </>
          ) : (
            <NoModeNote>
              这个事件类型没有能在这里订阅的投递方式（{delivery.join(", ")}）。
            </NoModeNote>
          )}
        </BodyStack>
      </BodyScroll>

      {subscribeError && (
        <ErrorAlert title="订阅没成功">{subscribeError}</ErrorAlert>
      )}

      <FooterRow>
        {onUnsubscribe ? (
          // An unparseable arguments draft leaves `formValues` at its last
          // valid value, so the match may be against arguments the form no
          // longer shows; stopping is refused until the draft parses.
          <UnsubscribeButton onClick={onUnsubscribe} disabled={hasInvalidDraft}>
            取消订阅
          </UnsubscribeButton>
        ) : (
          <Button size="md" onClick={onSubscribe} disabled={subscribeDisabled}>
            订阅
          </Button>
        )}
      </FooterRow>
    </PanelStack>
  );
}
