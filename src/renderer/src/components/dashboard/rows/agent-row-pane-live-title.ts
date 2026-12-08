import { resolveRuntimePaneTitleForLeaf } from '../../../../../shared/workspace-layout/terminal-topology/runtime-pane-title-leaf-id'
import type { TerminalLayoutSnapshot } from '../../../../../shared/workspace-layout/terminal-tab-types'

/** Undefined preserves single-pane tab-title fallback; null suppresses unattributable split titles so siblings cannot inherit the focused pane’s name. */
export function resolveAgentRowPaneLiveTitle(
  layout: TerminalLayoutSnapshot | undefined,
  paneTitles: Record<number, string> | undefined,
  leafId: string | null | undefined,
  runtimePaneId: number | undefined
): string | null | undefined {
  if (layout?.root?.type !== 'split') {
    return undefined
  }
  // A pane the user (or `orca terminal set-pane-title`) named keeps that name, as its pane header shows it.
  const custom = leafId ? layout.titlesByLeafId?.[leafId]?.trim() : undefined
  if (custom) {
    return custom
  }
  // Sparse slots defeat replay-order lookup; a title row already knows its own slot.
  if (runtimePaneId !== undefined) {
    return paneTitles?.[runtimePaneId] ?? null
  }
  if (!leafId) {
    return null
  }
  return resolveRuntimePaneTitleForLeaf(layout, paneTitles, leafId)
}
