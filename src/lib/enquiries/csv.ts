export function csvEscapeCell(value: string): string {
  const trimmed = value.trim();
  if (/^[=+\-@\t\r]/.test(trimmed)) return `'${trimmed.replace(/"/g, '""')}`;
  if (trimmed.includes(",") || trimmed.includes('"') || trimmed.includes("\n")) {
    return `"${trimmed.replace(/"/g, '""')}"`;
  }
  return trimmed;
}