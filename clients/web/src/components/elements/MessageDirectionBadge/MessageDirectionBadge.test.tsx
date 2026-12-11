import { describe, it, expect } from "vitest";
import { renderWithMantine, screen } from "../../../test/renderWithMantine";
import { MessageDirectionBadge } from "./MessageDirectionBadge";

describe("MessageDirectionBadge", () => {
  it("renders client → server for outgoing", () => {
    renderWithMantine(<MessageDirectionBadge direction="outgoing" />);
    expect(screen.getByText("客户端 → 服务端")).toBeInTheDocument();
  });

  it("renders server → client for incoming", () => {
    renderWithMantine(<MessageDirectionBadge direction="incoming" />);
    expect(screen.getByText("服务端 → 客户端")).toBeInTheDocument();
  });
});
