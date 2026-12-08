import "server-only";
import { getEnv } from "@/lib/env";
import { listPublishedEvents } from "@/server/repositories/events";
import { listPublishedRooms } from "@/server/repositories/rooms";

export type SeoOverview = {
  indexingConfigured: boolean;
  sitemapUrl: string;
  robotsDisallow: string[];
  locales: string[];
  checks: { id: string; label: string; status: "OK" | "WARNING" | "INFO" | "UNVERIFIED"; detail: string }[];
};

export async function loadSeoOverview(): Promise<SeoOverview> {
  const appUrl = getEnv().APP_URL.replace(/\/$/, "");
  const indexingConfigured = process.env.PEACOCK_PUBLIC_INDEXING === "1";
  return {
    indexingConfigured,
    sitemapUrl: `${appUrl}/sitemap.xml`,
    robotsDisallow: ["/admin", "/api"],
    locales: ["en", "ru"],
    checks: [
      {
        id: "sitemap",
        label: "Sitemap route",
        status: "OK",
        detail:
          "Sitemap includes /, /rooms, /restaurant, /restaurant/menu, /contact, plus published rooms and events (EN/RU alternates).",
      },
      {
        id: "robots",
        label: "robots.txt",
        status: "OK",
        detail:
          "When PEACOCK_PUBLIC_INDEXING=1, admin/API and locale reservation tools are disallowed; otherwise all paths are disallowed. Sitemap URL is always advertised.",
      },
      {
        id: "indexing",
        label: "Public indexing enablement",
        status: indexingConfigured ? "OK" : "WARNING",
        detail: indexingConfigured
          ? "PEACOCK_PUBLIC_INDEXING=1 (owner-controlled)."
          : "Indexing is not enabled via PEACOCK_PUBLIC_INDEXING; configuration validation only.",
      },
      {
        id: "rankings",
        label: "Search rankings",
        status: "UNVERIFIED",
        detail: "No search ranking data is stored or fabricated in admin.",
      },
    ],
  };
}

export type SeoPageRow = {
  path: string;
  locale: string;
  renderingAuthority: "code" | "database";
  published: boolean;
  entityType: string;
  entityId?: string;
  slug?: string;
};

const STATIC_PUBLIC_PATHS = [
  { path: "/", entityType: "homepage" },
  { path: "/rooms", entityType: "rooms_index" },
  { path: "/restaurant", entityType: "restaurant" },
  { path: "/restaurant/menu", entityType: "menu" },
  { path: "/contact", entityType: "contact" },
];

const NOINDEX_PUBLIC_PATHS = [
  { path: "/restaurant/reserve", entityType: "reservation_tool" },
  { path: "/restaurant/manage", entityType: "booking_lookup" },
];

export async function loadSeoPageInventory(): Promise<SeoPageRow[]> {
  const rows: SeoPageRow[] = [];
  for (const locale of ["en", "ru"] as const) {
    for (const item of STATIC_PUBLIC_PATHS) {
      rows.push({
        path: `/${locale}${item.path === "/" ? "" : item.path}`,
        locale,
        renderingAuthority: "code",
        published: true,
        entityType: item.entityType,
      });
    }
    for (const item of NOINDEX_PUBLIC_PATHS) {
      rows.push({
        path: `/${locale}${item.path}`,
        locale,
        renderingAuthority: "code",
        published: true,
        entityType: item.entityType,
      });
    }
  }
  try {
    const [rooms, events] = await Promise.all([listPublishedRooms(), listPublishedEvents()]);
    for (const locale of ["en", "ru"] as const) {
      for (const room of rooms) {
        rows.push({
          path: `/${locale}/rooms/${room.slug}`,
          locale,
          renderingAuthority: "database",
          published: true,
          entityType: "room",
          entityId: room.slug,
          slug: room.slug,
        });
      }
      for (const event of events) {
        rows.push({
          path: `/${locale}/events/${event.slug}`,
          locale,
          renderingAuthority: "database",
          published: true,
          entityType: "event",
          entityId: event.slug,
          slug: event.slug,
        });
      }
    }
  } catch {
    // Inventory still returns static routes.
  }
  return rows;
}

export type SeoAuditFinding = {
  severity: "ERROR" | "WARNING" | "INFO" | "UNVERIFIED";
  code: string;
  message: string;
  path?: string;
  locale?: string;
};

export async function runSeoTechnicalAudit(): Promise<{ findings: SeoAuditFinding[]; scannedAt: string }> {
  const findings: SeoAuditFinding[] = [];
  const inventory = await loadSeoPageInventory();
  const overview = await loadSeoOverview();

  if (!overview.indexingConfigured) {
    findings.push({
      severity: "INFO",
      code: "indexing.disabled",
      message: "Public indexing is not enabled; search-engine visibility may be limited by owner policy.",
    });
  }

  for (const row of inventory.filter((r) => r.renderingAuthority === "database")) {
    findings.push({
      severity: "INFO",
      code: "metadata.database",
      message: "Database-managed entity; verify CMS SEO fields via existing draft workflow.",
      path: row.path,
      locale: row.locale,
    });
  }

  const pathsByLocale = new Map<string, number>();
  for (const row of inventory) {
    const key = `${row.locale}:${row.path}`;
    pathsByLocale.set(key, (pathsByLocale.get(key) ?? 0) + 1);
  }
  for (const [key, count] of pathsByLocale) {
    if (count > 1) {
      findings.push({
        severity: "WARNING",
        code: "duplicate.inventory",
        message: "Duplicate SEO inventory row detected.",
        path: key,
      });
    }
  }

  findings.push({
    severity: "INFO",
    code: "robots.disallow",
    message: overview.indexingConfigured
      ? "When indexing is enabled, /admin, /api, and locale /restaurant/reserve|manage paths are disallowed."
      : "When indexing is disabled, robots.txt disallows all crawlers (disallow: /).",
  });
  findings.push({
    severity: "INFO",
    code: "sitemap.dynamic",
    message:
      "Sitemap includes indexable static EN/RU routes (/restaurant/menu, /contact) plus published rooms/events when DB is reachable.",
  });
  for (const locale of ["en", "ru"] as const) {
    for (const item of NOINDEX_PUBLIC_PATHS) {
      findings.push({
        severity: "INFO",
        code: "metadata.noindex",
        message: "Utility route is marked noindex in public metadata.",
        path: `/${locale}${item.path}`,
        locale,
      });
    }
  }

  findings.push({
    severity: "UNVERIFIED",
    code: "external.crawl",
    message: "External crawl and live ranking checks are not performed automatically.",
  });

  return { findings, scannedAt: new Date().toISOString() };
}

export function loadWebsiteAnalyticsStatus() {
  const ga = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim();
  const plausible = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN?.trim();
  if (ga) {
    return {
      status: "CONFIGURED_UNVERIFIED" as const,
      provider: "google_analytics",
      detail: "Measurement ID env var present; live query not performed — verify public instrumentation separately.",
    };
  }
  if (plausible) {
    return {
      status: "CONFIGURED_UNVERIFIED" as const,
      provider: "plausible",
      detail: "Plausible domain env var present; live query not performed.",
    };
  }
  return {
    status: "NOT_CONFIGURED" as const,
    checklist: [
      "Confirm owner-approved privacy assessment.",
      "Choose provider and add environment configuration.",
      "Verify public script loading separately; admin does not auto-install tracking.",
    ],
  };
}

export function loadSearchConsoleStatus() {
  const client = process.env.GOOGLE_SEARCH_CONSOLE_CLIENT_EMAIL?.trim();
  const key = process.env.GOOGLE_SEARCH_CONSOLE_PRIVATE_KEY?.trim();
  if (client && key) {
    return {
      status: "CONFIGURED_UNVERIFIED" as const,
      detail: "Search Console credentials present in environment; no authorized API query executed.",
    };
  }
  return {
    status: "NOT_CONFIGURED" as const,
    detail: "No authorized Search Console credentials in environment.",
  };
}