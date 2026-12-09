/**
 * One-off helper: capture Owner admin screenshots for docs/admin-guide/.
 * Usage: ADMIN_GUIDE_BASE_URL=http://127.0.0.1:3000 tsx scripts/capture-admin-guide-screenshots.ts
 */
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "dotenv";
import { chromium } from "playwright";

if (existsSync(".env.local")) {
  const parsed = parse(readFileSync(".env.local", "utf8"));
  for (const [key, value] of Object.entries(parsed)) {
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

const baseURL = (process.env.ADMIN_GUIDE_BASE_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
const email =
  process.env.ADMIN_GUIDE_EMAIL?.trim() ||
  process.env.BOOTSTRAP_ADMIN_EMAIL?.trim() ||
  process.env.E2E_ADMIN_EMAIL?.trim();
const password = process.env.ADMIN_GUIDE_PASSWORD ?? process.env.DEV_ADMIN_PASSWORD ?? process.env.E2E_ADMIN_PASSWORD;

const PAGES: Array<{ file: string; path: string }> = [
  { file: "01-overview.png", path: "/admin" },
  { file: "02-rooms.png", path: "/admin/rooms" },
  { file: "03-events.png", path: "/admin/events" },
  { file: "04-guest-reviews.png", path: "/admin/reviews" },
  { file: "05-room-enquiries.png", path: "/admin/enquiries" },
  { file: "06-enquiry-reports.png", path: "/admin/enquiries/reports" },
  { file: "07-restaurant-overview.png", path: "/admin/dining" },
  { file: "08-reservations.png", path: "/admin/dining/reservations" },
  { file: "09-tables.png", path: "/admin/dining/tables" },
  { file: "10-orders.png", path: "/admin/dining/orders" },
  { file: "11-menu.png", path: "/admin/dining/menu" },
  { file: "12-restaurant-reports.png", path: "/admin/dining/reports" },
  { file: "13-staff-directory.png", path: "/admin/staff" },
  { file: "14-security-activity.png", path: "/admin/staff/security" },
  { file: "15-active-sessions.png", path: "/admin/staff/sessions" },
  { file: "16-access-requests.png", path: "/admin/staff/access-requests" },
  { file: "17-executive-analytics.png", path: "/admin/analytics" },
  { file: "18-enquiry-analytics.png", path: "/admin/analytics/enquiries" },
  { file: "19-security-analytics.png", path: "/admin/analytics/security" },
  { file: "20-report-center.png", path: "/admin/reports" },
  { file: "21-notifications.png", path: "/admin/notifications" },
  { file: "22-account-security.png", path: "/admin/account/security" },
  { file: "23-my-access-requests.png", path: "/admin/account/access-requests" },
  { file: "24-website-settings.png", path: "/admin/settings" },
  { file: "25-audit-logs.png", path: "/admin/audit" },
];

async function main() {
  if (!email || !password) {
    throw new Error("Set E2E_ADMIN_EMAIL + E2E_ADMIN_PASSWORD (or BOOTSTRAP_ADMIN_EMAIL + DEV_ADMIN_PASSWORD) in .env.local");
  }

  const outDir = join(process.cwd(), "docs", "admin-guide");
  mkdirSync(outDir, { recursive: true });

  const browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL ?? "chrome",
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  await page.goto(`${baseURL}/admin/login`, { waitUntil: "networkidle", timeout: 120_000 });
  await page.getByLabel("Email").fill(email);
  await page.getByRole("textbox", { name: "Password" }).fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL((url) => url.pathname.startsWith("/admin") && !url.pathname.startsWith("/admin/login"), {
    timeout: 90_000,
  });

  for (const { file, path } of PAGES) {
    await page.goto(`${baseURL}${path}`, { waitUntil: "networkidle", timeout: 120_000 });
    await page.waitForTimeout(800);
    await page.screenshot({ path: join(outDir, file), fullPage: false });
    console.info(`Saved ${file}`);
  }

  await page.goto(`${baseURL}/admin/dining/menu`, { waitUntil: "networkidle" });
  const addBtn = page.getByRole("button", { name: /add dish/i });
  if (await addBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
    await addBtn.click();
    await page.waitForTimeout(600);
    await page.screenshot({ path: join(outDir, "11-menu-add-dialog.png"), fullPage: false });
    console.info("Saved 11-menu-add-dialog.png");
  }

  await browser.close();
}

void main().catch((err) => {
  console.error(err);
  process.exit(1);
});