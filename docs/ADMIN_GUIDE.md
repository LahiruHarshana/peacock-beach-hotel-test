# Peacock Beach Hotel — Owner admin handbook

This guide is written **only for the Owner role**. The Owner account sees every item in the left sidebar. Other staff roles (Editor, Guest relations, Restaurant, and so on) see a smaller menu and are not covered here.

Use the **left sidebar** as your main navigation. On Restaurant pages you may also see a row of tabs at the top of the content area; those tabs include screens that are hidden from the sidebar (for example floor plan or kitchen). **Follow the sidebar links in this guide** unless you deliberately need one of those extra tabs.

Screenshots in this handbook were taken at a desktop width (1440×900). Paths are relative to the project `docs/admin-guide/` folder.

---

## Before you start

1. Open the admin sign-in page at `/admin/login`.
2. Sign in with your **Owner** email and password.
3. After sign-in you land on **Overview** (`/admin`).
4. Use **Sign out** in the admin header when you finish on a shared computer.

To refresh a page without leaving admin, use the browser reload button or any **Refresh** control on that screen.

---

## Sidebar map (Owner)

| Group | Menu items |
| --- | --- |
| **Workspace** | Overview |
| **Content management** | Rooms, Events, Guest reviews |
| **Guest relations** | Room enquiries, Enquiry reports |
| **Restaurant** | Overview, Reservations, Tables, Orders, Menu, Reports |
| **Staff & Security** | Staff directory, Security activity, Active sessions, Access requests |
| **Analytics & SEO** | Executive analytics, Enquiry analytics, Security analytics, Report center |
| **Notifications** | Inbox |
| **Administration** | My account security, My access requests, Website settings, Activity & audit logs |

---

## 1. Workspace

### 1.1 Overview

**Path:** `/admin`

**Purpose:** High-level snapshot of hotel operations—content, reviews, restaurant activity, and enquiries—with shortcuts into the modules you use most.

![Admin overview](admin-guide/01-overview.png)

**What you can do**

- Jump via **quick actions** (for example add room, reservations, room enquiries, website settings).
- Open linked areas from summary cards (rooms, events, reviews, reservations, orders, enquiries).
- Open the full **audit log** from the dashboard when you need recent system activity.

---

## 2. Content management

### 2.1 Rooms

**Path:** `/admin/rooms`

**Purpose:** Create and maintain room listings that appear on the public website.

![Rooms list](admin-guide/02-rooms.png)

**What you can do**

- **Add room** — create a new room (`/admin/rooms/new`).
- Search and filter by **Published** / **Draft**.
- Switch **Table** or **Grid** view.
- **Edit** a room, **Preview** the live page (published rooms), or **Publish** / **Unpublish**.

### 2.2 Events

**Path:** `/admin/events`

**Purpose:** Manage hotel events (timing, copy, and visibility on the site).

![Events list](admin-guide/03-events.png)

**What you can do**

- **New event** — create an event.
- Filter by status and by **Upcoming** / **Past**.
- Use **List** or **Calendar** view; open a row or calendar item to **Edit** or **Delete**.

### 2.3 Guest reviews

**Path:** `/admin/reviews`

**Purpose:** Moderate reviews submitted by guests before they appear publicly.

![Guest reviews](admin-guide/04-guest-reviews.png)

**What you can do**

- Filter: **Pending**, **Approved**, **Rejected**, or **All**.
- Search by author or review text.
- **Approve** or **Reject** (confirmation required); same actions are available in the review detail drawer.

---

## 3. Guest relations

### 3.1 Room enquiries

**Path:** `/admin/enquiries`

**Purpose:** Work the CRM inbox for room stay enquiries from the website.

![Room enquiries](admin-guide/05-room-enquiries.png)

**What you can do**

- Switch **List** or **Pipeline** view.
- **Refresh** the inbox.
- Filter by status, priority, channel (WhatsApp / Telegram), assignment, and follow-up (due / overdue).
- Search (when your role includes guest contact visibility).
- Open an enquiry by reference code for the full detail workspace (status, notes, contact handoff).

### 3.2 Enquiry reports

**Path:** `/admin/enquiries/reports`

**Purpose:** Reporting and exports for enquiry performance.

![Enquiry reports](admin-guide/06-enquiry-reports.png)

**What you can do**

- Review summary metrics for the enquiry pipeline.
- Use date or filter controls shown on the page for the period you need.
- Export or download where the page provides an export action (Owner has full enquiry reporting permissions).

---

## 4. Restaurant

Restaurant screens use the **sidebar** entries below. Ignore the extra horizontal tabs unless you intentionally open a screen that is not in the sidebar.

### 4.1 Restaurant overview

**Path:** `/admin/dining`

**Purpose:** Live service picture—today’s reservations, seating, waitlist counts, and kitchen-oriented metrics for staff orders.

![Restaurant overview](admin-guide/07-restaurant-overview.png)

**What you can do**

- Scan today’s metrics and upcoming reservations.
- Follow links into **Reservations**, **Orders**, or other dining areas.

### 4.2 Reservations

**Path:** `/admin/dining/reservations`

**Purpose:** View and manage table reservations (confirm, seat, reschedule, cancel).

![Reservations](admin-guide/08-reservations.png)

**What you can do**

- Search and filter reservations.
- Open a reservation to update status, check in, reschedule, or view activity.
- Create or adjust reservations according to the actions on the detail panel (subject to dining permissions; Owner has full access).

### 4.3 Tables

**Path:** `/admin/dining/tables`

**Purpose:** Configure dining tables and operating hours (open/close times, slot length, party size).

![Tables and hours](admin-guide/09-tables.png)

**What you can do**

- **Add table** — name, seats, and sort order.
- Edit table **active** state and capacity.
- Set **restaurant hours** and booking rules (slot duration, max party size).

### 4.4 Orders

**Path:** `/admin/dining/orders`

**Purpose:** All food orders—**website (public) orders** and **in-house staff orders**—in one list.

![Orders](admin-guide/10-orders.png)

**What you can do**

- Search by code, guest name, or reservation code; filter by status.
- **Table** view — full list with guest phone and reservation link.
- **Status board** — kitchen-style columns for **staff** orders only (Received → Preparing → Ready). Website orders do not use this board.
- Open an order row to see line items, notes, and contact details.
- **Website orders (`PUBLIC`):**
  - Status is not driven through the kitchen board.
  - Use **Confirm order** in the drawer, then **Message guest on WhatsApp** with the prepared thank-you text.
- **Staff orders:** use **Status** controls to move through Received → Preparing → Ready → Completed (or Cancelled).
- **Add dish** / staff order creation remains on the **Menu** page area via **Submit to kitchen** where seating sessions exist.

### 4.5 Menu

**Path:** `/admin/dining/menu`

**Purpose:** Maintain the public menu—dishes, prices, photos, and availability.

![Menu management](admin-guide/11-menu.png)

**What you can do**

- **Add dish** — opens the menu item form.
- Switch **Table** or **Grid** view; **Edit** any item.
- Set **Published** vs draft and **Available to order** (sold out).

**Add menu item form** (sections):

![Add menu item dialog](admin-guide/11-menu-add-dialog.png)

1. **Basic information** — English name (required); Russian optional (copied from English if left blank).
2. **Category** — Food or Drink.
3. **Pricing** — Price, currency, and **display order** (sort position and default placeholder image).
4. **Description** — English and Russian text areas.
5. **Photo** — drag-and-drop or browse; replace or remove; or pick from the media library / path / URL.
6. **Availability** — show on public menu; allow guests to order.

Save with **Add menu item** (or **Save changes** when editing). Cancel discards unsaved work in the dialog.

### 4.6 Restaurant reports

**Path:** `/admin/dining/reports`

**Purpose:** Operational and revenue-style reports for the restaurant module.

![Restaurant reports](admin-guide/12-restaurant-reports.png)

**What you can do**

- Choose the date range and metrics shown on the page.
- Download **CSV** or exports when offered.

---

## 5. Staff & Security

### 5.1 Staff directory

**Path:** `/admin/staff`

**Purpose:** View and manage staff accounts, roles, and departments.

![Staff directory](admin-guide/13-staff-directory.png)

**What you can do**

- Search and filter by role and **Active** / **Inactive**.
- **Create staff** (Owner).
- Open a staff member for profile, role assignment, and activation controls.
- Use in-page section tabs (Directory, Departments, and so on) when managing structure.

### 5.2 Security activity

**Path:** `/admin/staff/security`

**Purpose:** Review security-related events (sign-in anomalies, lockouts, and similar signals).

![Security activity](admin-guide/14-security-activity.png)

**What you can do**

- Filter and inspect recent security events.
- Drill into entries for actor, time, and action details.

### 5.3 Active sessions

**Path:** `/admin/staff/sessions`

**Purpose:** See who is signed in and revoke sessions when needed.

![Active sessions](admin-guide/15-active-sessions.png)

**What you can do**

- List active admin sessions.
- **Revoke** a session to force sign-out on that device.

### 5.4 Access requests

**Path:** `/admin/staff/access-requests`

**Purpose:** Approve or deny staff requests for additional permissions.

![Access requests](admin-guide/16-access-requests.png)

**What you can do**

- Review pending requests with justification.
- **Approve** or **Deny**; outcomes apply to the requester’s role or permissions per your policy.

---

## 6. Analytics & SEO

### 6.1 Executive analytics

**Path:** `/admin/analytics`

**Purpose:** Cross-module KPIs for leadership review.

![Executive analytics](admin-guide/17-executive-analytics.png)

**What you can do**

- Change the time range and sections available on the dashboard.
- Follow drill-down links where charts expose them.

### 6.2 Enquiry analytics

**Path:** `/admin/analytics/enquiries`

**Purpose:** Funnel and volume analytics for room enquiries.

![Enquiry analytics](admin-guide/18-enquiry-analytics.png)

**What you can do**

- Compare enquiry sources, status mixes, and trends for the selected period.

### 6.3 Security analytics

**Path:** `/admin/analytics/security`

**Purpose:** Trends in authentication and security events.

![Security analytics](admin-guide/19-security-analytics.png)

**What you can do**

- Monitor sign-in patterns and security indicators over time.

### 6.4 Report center

**Path:** `/admin/reports`

**Purpose:** Central place for downloadable operational reports.

![Report center](admin-guide/20-report-center.png)

**What you can do**

- Pick a report type and parameters.
- Generate and download outputs (CSV or formats shown on screen).

---

## 7. Notifications

### 7.1 Inbox

**Path:** `/admin/notifications`

**Purpose:** In-app alerts (new enquiries, website orders, dining events, and similar).

![Notifications inbox](admin-guide/21-notifications.png)

**What you can do**

- Open unread items; follow links to the related enquiry, order, or record.
- Mark items read as you work through the list.

---

## 8. Administration

### 8.1 My account security

**Path:** `/admin/account/security`

**Purpose:** Your own password and account security settings.

![My account security](admin-guide/22-account-security.png)

**What you can do**

- Change your password.
- Review security recommendations shown on the page.

### 8.2 My access requests

**Path:** `/admin/account/access-requests`

**Purpose:** Submit or track **your** requests for extra permissions (if you use a reduced profile in future).

![My access requests](admin-guide/23-my-access-requests.png)

**What you can do**

- Submit a new access request with a short justification.
- See status of past requests.

### 8.3 Website settings

**Path:** `/admin/settings`

**Purpose:** Hotel-wide site configuration—brand, contact channels, page copy, and hero imagery.

![Website settings](admin-guide/24-website-settings.png)

**What you can do**

- Switch sections: **Hotel & SEO**, **Contact**, **Page content**, **Website images**.
- Edit bilingual fields where shown (English / Russian).
- Set **WhatsApp** and **Telegram** contact details used by guest handoff flows.
- **Save section** after edits; **Discard** reverts unsaved changes in that section only.

### 8.4 Activity & audit logs

**Path:** `/admin/audit`

**Purpose:** Immutable-style log of staff actions across admin modules.

![Audit logs](admin-guide/25-audit-logs.png)

**What you can do**

- Filter by module, action, actor, and date.
- Search the log text.
- Open **Details** on a row for full payload and request context.

---

## Regenerating screenshots

Owners or developers can refresh handbook images against a running local admin:

```bash
pnpm dev --port 3000
ADMIN_GUIDE_BASE_URL=http://127.0.0.1:3000 pnpm exec tsx scripts/capture-admin-guide-screenshots.ts
```

Use an Owner account that exists in your database. Credentials are read from `.env.local` (`BOOTSTRAP_ADMIN_EMAIL` or `E2E_ADMIN_EMAIL`, plus the matching password). Override with `ADMIN_GUIDE_EMAIL` and `ADMIN_GUIDE_PASSWORD` if needed. Images are written to `docs/admin-guide/`.

---

## Document history

| Date | Notes |
| --- | --- |
| 2025-12-08 | Initial Owner handbook aligned with visible sidebar in `src/lib/admin/navigation.ts`. |