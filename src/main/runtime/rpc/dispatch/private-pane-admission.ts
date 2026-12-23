import { callerMaySeePrivatePane, hasPrivatePtys, isPrivatePty } from '../../../pty/private-panes'
import { PRIVATE_PANE_REFUSAL } from '../../../../shared/terminal/private-pane'
import type { RpcCallerIdentity } from '../callers/rpc-caller-identity'

// Calls that change only the pane's frame, never read its text or type into it.
const FRAME_ONLY_METHODS: ReadonlySet<string> = new Set([
  'terminal.close',
  'terminal.closeTab',
  'terminal.focus',
  'terminal.rename',
  'terminal.reveal',
  'terminal.setPaneTitle'
])

// `terminal` names the pane on terminal.* calls; `to` names it on orchestration mail. Any string is
// looked up, not only `term_` handles, so a pane alias cannot slip past.
const TERMINAL_PARAM_KEYS = ['terminal', 'to'] as const

/** The one gate for a private pane over RPC: any caller but its own desktop window or a paired phone
 *  (the CLI and agents, paired desktops, the web mirror, plugins) is refused every call that names
 *  it, except frame-only ones. Returns the refusal text, or null to admit. */
export function privatePaneRefusal(
  runtime: { getTerminalPtyIdForHandle(handle: string): string | null },
  methodName: string,
  params: unknown,
  caller: RpcCallerIdentity | undefined
): string | null {
  if (callerMaySeePrivatePane(caller) || FRAME_ONLY_METHODS.has(methodName)) {
    return null
  }
  if (typeof params !== 'object' || params === null) {
    return null
  }
  for (const key of TERMINAL_PARAM_KEYS) {
    const handle = (params as Record<string, unknown>)[key]
    if (typeof handle === 'string' && isPrivateHandle(runtime, handle)) {
      return PRIVATE_PANE_REFUSAL
    }
  }
  return null
}

function isPrivateHandle(
  runtime: { getTerminalPtyIdForHandle(handle: string): string | null },
  handle: string
): boolean {
  try {
    return isPrivatePty(runtime.getTerminalPtyIdForHandle(handle))
  } catch {
    // Fail closed while any private pane exists: a pane the runtime cannot place may be one.
    return hasPrivatePtys()
  }
}
