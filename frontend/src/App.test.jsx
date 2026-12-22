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
