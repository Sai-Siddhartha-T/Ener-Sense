import { it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Sidebar from "./components/Sidebar";
import { query } from "./services/api";
it("limits consumer navigation", () => {
  render(
    <MemoryRouter>
      <Sidebar user={{ role: "Consumer" }} />
    </MemoryRouter>,
  );
  expect(screen.getByText("Household")).toBeVisible();
  expect(screen.queryByText("Maintenance")).toBeNull();
});
it("escapes filter values and omits empty fields", () =>
  expect(query({ city: "a&b", station: "" })).toBe("?city=a%26b"));

import { vi } from "vitest";
import { waitFor } from "@testing-library/react";
import App from "./App";
it("opens the workspace directly without an authenticated session", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("signed out")));
  render(<App />);
  expect((await screen.findAllByText("Overview")).length).toBeGreaterThan(0);
  await waitFor(() => expect(screen.getAllByText("Guest").length).toBeGreaterThan(0));
  vi.unstubAllGlobals();
});
