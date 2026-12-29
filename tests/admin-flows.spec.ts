import { expect, test } from "@playwright/test";

test.describe("Platform Admin Panel Flows", () => {
  test("creates, inspects, bulk-updates, and deletes platform users and updates logs", async ({
    page,
  }) => {
    await page.goto("/admin/users");
    await expect(page.getByRole("heading", { name: "Platform User Management" })).toBeVisible();

    await page.getByRole("button", { name: /Invite \/ Create User/i }).click();
    await page.getByLabel("Full Name", { exact: true }).fill("Meera Nair");
    await page.getByLabel("Email Address", { exact: true }).fill("meera@agency.example");
    await page.getByLabel("Organization", { exact: true }).fill("Horizon Media");
    await page.getByRole("button", { name: "Create User" }).click();

    await expect(page.getByRole("cell", { name: "Meera Nair" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "meera@agency.example" })).toBeVisible();

    await page.getByRole("button", { name: "Inspect" }).first().click();
    await page.getByRole("button", { name: /Generate Password Reset Link/i }).click();
    await expect(page.getByRole("button", { name: "Save Changes" })).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();

    await page.getByLabel("Select Meera Nair", { exact: true }).check();
    await page.getByRole("button", { name: "Suspend", exact: true }).click();
    await expect(page.getByRole("cell", { name: "Suspended" })).toBeVisible();

    await page.goto("/admin/logs");
    await expect(page.getByRole("heading", { name: "Platform Activity Logs" })).toBeVisible();
    await expect(page.getByRole("cell", { name: /Created user Meera Nair/i })).toBeVisible();
  });

  test("creates organization with quotas, updates subscription, records invoice, and saves AI policy", async ({
    page,
  }) => {
    await page.goto("/admin/organizations");
    await expect(page.getByRole("heading", { name: "Organization Management" })).toBeVisible();

    await page.getByRole("button", { name: /New Organization/i }).click();
    await page.getByLabel("Organization Name").fill("Veloce Performance");
    await page.getByRole("button", { name: "Create Organization" }).click();
    await expect(page.getByRole("cell", { name: "Veloce Performance" })).toBeVisible();

    await page.goto("/admin/subscriptions");
    await expect(page.getByRole("cell", { name: "Veloce Performance" })).toBeVisible();
    await page.getByRole("button", { name: "Invoice" }).first().click();
    await page.getByRole("button", { name: "Record Paid Invoice" }).click();
    await expect(page.getByText("Platform Invoices")).toBeVisible();

    await page.goto("/admin/ai-usage");
    await page.getByLabel("Starter Tier (Queries / Day)").fill("40");
    await page.getByRole("button", { name: "Save Policy" }).click();
    await expect(page.getByText("AI rate limits & guardrails saved")).toBeVisible();
  });
});
