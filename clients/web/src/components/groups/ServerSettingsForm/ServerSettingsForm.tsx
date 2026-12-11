import {
  Accordion,
  ActionIcon,
  Alert,
  Button,
  Checkbox,
  Code,
  Flex,
  Group,
  NumberInput,
  Select,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import { ClearButton } from "../../elements/ClearButton/ClearButton";
import { JsonObjectInput } from "../../elements/JsonObjectInput/JsonObjectInput";
import { CopyButton } from "../../elements/CopyButton/CopyButton";
import { redirectUrlProvider } from "../../../lib/authToken";
import type { ChangeEvent } from "react";
import type { ProtocolEra } from "@modelcontextprotocol/client";
import type {
  InspectorServerSettings,
  ModernLogLevel,
  OAuthSettings,
  RequestMetadata,
  ServerProtocolEra,
  ServerType,
} from "@inspector/core/mcp/types.js";
import {
  DEFAULT_MODERN_LOG_LEVEL,
  DEFAULT_PROTOCOL_ERA,
  MODERN_LOG_LEVELS,
} from "@inspector/core/mcp/types.js";
import { isOAuthCapableServerType } from "@inspector/core/mcp/config.js";
import {
  RESERVED_AUTHORIZATION_PARAMS,
  authorizationParamKeyError,
  isReservedAuthorizationParam,
} from "@inspector/core/auth/authorizationParams.js";
import { oauthEndpointUrlError } from "@inspector/core/auth/endpointOverrides.js";
import {
  ADVERTISABLE_EXTENSIONS,
  type AdvertisableExtension,
  isAdvertisedByDefault,
} from "@inspector/core/mcp/extensions.js";
import {
  isSkillCatalogLimit,
  resolveSkillCatalogBudget,
} from "@inspector/core/extension/skills/conformance.js";
import type { Root } from "@modelcontextprotocol/client";

/**
 * Resolve the advertised state of an extension for the form: the per-server
 * override wins, else the renderer-aware registry default. Mirrors
 * `buildClientExtensions`'s resolution so the switches show exactly what the
 * client will advertise (#2403).
 */
function isExtensionAdvertised(
  settings: InspectorServerSettings,
  ext: AdvertisableExtension,
  rendersApps: boolean,
): boolean {
  return (
    settings.advertisedExtensions?.[ext.key] ??
    isAdvertisedByDefault(ext, rendersApps)
  );
}

export type ServerSettingsSection =
  | "options"
  | "extensions"
  | "environment"
  | "headers"
  | "metadata"
  | "timeouts"
  | "skills"
  | "oauth"
  | "roots";

/** The two per-server skills verification budget fields (#2294). */
export type SkillCatalogLimitField =
  | "skillCatalogMaxSkills"
  | "skillCatalogMaxBytes";

export interface ServerSettingsFormProps {
  settings: InspectorServerSettings;
  /** Transport type — EMA checkbox is hidden for stdio. Defaults to streamable-http. */
  serverType?: ServerType;
  /**
   * Whether the target server uses the stdio transport. Gates the Working
   * Directory field and Environment Variables section in the Options area —
   * both are stdio-only config concepts and hidden for sse / streamable-http.
   */
  isStdio: boolean;
  expandedSections: ServerSettingsSection[];
  onExpandedSectionsChange: (sections: ServerSettingsSection[]) => void;
  onAddHeader: () => void;
  onRemoveHeader: (index: number) => void;
  onHeaderChange: (index: number, key: string, value: string) => void;
  onAddEnv: () => void;
  onRemoveEnv: (index: number) => void;
  onEnvChange: (index: number, key: string, value: string) => void;
  onCwdChange: (value: string) => void;
  /**
   * Replace the whole default-`_meta` payload. Not the `(index, key, value)`
   * row callback the header/env editors use — metadata is edited as a JSON
   * object, since a `_meta` value may be any JSON (#1910).
   */
  onMetadataChange: (metadata: RequestMetadata) => void;
  onTimeoutChange: (
    field: "connectionTimeout" | "requestTimeout" | "taskTtl",
    value: number,
  ) => void;
  onAutoRefreshChange: (value: boolean) => void;
  onPaginatedListsChange: (value: boolean) => void;
  /** Toggle the standalone `GET` notification stream suppression (#2317). */
  onSuppressNotificationStreamChange: (value: boolean) => void;
  /** Toggle the connection-scoped HTTP cookie jar (#2936). */
  onCookieJarChange: (value: boolean) => void;
  /**
   * Toggle whether the Inspector advertises the extension `key` to this server.
   * `checked` is the new advertise state; the modal folds it into
   * `settings.advertisedExtensions`. (#1739)
   */
  onAdvertisedExtensionChange: (key: string, checked: boolean) => void;
  /**
   * Whether this web session can render MCP Apps — true when the backend
   * supplied a sandbox URL. Decides the default position of any extension that
   * requires an App renderer (the MCP Apps UI extension), so the toggle shows
   * what the client will actually declare (#2403). Defaults to true.
   */
  rendersApps?: boolean;
  onMaxFetchRequestsChange: (value: number) => void;
  /**
   * Set one skills verification budget limit. Only ever called with a positive
   * integer: a cleared or invalid entry re-emits the current value (#2294).
   */
  onSkillCatalogLimitChange: (
    field: SkillCatalogLimitField,
    value: number,
  ) => void;
  onProtocolEraChange: (value: ServerProtocolEra) => void;
  onModernLogLevelChange: (value: ModernLogLevel) => void;
  /**
   * The era this server actually negotiated, when it is the live connection —
   * `undefined` when this server isn't the connected one. Used to hide the
   * modern-only "Log Level per Request" control once an `auto` server resolves
   * to legacy at connect time (#1629). A pinned `legacy` era hides it
   * regardless (no connection needed).
   */
  negotiatedEra?: ProtocolEra;
  onOAuthChange: (oauth: OAuthSettings) => void;
  onClearStoredOAuth?: () => void;
  onAddRoot: () => void;
  onRemoveRoot: (index: number) => void;
  onRootChange: (index: number, uri: string, name: string) => void;
}

// Protocol-era options (SEP §7.8). Values are `ServerProtocolEra`; the pinned
// modern revision is an internal detail (MODERN_PROTOCOL_VERSION), so the label
// stays version-free.
// #2989 — the leg 3 `private_key_jwt` key. A pasted PEM loses its line breaks
// in a single-line input; that is harmless, because the parser ignores
// whitespace inside the PEM body.
const RESOURCE_AS_PRIVATE_KEY_DESCRIPTION =
  "在资源授权服务器上为这个客户端登记的 PKCS#8 PEM 或私钥 JWK。填了之后，换 token 时用 private_key_jwt 证明身份（用这把密钥签的客户端断言，aud 是 token 端点），不再发送客户端密钥。放在密钥库里，不写进 mcp.json。";

const PROTOCOL_ERA_OPTIONS: { value: ServerProtocolEra; label: string }[] = [
  { value: "legacy", label: "旧版（2025-11-25 握手）" },
  { value: "auto", label: "自动（先探测，不行就用旧版）" },
  { value: "modern", label: "新版（2026-07-28，无会话）" },
];

const PROTOCOL_ERA_VALUES: ReadonlySet<ServerProtocolEra> = new Set(
  PROTOCOL_ERA_OPTIONS.map((o) => o.value),
);

function isProtocolEra(value: string | null): value is ServerProtocolEra {
  return value !== null && PROTOCOL_ERA_VALUES.has(value as ServerProtocolEra);
}

// Modern per-request log-level options (#1629): "Off" plus the eight levels.
// Only meaningful on the modern era; labeled so the "Off" state reads clearly.
const MODERN_LOG_LEVEL_OPTIONS: { value: ModernLogLevel; label: string }[] =
  MODERN_LOG_LEVELS.map((level) => ({
    value: level,
    label: level === "off" ? "关闭（不记日志）" : level,
  }));

const MODERN_LOG_LEVEL_VALUES: ReadonlySet<ModernLogLevel> = new Set(
  MODERN_LOG_LEVELS,
);

function isModernLogLevelValue(value: string | null): value is ModernLogLevel {
  return value !== null && MODERN_LOG_LEVEL_VALUES.has(value as ModernLogLevel);
}

// `rightSectionPointerEvents="auto"` keeps the ClearButton clickable inside the
// input's right section; shared by every clearable field in this form.
const ClearableTextInput = TextInput.withProps({
  rightSectionPointerEvents: "auto",
});

// Read-only display of the OAuth redirect URI (#2524). `rightSectionPointerEvents`
// keeps the CopyButton in the right section clickable, as for ClearableTextInput.
const RedirectUriInput = TextInput.withProps({
  readOnly: true,
  rightSectionPointerEvents: "auto",
});

const LogSizeInput = NumberInput.withProps({
  min: 0,
  step: 100,
});

const TimeoutInput = NumberInput.withProps({
  suffix: " 毫秒",
});

// Positive integers only — `0` is not "unlimited" for a verification budget.
const SkillCountInput = NumberInput.withProps({
  min: 1,
  allowDecimal: false,
  allowNegative: false,
  thousandSeparator: ",",
});

const SkillBytesInput = NumberInput.withProps({
  min: 1,
  allowDecimal: false,
  allowNegative: false,
  thousandSeparator: ",",
  suffix: " 字节",
});

const ExtensionsHint = Text.withProps({
  size: "xs",
  c: "var(--inspector-text-secondary)",
});

const ClearOAuthRow = Flex.withProps({
  align: "flex-start",
  gap: "sm",
  wrap: "wrap",
});

const RemoveIcon = ActionIcon.withProps({
  color: "red",
  variant: "subtle",
});

const AddButton = Button.withProps({
  size: "xs",
  variant: "light",
});

const HintText = Text.withProps({
  size: "sm",
  c: "dimmed",
});

const EmptyHint = Text.withProps({
  size: "sm",
  c: "dimmed",
  fs: "italic",
});

// Matches the label/description pair Mantine renders for a single input, so the
// authorization-parameter row list reads as one labelled field next to Scopes.
const FieldLabel = Text.withProps({
  size: "sm",
  fw: 500,
});

const FieldDescription = Text.withProps({
  size: "xs",
  c: "dimmed",
});

// `align="flex-start"` keeps the key/value/remove controls top-aligned when the
// key input grows an error message, so the row doesn't jump as it appears.
const AuthorizationParamRow = Group.withProps({
  grow: true,
  align: "flex-start",
});

const ClearStoredOAuthButton = Button.withProps({
  variant: "light",
  color: "red",
  size: "compact-sm",
  flex: "0 0 auto",
});

const ClearStoredOAuthHint = Text.withProps({
  size: "sm",
  c: "dimmed",
  flex: 1,
  miw: "12rem",
});

function KeyValueRows({
  items,
  entityLabel,
  onChange,
  onRemove,
}: {
  items: { key: string; value: string }[];
  /**
   * Singular noun for one row ("header", "environment variable", …). Used only
   * to build each control's `aria-label`: the section heading and the "Key" /
   * "Value" placeholders are not programmatically associated with the inputs,
   * so without it an assistive technology cannot tell one section's key box
   * from another's, and every remove button announces only "X". The row number
   * rides along because two rows can carry the same key — mid-edit, or a
   * duplicate a server persisted — and a key-only name would leave both rows'
   * controls indistinguishable, which is the thing this exists to prevent.
   */
  entityLabel: string;
  onChange: (index: number, key: string, value: string) => void;
  onRemove: (index: number) => void;
}) {
  /* v8 ignore next 3 -- unreachable: every caller guards with `length === 0`
     and renders an EmptyHint instead, so KeyValueRows is only mounted with
     a non-empty list. */
  if (items.length === 0) {
    return null;
  }

  return (
    <>
      {items.map((item, index) => {
        const key = item.key.trim();
        const rowLabel = key
          ? `${key}，第 ${index + 1} 行`
          : `第 ${index + 1} 行`;
        return (
          <Group key={index} grow>
            <ClearableTextInput
              placeholder="键"
              aria-label={`${entityLabel}名，${rowLabel}`}
              value={item.key}
              onChange={(e) =>
                onChange(index, e.currentTarget.value, item.value)
              }
              rightSection={
                item.key ? (
                  <ClearButton
                    aria-label={`清除${entityLabel}名，${rowLabel}`}
                    onClick={() => onChange(index, "", item.value)}
                  />
                ) : null
              }
            />
            <ClearableTextInput
              placeholder="值"
              aria-label={`${entityLabel}值，${rowLabel}`}
              value={item.value}
              onChange={(e) => onChange(index, item.key, e.currentTarget.value)}
              rightSection={
                item.value ? (
                  <ClearButton
                    aria-label={`清除${entityLabel}值，${rowLabel}`}
                    onClick={() => onChange(index, item.key, "")}
                  />
                ) : null
              }
            />
            <RemoveIcon
              aria-label={`删除${entityLabel}，${rowLabel}`}
              onClick={() => onRemove(index)}
            >
              X
            </RemoveIcon>
          </Group>
        );
      })}
    </>
  );
}

// Reserved-key rejection is inline per row (#2018): the reason is passed as the
// key input's `error` **string**, so Mantine renders it in the input's own error
// slot and wires the `aria-describedby` association — a bare boolean would mark
// the field invalid without telling a screen reader why. The section-level Alert
// below repeats it so the rejection stays visible when the offending row is
// scrolled out of view.
//
// Each control carries a per-row `aria-label`: the section heading and the
// placeholders are not programmatically associated with the inputs, so without
// one an assistive technology cannot tell the key box from the value box, and
// the remove button announces only "X".
function AuthorizationParamRows({
  params,
  onChange,
  onRemove,
}: {
  params: { key: string; value: string }[];
  onChange: (index: number, key: string, value: string) => void;
  onRemove: (index: number) => void;
}) {
  return (
    <>
      {params.map((param, index) => {
        const rowLabel = param.key.trim() || `第 ${index + 1} 行`;
        return (
          <AuthorizationParamRow key={index}>
            <ClearableTextInput
              aria-label={`授权参数名，${rowLabel}`}
              placeholder="参数（例如 kc_idp_hint）"
              value={param.key}
              error={authorizationParamKeyError(param.key)}
              onChange={(e) =>
                onChange(index, e.currentTarget.value, param.value)
              }
              rightSection={
                param.key ? (
                  <ClearButton
                    onClick={() => onChange(index, "", param.value)}
                  />
                ) : null
              }
            />
            <ClearableTextInput
              aria-label={`授权参数值，${rowLabel}`}
              placeholder="值"
              value={param.value}
              onChange={(e) =>
                onChange(index, param.key, e.currentTarget.value)
              }
              rightSection={
                param.value ? (
                  <ClearButton onClick={() => onChange(index, param.key, "")} />
                ) : null
              }
            />
            <RemoveIcon
              aria-label={`删除授权参数 ${rowLabel}`}
              onClick={() => onRemove(index)}
            >
              X
            </RemoveIcon>
          </AuthorizationParamRow>
        );
      })}
    </>
  );
}

function RootRows({
  roots,
  onChange,
  onRemove,
}: {
  roots: Root[];
  onChange: (index: number, uri: string, name: string) => void;
  onRemove: (index: number) => void;
}) {
  /* v8 ignore next 3 -- unreachable: the caller guards with `length === 0`
     and renders an EmptyHint instead, so RootRows is only mounted with a
     non-empty list. */
  if (roots.length === 0) {
    return null;
  }

  return (
    <>
      {roots.map((root, index) => (
        <Group key={index} grow>
          <ClearableTextInput
            placeholder="URI（例如 file:///path）"
            value={root.uri}
            onChange={(e) =>
              onChange(index, e.currentTarget.value, root.name ?? "")
            }
            rightSection={
              root.uri ? (
                <ClearButton
                  onClick={() => onChange(index, "", root.name ?? "")}
                />
              ) : null
            }
          />
          <ClearableTextInput
            placeholder="名字（可不填）"
            value={root.name ?? ""}
            onChange={(e) => onChange(index, root.uri, e.currentTarget.value)}
            rightSection={
              root.name ? (
                <ClearButton onClick={() => onChange(index, root.uri, "")} />
              ) : null
            }
          />
          <RemoveIcon onClick={() => onRemove(index)}>X</RemoveIcon>
        </Group>
      ))}
    </>
  );
}

export function ServerSettingsForm({
  settings,
  serverType = "streamable-http",
  isStdio,
  expandedSections,
  onExpandedSectionsChange,
  onAddHeader,
  onRemoveHeader,
  onHeaderChange,
  onAddEnv,
  onRemoveEnv,
  onEnvChange,
  onCwdChange,
  onMetadataChange,
  onTimeoutChange,
  onAutoRefreshChange,
  onPaginatedListsChange,
  onSuppressNotificationStreamChange,
  onCookieJarChange,
  onAdvertisedExtensionChange,
  rendersApps = true,
  onMaxFetchRequestsChange,
  onSkillCatalogLimitChange,
  onProtocolEraChange,
  onModernLogLevelChange,
  negotiatedEra,
  onOAuthChange,
  onClearStoredOAuth,
  onAddRoot,
  onRemoveRoot,
  onRootChange,
}: ServerSettingsFormProps) {
  const oauthCapable = isOAuthCapableServerType(serverType);
  // Under enterprise-managed auth these fields hold the *resource authorization
  // server* credentials (leg 3 — its registered client), not the app/IdP pair
  // configured in Client Settings. The toggle's label mentions the IdP, which
  // pulls the reader toward the wrong pair — so qualify the labels and add a
  // description when EMA is on (#1692).
  const enterpriseManaged = settings.enterpriseManaged ?? false;
  const clientIdLabel = enterpriseManaged
    ? "资源授权服务器客户端 ID"
    : "客户端 ID";
  const clientSecretLabel = enterpriseManaged
    ? "资源授权服务器客户端密钥"
    : "客户端密钥";
  // The exact redirect URI the connect path sends (#2524). Read from the same
  // `redirectUrlProvider` the OAuth flow uses, so this field cannot drift from
  // the value the authorization server actually receives. It follows the
  // address bar's origin, which is why it is computed rather than hard-coded.
  const oauthRedirectUri = redirectUrlProvider.getRedirectUrl();
  // Under EMA the authorization request carrying this URI goes to the
  // enterprise IdP, so it is registered on the IdP client from Client Settings
  // — not on the Resource AS client named by the fields beside it.
  const redirectUriOriginNote =
    "它跟着打开 Inspector 的地址走。localhost 和 127.0.0.1、端口、主机变了，这里都会变。";
  const redirectUriDescription = enterpriseManaged
    ? `把这个 URI 原样登记到「客户端设置」里的企业 IdP 客户端上。发给 IdP 的授权请求会带上它，不是上面那个资源授权服务器客户端。${redirectUriOriginNote}`
    : `用预先登记的客户端 ID 时，把这个 URI 原样登记到授权服务器。${redirectUriOriginNote}`;
  const resourceAsDescription = enterpriseManaged
    ? "资源授权服务器上登记的客户端凭证（EMA 第 3 段），不是应用的客户端 id 和密钥。那些填在「客户端设置」。"
    : undefined;
  // A resource AS that registers public clients issues no secret, and leg 3
  // redeems without one (#2725) — so say the field may stay empty.
  const resourceAsSecretDescription = enterpriseManaged
    ? `${resourceAsDescription} 公开客户端可以留空（token_endpoint_auth_method "none"）。`
    : undefined;
  // The modern per-request "Log Level per Request" control is meaningless on a
  // legacy connection (#1629). Hide it when legacy is pinned, or when an `auto`
  // server negotiated legacy at connect time. A pinned `modern` server, and an
  // `auto` server that is either not yet connected or resolved to modern, keep
  // it visible.
  const configuredEra = settings.protocolEra ?? DEFAULT_PROTOCOL_ERA;
  // The standalone GET stream exists only on a legacy-era Streamable HTTP
  // connection; a pinned-modern server never opens it, so the box would be a
  // no-op there (#2317). `auto` keeps it, since it may resolve to legacy.
  const showSuppressNotificationStream =
    serverType === "streamable-http" && configuredEra !== "modern";
  // Cookies only exist on the HTTP transports; stdio has no use for a jar.
  const showCookieJar =
    serverType === "streamable-http" || serverType === "sse";
  const showModernLogLevel =
    configuredEra === "modern" ||
    (configuredEra === "auto" && negotiatedEra !== "legacy");
  const handleMaxFetchRequestsChange = (value: number | string) => {
    if (typeof value === "number") {
      onMaxFetchRequestsChange(value);
      return;
    }
    // Mantine emits "" when the field is cleared. Don't coerce that to 0 — 0
    // means "unlimited", and since the value applies live on modal close,
    // clearing-to-retype-then-closing would silently switch the log to
    // unlimited. Keep the current value on an empty/NaN parse; reserve 0 for an
    // explicit numeric entry.
    const parsed = parseInt(value, 10);
    onMaxFetchRequestsChange(
      Number.isNaN(parsed) ? settings.maxFetchRequests : parsed,
    );
  };
  // Absent settings render as the defaults `verifySkills` will actually apply.
  const skillCatalogBudget = resolveSkillCatalogBudget(settings);
  const handleSkillCatalogLimitChange =
    (field: SkillCatalogLimitField, current: number) =>
    (value: number | string) => {
      // Mantine emits "" on a clear. Like the Network Log Size field, keep the
      // current value rather than persisting something `verifySkills` would
      // discard — a cleared or zero budget is not a meaningful setting here.
      const parsed = typeof value === "number" ? value : parseInt(value, 10);
      onSkillCatalogLimitChange(
        field,
        isSkillCatalogLimit(parsed) ? parsed : current,
      );
    };
  const handleTimeoutChange =
    (field: "connectionTimeout" | "requestTimeout" | "taskTtl") =>
    (value: number | string) => {
      const numValue =
        typeof value === "string" ? parseInt(value, 10) || 0 : value;
      onTimeoutChange(field, numValue);
    };

  // #2018 — custom authorization-request parameters. The rows ride the single
  // `onOAuthChange` callback with the rest of the Authorization section rather
  // than growing three more props on this form.
  const authorizationParams = settings.oauthAuthorizationParams ?? [];

  function currentOAuth(): OAuthSettings {
    return {
      clientId: settings.oauthClientId ?? "",
      clientSecret: settings.oauthClientSecret ?? "",
      clientPrivateKey: settings.oauthClientPrivateKey ?? "",
      scopes: settings.oauthScopes ?? "",
      authorizationParams,
      authorizationUrl: settings.oauthAuthorizationUrl ?? "",
      tokenUrl: settings.oauthTokenUrl ?? "",
      enterpriseManaged: settings.enterpriseManaged ?? false,
      onInsufficientScope: settings.oauthOnInsufficientScope,
      // Unset means the default, on — only an explicit opt-out is stored.
      requestRefreshToken: settings.oauthRequestRefreshToken ?? true,
      // Unset means the default, off — only an explicit opt-in is stored.
      scopeOnRefresh: settings.oauthScopeOnRefresh ?? false,
      // Unset means the default, off — only an explicit opt-in is stored.
      skipIssuerMetadataValidation:
        settings.oauthSkipIssuerMetadataValidation ?? false,
      // Unset means the default, on — only an explicit opt-out is stored.
      revokeOnClear: settings.oauthRevokeOnClear ?? true,
    };
  }

  // #1906 — the overrides are suppressed under EMA for the same reason the
  // custom authorization parameters are: that leg authorizes against the
  // enterprise IdP, a different authorization server.
  const endpointOverrideEmaNote = settings.enterpriseManaged
    ? " 开着企业统一授权时不生效：那条流程找的是企业 IdP，是另一台授权服务器。"
    : "";

  // #2068 — the opt-out only removes the SDK's *automatic* `offline_access`.
  // `prompt=consent` keys off the scope, not the grant, so an `offline_access`
  // the user typed here still forces the prompt the checkbox claims to avoid.
  // Flag that combination rather than letting it read as a fixed configuration.
  const scopesIncludeOfflineAccess = (settings.oauthScopes ?? "")
    .split(/\s+/)
    .includes("offline_access");
  const refreshTokenOptedOut = settings.oauthRequestRefreshToken === false;

  // #2068 — annotated under EMA. Not because the provider is bypassed (EMA
  // wraps a BaseOAuthClientProvider and forwards its `clientMetadata`), but
  // because the IdP authorization leg — the one the user signs in through —
  // uses a fixed `openid offline_access` scope this setting cannot change. The
  // control therefore cannot affect EMA's consent behavior, which is the whole
  // reason to touch it. Say so rather than leave it looking effective, matching
  // how the endpoint overrides annotate themselves.
  const refreshTokenEmaNote = settings.enterpriseManaged
    ? " 开着企业统一授权时不生效：那条流程用企业 IdP 自己固定的 scope 登录，这个设置改不了。"
    : "";

  const rejectedParamKeys = authorizationParams
    .map((p) => p.key.trim())
    .filter((key) => isReservedAuthorizationParam(key));

  function changeAuthorizationParams(
    params: { key: string; value: string }[],
  ): void {
    onOAuthChange({ ...currentOAuth(), authorizationParams: params });
  }

  function handleRequestRefreshTokenChange(
    event: ChangeEvent<HTMLInputElement>,
  ): void {
    onOAuthChange({
      ...currentOAuth(),
      requestRefreshToken: event.currentTarget.checked,
    });
  }

  function handleScopeOnRefreshChange(
    event: ChangeEvent<HTMLInputElement>,
  ): void {
    onOAuthChange({
      ...currentOAuth(),
      scopeOnRefresh: event.currentTarget.checked,
    });
  }

  function handleSkipIssuerMetadataValidationChange(
    event: ChangeEvent<HTMLInputElement>,
  ): void {
    onOAuthChange({
      ...currentOAuth(),
      skipIssuerMetadataValidation: event.currentTarget.checked,
    });
  }

  function handleRevokeOnClearChange(
    event: ChangeEvent<HTMLInputElement>,
  ): void {
    onOAuthChange({
      ...currentOAuth(),
      revokeOnClear: event.currentTarget.checked,
    });
  }

  function handleAddAuthorizationParam(): void {
    changeAuthorizationParams([...authorizationParams, { key: "", value: "" }]);
  }

  function handleRemoveAuthorizationParam(index: number): void {
    changeAuthorizationParams(
      authorizationParams.filter((_, i) => i !== index),
    );
  }

  function handleAuthorizationParamChange(
    index: number,
    key: string,
    value: string,
  ): void {
    changeAuthorizationParams(
      authorizationParams.map((p, i) => (i === index ? { key, value } : p)),
    );
  }

  return (
    // Stays inline: Accordion is a compound, `multiple`-discriminated generic,
    // so `.withProps({ multiple: true, ... })` loses its JSX call signature
    // (same tooling limit as Box).
    <Accordion
      multiple
      variant="separated"
      value={expandedSections}
      onChange={(value) =>
        onExpandedSectionsChange(value as ServerSettingsSection[])
      }
    >
      <Accordion.Item value="options">
        <Accordion.Control>选项</Accordion.Control>
        <Accordion.Panel>
          <Stack gap="md">
            <Select
              label="协议代际"
              description="跟这台服务器谈哪一代 MCP 协议，跟传输方式无关。旧版走 2025-11-25 的 initialize 握手；自动会先试 server/discover，不行就退回旧版；新版固定用 2026-07-28、没有会话。默认是旧版，调试工具不该自己去探测。"
              data={PROTOCOL_ERA_OPTIONS}
              value={settings.protocolEra ?? DEFAULT_PROTOCOL_ERA}
              onChange={(value) => {
                // Select emits `string | null`; the null (cleared) case is
                // unreachable here — the field is not clearable and the value
                // always resolves to a known era.
                /* v8 ignore next -- Select never emits an out-of-range value */
                if (isProtocolEra(value)) onProtocolEraChange(value);
              }}
              allowDeselect={false}
            />
            {showModernLogLevel && (
              <Select
                label="每次请求的日志级别"
                description="只有新版才有用。2026-07-28 的服务器没有 logging/setLevel，客户端在每个请求的 _meta 里带上这个级别，日志回到发出这个请求的流上。选关闭就不收日志。默认是 debug，连上新版就能看到服务器日志。旧版服务器不看这个，用 Set Active Level。"
                data={MODERN_LOG_LEVEL_OPTIONS}
                value={settings.modernLogLevel ?? DEFAULT_MODERN_LOG_LEVEL}
                onChange={(value) => {
                  // Select emits `string | null`; not clearable, so the value
                  // always resolves to a known option.
                  /* v8 ignore next -- Select never emits an out-of-range value */
                  if (isModernLogLevelValue(value))
                    onModernLogLevelChange(value);
                }}
                allowDeselect={false}
              />
            )}
            <Checkbox
              label="列表变化时自动刷新"
              description="勾上后，服务器发来 */list_changed 通知时，工具、提示词、资源列表会自己刷新。不勾的话，只出现「列表变了」的提示，你再手动刷新。"
              checked={settings.autoRefreshOnListChanged ?? false}
              onChange={(e) => onAutoRefreshChange(e.currentTarget.checked)}
            />
            <Checkbox
              label="列表一次只取一页"
              description="勾上后，工具、资源、提示词列表只加载一页，并出现「加载下一页」。服务器列表特别大时可以用。侧边栏里每个列表的开关也会改这里。"
              checked={settings.paginatedLists ?? false}
              onChange={(e) => onPaginatedListsChange(e.currentTarget.checked)}
            />
            {showSuppressNotificationStream ? (
              <Checkbox
                label="关掉通知流"
                description="只有旧版才有用。勾上后，initialize 握手之后不再单独开 GET 通知流。不在某次请求响应里的服务器通知——列表变化、资源更新、单独的日志——勾上之后就收不到。用来试一台服务器：initialize 能答，但之后每个请求都超时，是不是因为同时开不了第二个请求；也能先连上看看。新版连接本来就不开这条流，不受影响。下次连接时生效。"
                checked={settings.suppressNotificationStream ?? false}
                onChange={(e) =>
                  onSuppressNotificationStreamChange(e.currentTarget.checked)
                }
              />
            ) : null}
            {showCookieJar ? (
              <Checkbox
                label="启用 HTTP Cookie（粘住同一台机器）"
                description="勾上后，服务器设的 cookie 会记在这次连接里，之后发给同一个来源。用在多副本、靠 cookie 把请求粘在同一台上的负载均衡：initialize 之后的请求如果落到没有会话的副本，会 404 Session not found。cookie 只放在这次连接的内存里，不保存，也不发给别的来源。下次连接时生效。"
                checked={settings.cookieJar ?? false}
                onChange={(e) => onCookieJarChange(e.currentTarget.checked)}
              />
            ) : null}
            <LogSizeInput
              label="网络日志条数"
              description="这台服务器的网络日志最多留多少条 HTTP 请求。超出后旧的会挤掉；挤掉之后才到的响应体也会丢掉。填 0 表示不限（不建议）。对当前连接马上生效。"
              value={settings.maxFetchRequests}
              onChange={handleMaxFetchRequestsChange}
            />
            {isStdio ? (
              <ClearableTextInput
                label="工作目录"
                description="本地进程（stdio）从哪个目录启动。留空就沿用 Inspector 的工作目录。"
                placeholder="（沿用）"
                value={settings.cwd ?? ""}
                onChange={(e) => onCwdChange(e.currentTarget.value)}
                rightSection={
                  settings.cwd ? (
                    <ClearButton onClick={() => onCwdChange("")} />
                  ) : null
                }
              />
            ) : null}
          </Stack>
        </Accordion.Panel>
      </Accordion.Item>

      <Accordion.Item value="extensions">
        <Accordion.Control>对外声明的扩展</Accordion.Control>
        <Accordion.Panel>
          <Stack gap="xs">
            <ExtensionsHint>
              Inspector 在客户端能力里向这台服务器声明哪些扩展。服务器可能按客户端声明的内容注册不同的工具，拨这些开关就是为了调试这个。下次连接时生效。
            </ExtensionsHint>
            {ADVERTISABLE_EXTENSIONS.map((ext) => (
              <Checkbox
                key={ext.key}
                label={ext.label}
                checked={isExtensionAdvertised(settings, ext, rendersApps)}
                onChange={(e) =>
                  onAdvertisedExtensionChange(ext.key, e.currentTarget.checked)
                }
              />
            ))}
          </Stack>
        </Accordion.Panel>
      </Accordion.Item>

      {isStdio ? (
        <Accordion.Item value="environment">
          <Accordion.Control>环境变量</Accordion.Control>
          <Accordion.Panel>
            <Stack gap="md">
              <Group justify="space-between">
                <HintText>
                  传给本地进程（stdio）的环境变量。
                </HintText>
                <AddButton onClick={onAddEnv}>添加环境变量</AddButton>
              </Group>
              {settings.env.length === 0 ? (
                <EmptyHint>还没有环境变量</EmptyHint>
              ) : (
                <KeyValueRows
                  items={settings.env}
                  entityLabel="环境变量"
                  onChange={onEnvChange}
                  onRemove={onRemoveEnv}
                />
              )}
            </Stack>
          </Accordion.Panel>
        </Accordion.Item>
      ) : null}

      <Accordion.Item value="headers">
        <Accordion.Control>自定义请求头</Accordion.Control>
        <Accordion.Panel>
          <Stack gap="md">
            <Group justify="space-between">
              <HintText>
                发给这台服务器的每个 HTTP 请求都会带上这些头。下次连接时生效。自定义的
                Authorization 头只在 OAuth 还没有 access token
                时发送；拿到 token 之后，SDK 会改发 token。
              </HintText>
              <AddButton onClick={onAddHeader}>添加请求头</AddButton>
            </Group>
            {settings.headers.length === 0 ? (
              <EmptyHint>还没有自定义请求头</EmptyHint>
            ) : (
              <KeyValueRows
                items={settings.headers}
                entityLabel="请求头"
                onChange={onHeaderChange}
                onRemove={onRemoveHeader}
              />
            )}
          </Stack>
        </Accordion.Panel>
      </Accordion.Item>

      <Accordion.Item value="metadata">
        <Accordion.Control>请求附带信息</Accordion.Control>
        <Accordion.Panel>
          <Stack gap="md">
            <HintText>
              合并进发给这台服务器的每个 MCP 请求的 <Code>_meta</Code>
              ，是一段 JSON。值可以是任意 JSON：对象、数组、数字、布尔、
              <Code>null</Code>
              ，不限于字符串。保持 <Code>{"{}"}</Code>{" "}
              就不发送。协议留用的键有自己的形状：
              <Code>progressToken</Code>{" "}
              必须是字符串，或 JavaScript 能精确表示的整数；
              <Code>io.modelcontextprotocol/related-task</Code>{" "}
              必须是带字符串 <Code>taskId</Code>{" "}
              的对象。形状不对的留用键会从请求里丢掉，不会发出去。
            </HintText>
            <JsonObjectInput
              ariaLabel="请求附带的 JSON"
              value={settings.metadata}
              onChange={onMetadataChange}
            />
          </Stack>
        </Accordion.Panel>
      </Accordion.Item>

      <Accordion.Item value="timeouts">
        <Accordion.Control>超时</Accordion.Control>
        <Accordion.Panel>
          <Group>
            <TimeoutInput
              label="连接超时"
              value={settings.connectionTimeout}
              onChange={handleTimeoutChange("connectionTimeout")}
            />
            <TimeoutInput
              label="请求超时"
              value={settings.requestTimeout}
              onChange={handleTimeoutChange("requestTimeout")}
            />
            <TimeoutInput
              label="任务 TTL"
              min={1}
              value={settings.taskTtl}
              onChange={handleTimeoutChange("taskTtl")}
            />
          </Group>
        </Accordion.Panel>
      </Accordion.Item>

      <Accordion.Item value="skills">
        <Accordion.Control>技能</Accordion.Control>
        <Accordion.Panel>
          <Stack gap="xs">
            <SkillCountInput
              label="技能数量上限"
              description="一次核对最多读多少个技能的文件（CLI 的 --verify，或 TUI 的技能面板）。超出的仍然列出来，标成没核对完，不再检查。"
              value={skillCatalogBudget.maxSkills}
              onChange={handleSkillCatalogLimitChange(
                "skillCatalogMaxSkills",
                skillCatalogBudget.maxSkills,
              )}
            />
            <SkillBytesInput
              label="目录大小上限"
              description="一次核对里，所有技能加起来最多读多少字节。到了上限就不再读，剩下的标成没核对完。"
              value={skillCatalogBudget.maxBytes}
              onChange={handleSkillCatalogLimitChange(
                "skillCatalogMaxBytes",
                skillCatalogBudget.maxBytes,
              )}
            />
          </Stack>
        </Accordion.Panel>
      </Accordion.Item>

      <Accordion.Item value="roots">
        <Accordion.Control>根目录</Accordion.Control>
        <Accordion.Panel>
          <Stack gap="md">
            <Group justify="space-between">
              <HintText>
                设置服务器能访问的根目录。每个都要有 URI，名字可以不填。
              </HintText>
              <AddButton onClick={onAddRoot}>添加根目录</AddButton>
            </Group>
            {settings.roots.length === 0 ? (
              <EmptyHint>还没有根目录</EmptyHint>
            ) : (
              <RootRows
                roots={settings.roots}
                onChange={onRootChange}
                onRemove={onRemoveRoot}
              />
            )}
          </Stack>
        </Accordion.Panel>
      </Accordion.Item>

      {oauthCapable ? (
        <Accordion.Item value="oauth">
          <Accordion.Control>OAuth 设置</Accordion.Control>
          <Accordion.Panel>
            <Stack gap="md">
              <Checkbox
                label="企业统一授权"
                description="走配好的企业 IdP 登录，而不是跟 MCP 授权服务器做交互式 OAuth。下面的 OAuth 字段是资源授权服务器的凭证。"
                checked={enterpriseManaged}
                onChange={(e) =>
                  onOAuthChange({
                    ...currentOAuth(),
                    enterpriseManaged: e.currentTarget.checked,
                  })
                }
              />
              <HintText>给需要登录的服务器预先填好 OAuth 凭证</HintText>
              <ClearableTextInput
                label={clientIdLabel}
                description={resourceAsDescription}
                value={settings.oauthClientId ?? ""}
                onChange={(e) =>
                  onOAuthChange({
                    ...currentOAuth(),
                    clientId: e.currentTarget.value,
                  })
                }
                rightSection={
                  settings.oauthClientId ? (
                    <ClearButton
                      onClick={() =>
                        onOAuthChange({ ...currentOAuth(), clientId: "" })
                      }
                    />
                  ) : null
                }
              />
              <ClearableTextInput
                label={clientSecretLabel}
                description={resourceAsSecretDescription}
                value={settings.oauthClientSecret ?? ""}
                type="password"
                onChange={(e) =>
                  onOAuthChange({
                    ...currentOAuth(),
                    clientSecret: e.currentTarget.value,
                  })
                }
                rightSection={
                  settings.oauthClientSecret ? (
                    <ClearButton
                      onClick={() =>
                        onOAuthChange({ ...currentOAuth(), clientSecret: "" })
                      }
                    />
                  ) : null
                }
              />
              {/* #2989 — used only at EMA leg 3, so shown only while EMA is on. */}
              {enterpriseManaged ? (
                <ClearableTextInput
                  label="资源授权服务器客户端私钥"
                  description={RESOURCE_AS_PRIVATE_KEY_DESCRIPTION}
                  placeholder="-----BEGIN PRIVATE KEY----- … 或一段私钥 JWK"
                  value={settings.oauthClientPrivateKey ?? ""}
                  type="password"
                  onChange={(e) =>
                    onOAuthChange({
                      ...currentOAuth(),
                      clientPrivateKey: e.currentTarget.value,
                    })
                  }
                  rightSection={
                    settings.oauthClientPrivateKey ? (
                      <ClearButton
                        aria-label="清除资源授权服务器客户端私钥"
                        onClick={() =>
                          onOAuthChange({
                            ...currentOAuth(),
                            clientPrivateKey: "",
                          })
                        }
                      />
                    ) : null
                  }
                />
              ) : null}
              <RedirectUriInput
                label="回调 URI"
                description={redirectUriDescription}
                value={oauthRedirectUri}
                rightSection={
                  <CopyButton value={oauthRedirectUri} label="回调 URI" />
                }
              />
              <ClearableTextInput
                label="权限范围"
                description="用空格分开的 OAuth scope（RFC 6749）。不要用逗号。用逗号写成一项的话，会当成一个无效 token 发给授权服务器，被拒绝。"
                placeholder="mcp tools:read env:read"
                value={settings.oauthScopes ?? ""}
                onChange={(e) =>
                  onOAuthChange({
                    ...currentOAuth(),
                    scopes: e.currentTarget.value,
                  })
                }
                rightSection={
                  settings.oauthScopes ? (
                    <ClearButton
                      onClick={() =>
                        onOAuthChange({ ...currentOAuth(), scopes: "" })
                      }
                    />
                  ) : null
                }
              />
              <Checkbox
                label="申请刷新 token"
                description={`声明 refresh_token 授权，授权服务器可以发刷新 token，不用重新登录就能换新的 access token。有的授权服务器会拒绝 offline_access 和这个授权附带的强制同意提示，那种情况就取消勾选。下次连接时生效。${refreshTokenEmaNote}`}
                checked={settings.oauthRequestRefreshToken ?? true}
                onChange={handleRequestRefreshTokenChange}
              />
              <Checkbox
                label="刷新 token 时带上 scope"
                description="刷新请求里带上已授予的 scope。有的授权服务器不带 scope 就拒绝刷新，比如 Microsoft Entra ID 在客户端和资源是同一个应用登记时会回 AADSTS90009。其他情况不要勾：有的授权服务器看到刷新请求带了 scope，会收窄或改掉原来的授权。下次连接时生效。"
                checked={settings.oauthScopeOnRefresh ?? false}
                onChange={handleScopeOnRefreshChange}
              />
              <Checkbox
                label="跳过 issuer 元数据校验"
                description="这会减弱安全：授权服务器元数据里的 issuer 和取文档的 URL 对不上时也接受，跳过 RFC 8414 里防止文档指向另一台授权服务器的检查。只在你信任、并且已知会发布对不上的 issuer 时勾上，比如 Microsoft Entra ID 的多租户端点（/organizations/v2.0、/common/v2.0）。其他情况不要勾。下次连接时生效。"
                checked={settings.oauthSkipIssuerMetadataValidation ?? false}
                onChange={handleSkipIssuerMetadataValidationChange}
              />
              <Checkbox
                label="清除时撤销 token"
                description="清除存着的 OAuth 状态时，调用授权服务器的 RFC 7009 撤销端点，授权跟着这次会话结束，而不是一直有效到过期。没公布 revocation_endpoint 的服务器不受影响。取消勾选可以复现「断开后 token 还活着」的客户端。"
                checked={settings.oauthRevokeOnClear ?? true}
                onChange={handleRevokeOnClearChange}
              />
              {refreshTokenOptedOut && scopesIncludeOfflineAccess ? (
                <Alert color="yellow" title="offline_access 还是会带上">
                  上面的权限范围里写了 offline_access。只要请求了这个
                  scope，就会加上 prompt=consent，跟这个勾选无关。也要从权限范围里删掉，不然这个勾选想避开的同意提示还是会发出去。
                </Alert>
              ) : null}
              <Stack gap="xs">
                <FieldLabel>额外授权参数</FieldLabel>
                <FieldDescription>
                  只附加到授权请求的查询参数上，不会加到换 token
                  的请求。用来放各家特有的提示，比如 kc_idp_hint、login_hint、prompt、acr_values、audience。
                  {settings.enterpriseManaged
                    ? " 开着企业统一授权时不会发送：那条流程找的是企业 IdP，是另一台授权服务器。"
                    : ""}
                </FieldDescription>
                {authorizationParams.length === 0 ? (
                  <EmptyHint>还没有额外参数</EmptyHint>
                ) : (
                  <AuthorizationParamRows
                    params={authorizationParams}
                    onChange={handleAuthorizationParamChange}
                    onRemove={handleRemoveAuthorizationParam}
                  />
                )}
                {rejectedParamKeys.length > 0 ? (
                  <Alert color="red" title="留用参数已忽略">
                    {`${rejectedParamKeys.join(", ")} 由授权流程填写，不会发出去。改掉会弄坏 PKCE、CSRF 的 state 绑定，或资源指示。留用的有：${RESERVED_AUTHORIZATION_PARAMS.join(
                      ", ",
                    )}。`}
                  </Alert>
                ) : null}
                <AddButton onClick={handleAddAuthorizationParam}>
                  添加参数
                </AddButton>
              </Stack>
              <ClearableTextInput
                label="授权 URL 覆盖"
                description={`留空就用授权服务器元数据里的 authorization_endpoint。填上可以把这台服务器指到开发或预发的授权服务器。只换端点，发现到的 issuer 不变，所以回调时如果授权服务器公布的 issuer 不一样，会被拒绝（RFC 9207）。${endpointOverrideEmaNote}`}
                placeholder="https://staging.auth.example.com/authorize"
                value={settings.oauthAuthorizationUrl ?? ""}
                error={oauthEndpointUrlError(
                  settings.oauthAuthorizationUrl ?? "",
                )}
                onChange={(e) =>
                  onOAuthChange({
                    ...currentOAuth(),
                    authorizationUrl: e.currentTarget.value,
                  })
                }
                rightSection={
                  settings.oauthAuthorizationUrl ? (
                    <ClearButton
                      onClick={() =>
                        onOAuthChange({
                          ...currentOAuth(),
                          authorizationUrl: "",
                        })
                      }
                    />
                  ) : null
                }
              />
              <ClearableTextInput
                label="token URL 覆盖"
                description={`留空就用元数据里的 token_endpoint。和授权 URL 互不影响，可以只改其中一个。${endpointOverrideEmaNote}`}
                placeholder="https://staging.auth.example.com/token"
                value={settings.oauthTokenUrl ?? ""}
                error={oauthEndpointUrlError(settings.oauthTokenUrl ?? "")}
                onChange={(e) =>
                  onOAuthChange({
                    ...currentOAuth(),
                    tokenUrl: e.currentTarget.value,
                  })
                }
                rightSection={
                  settings.oauthTokenUrl ? (
                    <ClearButton
                      onClick={() =>
                        onOAuthChange({ ...currentOAuth(), tokenUrl: "" })
                      }
                    />
                  ) : null
                }
              />
              <Select
                label="权限不够时"
                description="遇到 403 insufficient_scope（SEP-2350）时：用累计的 scope 重新授权，或者把错误直接显示出来。"
                data={[
                  {
                    value: "reauthorize",
                    label: "重新授权（合并 scope）",
                  },
                  { value: "throw", label: "直接显示错误" },
                ]}
                value={settings.oauthOnInsufficientScope ?? "reauthorize"}
                onChange={(value) =>
                  onOAuthChange({
                    ...currentOAuth(),
                    onInsufficientScope:
                      value === "throw" ? "throw" : "reauthorize",
                  })
                }
                allowDeselect={false}
              />
              {onClearStoredOAuth ? (
                <ClearOAuthRow>
                  <ClearStoredOAuthButton onClick={onClearStoredOAuth}>
                    清除登录状态
                  </ClearStoredOAuthButton>
                  <ClearStoredOAuthHint>
                    删掉这台服务器存着的 token 和客户端注册。如果当前连着，会断开。
                  </ClearStoredOAuthHint>
                </ClearOAuthRow>
              ) : null}
            </Stack>
          </Accordion.Panel>
        </Accordion.Item>
      ) : null}
    </Accordion>
  );
}
