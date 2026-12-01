"use client";

import { SettingsSectionsV2, type SettingsInitial } from "@/components/admin-v2/modules/settings/settings-sections-v2";

type LibraryImage = { publicId: string; url: string };

export function SettingsWorkspace({ initial, library }: { initial: SettingsInitial; library: LibraryImage[] }) {
  return <SettingsSectionsV2 key={`settings-v${initial.version}`} initial={initial} library={library} />;
}