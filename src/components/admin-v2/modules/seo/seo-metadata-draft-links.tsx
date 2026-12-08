import Link from "next/link";

const CMS_SEO_TARGETS = [
  {
    label: "Homepage & site-wide meta description",
    href: "/admin/content",
    note: "Edit metaDescription via Website content CMS drafts (EN/RU). Does not auto-publish.",
  },
  {
    label: "Room pages",
    href: "/admin/rooms",
    note: "Public room SEO titles/descriptions use room name and description fields unless extended in CMS.",
  },
  {
    label: "Events",
    href: "/admin/events",
    note: "Event pages use published title and description fields.",
  },
  {
    label: "Website settings",
    href: "/admin/settings",
    note: "Contact and brand copy; not a live search ranking control.",
  },
];

export function SeoMetadataDraftLinks() {
  return (
    <ul className="space-y-3 text-sm">
      {CMS_SEO_TARGETS.map((item) => (
        <li key={item.href} className="rounded-lg border border-[var(--admin-border)] p-4">
          <Link href={item.href} className="font-medium text-[var(--admin-accent)] underline-offset-2 hover:underline">
            {item.label}
          </Link>
          <p className="mt-2 text-[var(--admin-text-secondary)]">{item.note}</p>
        </li>
      ))}
    </ul>
  );
}