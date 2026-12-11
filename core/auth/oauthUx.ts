import type { AuthChallenge } from "./challenge.js";
import type { IssuerBindingFailure } from "./issuerBinding.js";

export type OAuthInteractiveAuthKind = "step_up" | "reauth";

/** Origin of an interactive OAuth recovery flow (command, ambient, connect, etc.). */
export type OAuthRecoverySource =
  | "tool"
  | "prompt"
  | "resource"
  | "ambient"
  | "app";

export function isActionTriggeredOAuthRecovery(
  source: OAuthRecoverySource | undefined,
): boolean {
  return (
    source === "tool" ||
    source === "prompt" ||
    source === "resource" ||
    source === "app"
  );
}

export function oauthResumeSuccessMessage(
  authKind: OAuthInteractiveAuthKind,
  options?: { recoverySource?: OAuthRecoverySource },
): string {
  const retry = isActionTriggeredOAuthRecovery(options?.recoverySource);
  if (authKind === "step_up") {
    return retry
      ? "额外授权成功了。再做一次刚才的操作。"
      : "额外授权成功了。";
  }
  return retry
    ? "登录成功了。再做一次刚才的操作。"
    : "登录成功了。";
}

export function authRecoveryRestoredMessage(options?: {
  recoverySource?: OAuthRecoverySource;
}): string {
  const retry = isActionTriggeredOAuthRecovery(options?.recoverySource);
  return retry
    ? "这次连接的登录信息已更新。再做一次刚才的操作。"
    : "这次连接的登录信息已更新。";
}

/**
 * Toast when a *deferred* authorization recovery (#2165) fails partway
 * through — the tab-visible / reconnect resume, not a user-initiated one.
 *
 * Phrased as "will try again" rather than as a final failure because the
 * pending recovery is restored when this fires: the slot was cleared only to
 * keep two triggers from racing, and it is still owed.
 */
export function authRecoveryRetryFailedMessage(detail?: string): string {
  const base =
    "没能继续这次还没做完的登录。回到这个页面，或者重新连上之后，会再试一次。";
  return detail?.trim() ? `${base} (${detail.trim()})` : base;
}

/**
 * Toast when a deferred authorization recovery fails *and* the session it
 * belonged to has ended, so nothing was left pending to retry (#2165).
 *
 * Distinct from {@link authRecoveryRetryFailedMessage} because promising a
 * retry the code has explicitly declined to make is worse than saying nothing:
 * the user waits for something that will never happen.
 */
export function authRecoveryAbandonedMessage(detail?: string): string {
  const base =
    "没能继续这次登录，而且当时的连接已经结束了。要授权就重新连接。";
  return detail?.trim() ? `${base} (${detail.trim()})` : base;
}

export function oauthResumeAbandonedMessage(
  authKind: OAuthInteractiveAuthKind,
  options?: { recoverySource?: OAuthRecoverySource },
): string {
  if (authKind === "reauth") {
    return "登录没做完。重新登录才能继续用。";
  }
  return isActionTriggeredOAuthRecovery(options?.recoverySource)
    ? "额外授权没做完。再做一次刚才的操作。"
    : "额外授权没做完。";
}

/** Standard-OAuth step-up (not EMA silent re-mint). */
export function isStandardOAuthStepUp(
  challenge: AuthChallenge,
  options?: { enterpriseManaged?: boolean },
): boolean {
  return (
    challenge.reason === "insufficient_scope" && !options?.enterpriseManaged
  );
}

/** EMA step-up (`insufficient_scope` on an enterprise-managed server). */
export function isEmaStepUp(
  challenge: AuthChallenge,
  options?: { enterpriseManaged?: boolean },
): boolean {
  return (
    challenge.reason === "insufficient_scope" &&
    options?.enterpriseManaged === true
  );
}

/** Any step-up that should show the Inspector confirmation modal before proceeding. */
export function isStepUpConfirmation(
  challenge: AuthChallenge,
  options?: { enterpriseManaged?: boolean },
): boolean {
  return (
    isStandardOAuthStepUp(challenge, options) || isEmaStepUp(challenge, options)
  );
}

export function stepUpConfirmMessage(
  challenge: AuthChallenge,
  options?: { enterpriseManaged?: boolean },
): string {
  const toolName = challenge.context?.toolName?.trim();
  if (toolName) {
    return options?.enterpriseManaged
      ? `工具「${toolName}」还要单位再批一些权限，才能继续。`
      : `工具「${toolName}」还要再批一些 OAuth 权限，才能继续。`;
  }
  const additional = challenge.requiredScopes?.filter(Boolean);
  if (additional?.length) {
    return options?.enterpriseManaged
      ? `这个操作还要单位再批这些权限：${additional.join(", ")}。`
      : `这个操作还要这些权限：${additional.join(", ")}。`;
  }
  return options?.enterpriseManaged
    ? "这个操作还要单位再批一些权限，才能继续。"
    : "这个操作还要再批一些 OAuth 权限，才能继续。";
}

/** Body copy below the step-up summary (what happens on Authorize). */
export function stepUpFollowUpMessage(options?: {
  enterpriseManaged?: boolean;
}): string {
  return options?.enterpriseManaged
    ? "调试器会向你单位的登录系统再要这些权限。单位登录过期的话，可能会让你再登一次。"
    : "接下来会打开授权页面，授权完再回到这里。";
}

/** Step-up confirm action label (e.g. TUI menu item). EMA re-mints in-process when possible. */
export function stepUpAuthorizeActionLabel(options?: {
  enterpriseManaged?: boolean;
}): string {
  return options?.enterpriseManaged ? "授权" : "授权（会打开浏览器）";
}

export function stepUpModalTitle(options?: {
  enterpriseManaged?: boolean;
}): string {
  return options?.enterpriseManaged
    ? "还要单位再批权限"
    : "还要再批权限";
}

/** Toast while EMA step-up is in progress after user confirms. */
export function emaStepUpInProgressMessage(): string {
  return "正在向单位要这些权限…";
}

/** Toast when EMA step-up completes successfully. */
export function emaStepUpSuccessMessage(options?: {
  recoverySource?: OAuthRecoverySource;
}): string {
  const retry = isActionTriggeredOAuthRecovery(options?.recoverySource);
  return retry
    ? "单位权限已更新。再做一次刚才的操作。"
    : "单位权限已更新。";
}

/** Toast when EMA step-up fails after user confirmation. */
export function emaStepUpFailureMessage(detail?: string): string {
  return detail?.trim()
    ? detail
    : "没能从单位拿到这些权限。";
}

/** Scopes the current operation still lacks (from the resource-server challenge). */
export function stepUpAdditionalScopes(challenge: AuthChallenge): string[] {
  return challenge.requiredScopes?.filter(Boolean) ?? [];
}

export function stepUpInsufficientScopeMessage(
  challenge: AuthChallenge,
): string {
  const toolName = challenge.context?.toolName?.trim();
  if (toolName) {
    return `登录完成了，但工具「${toolName}」要的权限没批下来。到授权服务器上把要的权限批了，再做一次刚才的操作。`;
  }
  const missing =
    challenge.authorizationScopes?.filter(Boolean) ??
    challenge.requiredScopes?.filter(Boolean);
  if (missing?.length) {
    return `登录完成了，但这些权限没批下来（${missing.join(", ")}）。到授权服务器上把要的权限批了，再做一次刚才的操作。`;
  }
  return "登录完成了，但要的权限没批下来。到授权服务器上把要的权限批了，再做一次刚才的操作。";
}

export type OAuthPreRedirectContext = "connect" | "session_recovery";

/** Pre-redirect toast copy for interactive OAuth. */
export function oauthPreRedirectToastCopy(
  authKind: OAuthInteractiveAuthKind,
  options: {
    serverName?: string;
    enterpriseManaged?: boolean;
    /** Fresh connect handshake — no existing session to recover. */
    context?: OAuthPreRedirectContext;
  },
): { title: string; message: string } | undefined {
  if (options.context === "connect") {
    return undefined;
  }
  const name = options.serverName;
  if (authKind === "step_up") {
    return {
      title: name
        ? `正在为「${name}」做额外授权`
        : "正在做额外授权",
      message: "正在打开页面，申请更多权限…",
    };
  }
  if (options.enterpriseManaged) {
    return {
      title: name ? `正在重新登录「${name}」` : "正在重新登录",
      message: "正在重新登录…",
    };
  }
  return {
    title: name ? `「${name}」的登录过期了` : "登录过期了",
    message: "登录过期了，正在重新登录…",
  };
}

/** Challenge reasons that warrant a persistent re-auth banner (degraded session). */
export function isReAuthBannerReason(
  reason: AuthChallenge["reason"] | undefined,
): boolean {
  return (
    reason === "token_expired" ||
    reason === "unauthorized" ||
    reason === "invalid_token"
  );
}

/** Banner/alert heading when the recorded authorization state was lost. */
export function lostAuthorizationStateTitle(): string {
  return "登录状态丢了";
}

/**
 * Plain-language explanation for a callback that arrived with no recorded
 * discovery state (SEP-2352). Deliberately does not surface the SDK's
 * `AuthorizationServerMismatchError` text — that wording reads like a security
 * failure, and this case is ordinary bookkeeping loss.
 */
export function lostAuthorizationStateMessage(options?: {
  serverName?: string;
}): string {
  const target = options?.serverName ? `「${options.serverName}」` : "这台服务器";
  return (
    `${target}保存的登录状态，在授权服务器把你送回来之前丢了，所以这次登录没完成。` +
    "常见原因是开了新的浏览器会话、换了标签页，或者登录做到一半时状态被清掉了。" +
    "重新授权就能再连上。"
  );
}

/** Action label for the lost-authorization-state recovery affordance. */
export function lostAuthorizationStateActionLabel(): string {
  return "重新授权";
}

/** Heading for a genuine cross-authorization-server mismatch (a security signal). */
export function issuerMismatchTitle(): string {
  return "授权服务器对不上";
}

/**
 * Longest issuer we will echo back into user-facing copy.
 *
 * `currentIssuer` is remote-supplied (it comes from the configured server's AS
 * metadata), so an overlong value could be used to abuse the notification
 * layout. Rendering is escaped, so this is a presentation bound, not an
 * injection defence.
 */
const MAX_DISPLAYED_ISSUER_LENGTH = 120;

/** Bound a remote-supplied URL for display, marking any truncation. */
export function truncateUrlForDisplay(url: string): string {
  return url.length > MAX_DISPLAYED_ISSUER_LENGTH
    ? `${url.slice(0, MAX_DISPLAYED_ISSUER_LENGTH)}…`
    : url;
}

/** Bound an issuer for display, marking any truncation. */
export function truncateIssuerForDisplay(issuer: string): string {
  return truncateUrlForDisplay(issuer);
}

/**
 * Copy for a genuine SEP-2352 issuer mismatch. This is *not* offered a
 * one-click recovery: the authorization code and PKCE verifier are bound to the
 * server that minted them, and a different server answering the callback is a
 * credential-exfiltration signal the user must investigate.
 */
export function issuerMismatchMessage(options: {
  recordedIssuer: string;
  currentIssuer: string;
  serverName?: string;
}): string {
  const target = options.serverName ? `「${options.serverName}」` : "这台服务器";
  return (
    `${target}的登录停住了：这次是从 ${truncateIssuerForDisplay(options.recordedIssuer)} 开始的，回调却对上了 ${truncateIssuerForDisplay(options.currentIssuer)}。` +
    "授权码没有拿去换令牌。" +
    "先核对这台服务器的授权配置，再试。"
  );
}

/** Title + message for a callback-leg issuer-binding failure. */
export function issuerBindingFailureCopy(
  failure: IssuerBindingFailure,
  options?: { serverName?: string },
): { title: string; message: string } {
  if (failure.kind === "lost_authorization_state") {
    return {
      title: lostAuthorizationStateTitle(),
      message: lostAuthorizationStateMessage(options),
    };
  }
  return {
    title: issuerMismatchTitle(),
    message: issuerMismatchMessage({
      recordedIssuer: failure.recordedIssuer,
      currentIssuer: failure.currentIssuer,
      serverName: options?.serverName,
    }),
  };
}

export function reAuthBannerMessage(options: {
  serverName?: string;
  detail?: string;
}): string {
  const prefix = options.serverName
    ? `「${options.serverName}」的登录需要处理。`
    : "登录需要处理。";
  return options.detail ? `${prefix} ${options.detail}` : prefix;
}

/**
 * Heading for the SDK's terminal token-endpoint refusal to post credentials to a non-TLS token
 * endpoint (#2280).
 *
 * Deliberately not phrased as an authentication failure. Like
 * {@link issuerMismatchTitle}, this is offered **no** one-click recovery: the
 * SDK rethrows `InsecureTokenEndpointError` rather than retrying, so a
 * "Re-authenticate" affordance here could only fail the same way, and a button
 * that cannot work is worse than no button.
 */
export function insecureTokenEndpointTitle(): string {
  return "令牌地址不安全";
}

/**
 * Plain-language explanation and the two things that actually resolve it.
 *
 * Does not echo the SDK's own message, which reads as a flat refusal and tells
 * the user nothing about which lever to reach for.
 *
 * The opening says "without sending **this** request" rather than "before any
 * credentials were sent". The absolute form was wrong: this same notice serves
 * the mid-session refresh and re-authentication paths, where credentials were
 * legitimately sent earlier in the session, and a user who had been connected
 * for an hour would rightly read it as describing a different failure.
 *
 * The exemption is listed as `::1` (that is the host the SDK compares) but the
 * remedy says `[::1]`, because that is what a user must actually type: a bare
 * IPv6 literal is not a legal URL host and `new URL("http://::1/token")`
 * throws. The two spellings are deliberately different — do not "fix" either
 * into the other.
 *
 * The section name is the one the UI actually renders — **OAuth Settings**,
 * with a **Token URL override** field — not "Authorization". Sending someone to
 * a settings section that does not exist is the worst possible error in the one
 * message whose entire job is telling them where to go.
 *
 * The scheme half says "not HTTPS" rather than "plain HTTP": the SDK's check is
 * `protocol !== "https:"`, so anything else an authorization server advertises
 * — including a mistyped `ftp:` or `ws:` endpoint — lands here too, and naming
 * the wrong scheme would send the reader looking for a problem they do not have.
 *
 * The host half is "outside the SDK's loopback exemption", never "not loopback".
 * The motivating hosts — `tenant.app.localhost` (#1944), the `localhost.`
 * fixture — *are* loopback by RFC 6761 and by every resolver on the machine;
 * what they are outside is a three-literal allow-list. Calling them non-loopback
 * would send a reader to debug their networking instead of their configuration. The endpoint is
 * remote-supplied (it comes from the server's authorization-server metadata),
 * so it is bounded for display by {@link truncateUrlForDisplay}; rendering is
 * escaped, so that is a layout bound rather than an injection defence.
 */
export function insecureTokenEndpointMessage(options: {
  tokenEndpoint: string;
  serverName?: string;
}): string {
  const target = options.serverName ? `「${options.serverName}」` : "这台服务器";
  return (
    `${target}的登录停住了，这次请求没有发出去：` +
    `它的 token 地址 ${truncateUrlForDisplay(options.tokenEndpoint)} 不是 HTTPS，` +
    "而且主机不在 MCP SDK 允许的本机范围里，只认 localhost、127.0.0.1 和 ::1。" +
    "重新登录也改变不了这一点。把 token 地址改成 HTTPS，或者改到 " +
    "localhost、127.0.0.1 或 [::1]。服务器设置 → OAuth 设置里有「token URL 覆盖」，" +
    "授权服务器公布的地址不对时可以用它。"
  );
}
