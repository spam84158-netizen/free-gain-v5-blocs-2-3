import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { LiveFeed } from "@/components/fg/LiveFeed";

describe("Activity motion controls", () => {
  it("does not start automatically with reduced motion", () => {
    Object.defineProperty(window, "matchMedia", { configurable: true, value: vi.fn(() => ({ matches: true })) });
    render(<LiveFeed rows={2} />);
    expect(screen.getByRole("button", { name: "Reprendre l’activité" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reprendre l’activité" }));
    expect(screen.getByRole("button", { name: "Mettre l’activité en pause" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Mettre l’activité en pause" }));
    expect(screen.getByRole("button", { name: "Reprendre l’activité" })).toBeInTheDocument();
  });
});
