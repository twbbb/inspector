import { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { renderWithMantine, screen } from "../../../test/renderWithMantine";
import { WebhookReceiverSettings } from "./WebhookReceiverSettings";

const DEFAULT = "http://localhost:6274/webhooks/events";

/** Holds the backend's value the way App does: re-read after each change. */
function Stateful({ refuse }: { refuse?: string }) {
  const [url, setUrl] = useState(DEFAULT);
  return (
    <WebhookReceiverSettings
      url={url}
      defaultUrl={DEFAULT}
      onChange={async (address) => {
        if (refuse) throw new Error(refuse);
        setUrl(address === null ? DEFAULT : `${address}/webhooks/events`);
      }}
    />
  );
}

describe("WebhookReceiverSettings", () => {
  it("applies an address, then resets it", async () => {
    renderWithMantine(<Stateful />);
    const input = screen.getByLabelText("公网地址");
    const apply = screen.getByRole("button", { name: "应用" });
    const reset = screen.getByRole("button", { name: "重置" });
    expect(input).toHaveValue(DEFAULT);
    expect(apply).toBeDisabled();
    expect(reset).toBeDisabled();

    await userEvent.clear(input);
    expect(apply).toBeDisabled();
    await userEvent.type(input, "https://t.example");
    await userEvent.click(apply);
    expect(
      await screen.findByText("Receiving at https://t.example/webhooks/events"),
    ).toBeVisible();
    expect(input).toHaveValue("https://t.example/webhooks/events");

    await userEvent.click(reset);
    expect(await screen.findByText(`Receiving at ${DEFAULT}`)).toBeVisible();
    expect(input).toHaveValue(DEFAULT);
  });

  it("shows the backend's refusal under the field", async () => {
    renderWithMantine(<Stateful refuse="Invalid address: it needs https" />);
    const input = screen.getByLabelText("公网地址");
    await userEvent.clear(input);
    await userEvent.type(input, "ftp://x");
    await userEvent.click(screen.getByRole("button", { name: "应用" }));
    expect(
      await screen.findByText("Invalid address: it needs https"),
    ).toBeVisible();
  });

  it("reports a non-Error refusal, and offers no reset without a default", async () => {
    renderWithMantine(
      <WebhookReceiverSettings
        url={DEFAULT}
        onChange={vi.fn(() => Promise.reject("nope"))}
      />,
    );
    expect(
      screen.queryByRole("button", { name: "重置" }),
    ).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("公网地址"), "x");
    await userEvent.click(screen.getByRole("button", { name: "应用" }));
    expect(await screen.findByText("nope")).toBeVisible();
  });
});
