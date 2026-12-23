import type { NotificationDispatchRequest } from '../../../shared/notifications/notification-settings-types'
import type { OrcaRuntimeService } from '../../runtime/orca-runtime'
import { isPrivatePty } from '../../pty/private-panes'

export type PrivatePaneLookupRuntime = Partial<
  Pick<OrcaRuntimeService, 'getTerminalHandleForPaneKey' | 'getTerminalPtyIdForHandle'>
>

function isPrivatePane(paneKey: string, runtime: PrivatePaneLookupRuntime): boolean {
  try {
    const handle = runtime.getTerminalHandleForPaneKey?.(paneKey)
    return !!handle && isPrivatePty(runtime.getTerminalPtyIdForHandle?.(handle))
  } catch {
    // Unreadable runtime: show the generic line rather than risk quoting a private pane.
    return true
  }
}

/** A private pane's notification keeps only routing and state; every field that can quote the
 *  pane is dropped, and the banner and phone show the generic private-pane line. */
export function withoutPrivatePaneText(
  request: NotificationDispatchRequest,
  runtime?: PrivatePaneLookupRuntime
): NotificationDispatchRequest {
  if (!request.paneKey || !runtime || !isPrivatePane(request.paneKey, runtime)) {
    return request
  }
  const {
    terminalTitle: _title,
    agentPrompt: _prompt,
    agentToolName: _toolName,
    agentToolInput: _toolInput,
    agentPendingPrompt: _pendingPrompt,
    agentLastAssistantMessage: _lastMessage,
    agentFailure: _failure,
    ...kept
  } = request
  return { ...kept, privatePane: true }
}
