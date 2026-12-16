// Shared process-identity colors, independent of scheduling status.
const PROCESS_PALETTE = ['#245eaa', '#13785b', '#b8621b', '#6d47b5', '#b8324f', '#2b7a8c'] as const

export function buildProcessColorMap(processIds: readonly string[]): Map<string, string> {
  return new Map(processIds.map((id, index) => [id, PROCESS_PALETTE[index % PROCESS_PALETTE.length]]))
}

export function processColor(colors: ReadonlyMap<string, string>, id: string | null): string {
  return id === null ? '#dce3ed' : colors.get(id) ?? '#245eaa'
}
