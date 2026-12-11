import { useState } from "react";
import {
  Accordion,
  Alert,
  Badge,
  Button,
  Checkbox,
  Group,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import { ClearButton } from "../../elements/ClearButton/ClearButton";
import type { EmaIdpLoginState } from "@inspector/core/auth/ema/idpSession.js";
import {
  formRedirectUri,
  validateClientSettings,
  type ClientSettingsFormValues,
  type OAuthRegistrationError,
} from "./clientSettingsValues.js";
import { getOAuthCallbackPath } from "../../../lib/oauthCallbackPath";
import { DEFAULT_OAUTH_CALLBACK_PATH } from "@inspector/core/client/config-parse.js";

import {
  WebhookReceiverSettings,
  type WebhookReceiverSettingsProps,
} from "../WebhookReceiverSettings/WebhookReceiverSettings";

export type ClientSettingsSection = "ema" | "cimd" | "redirect" | "webhook";

export interface ClientSettingsFormProps {
  settings: ClientSettingsFormValues;
  expandedSections: ClientSettingsSection[];
  onExpandedSectionsChange: (sections: ClientSettingsSection[]) => void;
  onSettingsChange: (
    settings:
      | ClientSettingsFormValues
      | ((prev: ClientSettingsFormValues) => ClientSettingsFormValues),
  ) => void;
  emaIdpLoginState?: EmaIdpLoginState;
  onEmaIdpLogout?: () => void;
  /**
   * Force all field errors to show, including required-but-blank fields (EMA's
   * issuer/clientId, CIMD's metadata URL). The parent sets this when a
   * save/close is attempted with an incomplete or invalid config, so nothing is
   * silently dropped without explanation.
   */
  revealErrors?: boolean;
  /**
   * Last Dynamic Client Registration rejection from an authorization server
   * (SEP-837), surfaced so the user can see *why* DCR failed and adjust (switch
   * to CIMD, fix the redirect URI). Cleared by the parent on the next attempt.
   */
  registrationError?: OAuthRegistrationError;
  /**
   * The Events webhook receiver (#3064), shown as its own collapsible section
   * (`"webhook"`, #3103) only when the backend offers one.
   */
  webhookReceiver?: WebhookReceiverSettingsProps;
}

const HintText = Text.withProps({
  size: "sm",
  c: "dimmed",
});

const ErrorAlert = Alert.withProps({
  color: "red",
  variant: "light",
  title: "客户端注册被拒绝了",
});

// `rightSectionPointerEvents="auto"` keeps the ClearButton clickable inside the
// input's right section; shared by every clearable field here.
const ClearableTextInput = TextInput.withProps({
  rightSectionPointerEvents: "auto",
});

const IdpSessionRow = Group.withProps({
  justify: "space-between",
  align: "flex-start",
  wrap: "nowrap",
});

const IdpSessionStack = Stack.withProps({
  gap: 4,
  flex: 1,
});

const SectionLabel = Text.withProps({
  size: "sm",
  fw: 500,
});

const SessionBadge = Badge.withProps({
  w: "fit-content",
  variant: "light",
});

const SignOutButton = Button.withProps({
  variant: "light",
  color: "red",
  size: "compact-sm",
});

/** This page's origin, for the redirect URI hints. */
function pageOrigin(): string {
  /* v8 ignore next -- happy-dom always defines `window`; this is the SSR/no-DOM guard */
  return typeof window !== "undefined"
    ? window.location.origin
    : "http://localhost:6274";
}

/** Human-readable one-liner for an RFC 7591 DCR rejection. */
function registrationRejectionSummary(error: OAuthRegistrationError): string {
  const parts = [
    error.error,
    error.errorDescription,
    error.status ? `HTTP ${error.status}` : undefined,
  ].filter(Boolean);
  return parts.length > 0
    ? parts.join(" — ")
    : "授权服务器拒绝了这次客户端注册。";
}

export function ClientSettingsForm({
  settings,
  expandedSections,
  onExpandedSectionsChange,
  onSettingsChange,
  emaIdpLoginState = "none",
  onEmaIdpLogout,
  revealErrors = false,
  registrationError,
  webhookReceiver,
}: ClientSettingsFormProps) {
  function patch(partial: Partial<ClientSettingsFormValues>) {
    onSettingsChange((prev) => ({ ...prev, ...partial }));
  }

  // Defer the issuer error until the field has been blurred so it doesn't nag
  // mid-typing (e.g. while "https:/…" is still incomplete). Once touched it
  // updates live, so the error clears as soon as a valid URL is entered. The
  // parent forces all errors on via `revealErrors` when a close/save is
  // attempted with an incomplete or invalid config — including the
  // required-but-blank fields, which inline validation otherwise leaves silent.
  // The persist gate (canPersistClientSettingsDraft) validates independently, so
  // an incomplete/invalid config is never written regardless of these flags.
  const [issuerTouched, setIssuerTouched] = useState(false);
  const [clientMetadataUrlTouched, setClientMetadataUrlTouched] =
    useState(false);

  // Inline errors flag only a filled-in-wrong field (issuer URL); the
  // require-complete set adds the blank-required fields surfaced on reveal.
  const inlineErrors = validateClientSettings(settings);
  const revealedErrors = validateClientSettings(settings, {
    requireComplete: true,
  });
  const showIssuerError = revealErrors
    ? revealedErrors.issuer
    : issuerTouched
      ? inlineErrors.issuer
      : undefined;
  const showClientIdError = revealErrors ? revealedErrors.clientId : undefined;
  const showClientMetadataUrlError = revealErrors
    ? revealedErrors.clientMetadataUrl
    : clientMetadataUrlTouched
      ? inlineErrors.clientMetadataUrl
      : undefined;

  // Inline from the first keystroke: the path is short and its rules (leading
  // `/`, no query) are visible as soon as they are broken.
  const showCallbackPathError = inlineErrors.oauthCallbackPath;
  const redirectUri = formRedirectUri(
    settings,
    showCallbackPathError,
    pageOrigin(),
    getOAuthCallbackPath(),
  );

  const showIdpSession =
    settings.emaEnabled &&
    settings.issuer.trim() !== "" &&
    emaIdpLoginState !== "none";

  return (
    <Stack gap="md">
      {registrationError && (
        <ErrorAlert>
          <Stack gap={4}>
            <Text size="sm">
              {registrationRejectionSummary(registrationError)}
            </Text>
            <HintText>
              Inspector 按本地客户端注册（application_type
              &quot;native&quot;），这样授权服务器接受它的 localhost 回调
              URI（SEP-837）。如果服务器仍然拒绝动态客户端注册，改用下面的客户端
              ID 元数据文档，或用预先登记的客户端。
            </HintText>
          </Stack>
        </ErrorAlert>
      )}
      {/* Stays inline: Accordion is a compound, `multiple`-discriminated generic,
          so `.withProps({ multiple: true, ... })` loses its JSX call signature
          (same tooling limit as Box). */}
      <Accordion
        multiple
        variant="separated"
        value={expandedSections}
        onChange={(value) =>
          onExpandedSectionsChange(value as ClientSettingsSection[])
        }
      >
        <Accordion.Item value="ema">
          <Accordion.Control>
            企业统一授权
          </Accordion.Control>
          <Accordion.Panel>
            <Stack gap="md">
              <Checkbox
                label="启用企业 IdP"
                description="企业统一授权走你们组织的 IdP 登录，而不是每台 MCP 服务器自己的 OAuth。在参与的 MCP 服务器设置里打开企业统一授权。"
                checked={settings.emaEnabled}
                onChange={(e) => patch({ emaEnabled: e.currentTarget.checked })}
              />
              {settings.emaEnabled && (
                <>
                  <HintText>
                    把这个回调 URI 登记到你的 IdP：{redirectUri}
                  </HintText>
                  <ClearableTextInput
                    label="签发地址（Issuer）"
                    description="企业 IdP 的 issuer URL。"
                    value={settings.issuer}
                    onChange={(e) => patch({ issuer: e.currentTarget.value })}
                    onBlur={() => setIssuerTouched(true)}
                    error={showIssuerError}
                    rightSection={
                      settings.issuer ? (
                        <ClearButton onClick={() => patch({ issuer: "" })} />
                      ) : null
                    }
                  />
                  <ClearableTextInput
                    label="IdP 客户端 ID"
                    description="在企业 IdP 登记的客户端 id（EMA 第 1、2 段），不是每台服务器的资源授权服务器凭证。那些填在「服务器设置 → OAuth 设置」。"
                    value={settings.clientId}
                    onChange={(e) => patch({ clientId: e.currentTarget.value })}
                    error={showClientIdError}
                    rightSection={
                      settings.clientId ? (
                        <ClearButton onClick={() => patch({ clientId: "" })} />
                      ) : null
                    }
                  />
                  <ClearableTextInput
                    label="IdP 客户端密钥"
                    description="企业 IdP 的客户端密钥，需要时才填（EMA 第 1、2 段），不是每台服务器的资源授权服务器凭证。那些填在「服务器设置 → OAuth 设置」。"
                    type="password"
                    value={settings.clientSecret}
                    onChange={(e) =>
                      patch({ clientSecret: e.currentTarget.value })
                    }
                    rightSection={
                      settings.clientSecret ? (
                        <ClearButton
                          onClick={() => patch({ clientSecret: "" })}
                        />
                      ) : null
                    }
                  />
                  {settings.issuer.trim() !== "" && (
                    <IdpSessionRow>
                      <IdpSessionStack>
                        <SectionLabel>IdP 登录</SectionLabel>
                        {emaIdpLoginState === "logged_in" ? (
                          <>
                            <SessionBadge color="green">已登录</SessionBadge>
                            <HintText>
                              企业 IdP 的登录还有效。连上开了企业统一授权的 MCP
                              服务器时，在你退出或登录过期之前，不会再要求 IdP
                              登录。
                            </HintText>
                          </>
                        ) : emaIdpLoginState === "expired" ? (
                          <>
                            <SessionBadge color="yellow">登录过期</SessionBadge>
                            <HintText>
                              缓存的 IdP 登录过期了。下次连接开了企业统一授权的服务器时，会要求
                              IdP 登录。
                            </HintText>
                          </>
                        ) : (
                          <HintText>
                            还没登录企业 IdP。连接开了企业统一授权的 MCP
                            服务器时，会打开 IdP 登录。
                          </HintText>
                        )}
                      </IdpSessionStack>
                      {showIdpSession && onEmaIdpLogout ? (
                        <SignOutButton onClick={onEmaIdpLogout}>
                          退出
                        </SignOutButton>
                      ) : null}
                    </IdpSessionRow>
                  )}
                </>
              )}
            </Stack>
          </Accordion.Panel>
        </Accordion.Item>
        <Accordion.Item value="cimd">
          <Accordion.Control>
            OAuth 客户端 ID 元数据文档
          </Accordion.Control>
          <Accordion.Panel>
            <Stack gap="md">
              <HintText>
                在 2026-07-28 规范里，CIMD 是首选的客户端身份方式。动态客户端注册还能用，CIMD
                关掉时默认走它，但已经不推荐了，改推 CIMD（SEP-991）。
              </HintText>
              <Checkbox
                label="使用客户端 ID 元数据文档"
                description="授权服务器支持 CIMD 时，Inspector 用这份元数据文档的 URL 当作客户端 id。服务器在 OAuth 过程中拉取并核对这份文档。"
                checked={settings.cimdEnabled}
                onChange={(e) =>
                  patch({ cimdEnabled: e.currentTarget.checked })
                }
              />
              {settings.cimdEnabled && (
                <>
                  <HintText>
                    元数据文档必须用 HTTPS 提供。本地夹具可以用普通
                    HTTP，主机只能是 localhost、127.0.0.1 或
                    [::1]，并列出这个回调 URI：{redirectUri}
                  </HintText>
                  <ClearableTextInput
                    label="客户端 ID 元数据文档 URL"
                    description="OAuth 客户端元数据 JSON 的 HTTPS URL。只有 localhost、127.0.0.1 或 [::1] 才接受 http://。"
                    value={settings.clientMetadataUrl}
                    onChange={(e) =>
                      patch({ clientMetadataUrl: e.currentTarget.value })
                    }
                    onBlur={() => setClientMetadataUrlTouched(true)}
                    error={showClientMetadataUrlError}
                    rightSection={
                      settings.clientMetadataUrl ? (
                        <ClearButton
                          onClick={() => patch({ clientMetadataUrl: "" })}
                        />
                      ) : null
                    }
                  />
                </>
              )}
            </Stack>
          </Accordion.Panel>
        </Accordion.Item>
        <Accordion.Item value="redirect">
          <Accordion.Control>OAuth 回调</Accordion.Control>
          <Accordion.Panel>
            <Stack gap="md">
              <ClearableTextInput
                label="回调路径"
                description={`授权服务器跳回这个站点的路径。客户端登记（客户端 ID 元数据文档或预先登记的客户端）写了别的路径时再改。留空则用 ${DEFAULT_OAUTH_CALLBACK_PATH}。`}
                placeholder={DEFAULT_OAUTH_CALLBACK_PATH}
                value={settings.oauthCallbackPath}
                onChange={(e) =>
                  patch({ oauthCallbackPath: e.currentTarget.value })
                }
                error={showCallbackPathError}
                rightSection={
                  settings.oauthCallbackPath ? (
                    <ClearButton
                      onClick={() => patch({ oauthCallbackPath: "" })}
                    />
                  ) : null
                }
              />
              <HintText>回调 URI：{redirectUri}</HintText>
            </Stack>
          </Accordion.Panel>
        </Accordion.Item>
        {webhookReceiver && (
          <Accordion.Item value="webhook">
            <Accordion.Control>Webhook 接收（事件）</Accordion.Control>
            <Accordion.Panel>
              <WebhookReceiverSettings {...webhookReceiver} />
            </Accordion.Panel>
          </Accordion.Item>
        )}
      </Accordion>
    </Stack>
  );
}
