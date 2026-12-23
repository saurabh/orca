import { describe, expect, it } from 'vitest'
import { markPrivatePty } from '../../pty/private-panes'
import type { NotificationDispatchRequest } from '../../../shared/notifications/notification-settings-types'
import { buildNotificationOptions } from '../../notifications/notification-options'
import { withoutPrivatePaneText } from './private-pane-notification'

markPrivatePty('pty-private-notify')
const runtime = {
  getTerminalHandleForPaneKey: (paneKey: string) =>
    ({ 'tab-p:leaf-1': 'term_p', 'tab-n:leaf-1': 'term_n' })[paneKey] ?? null,
  getTerminalPtyIdForHandle: (handle: string) =>
    ({ term_p: 'pty-private-notify', term_n: 'pty-plain-notify' })[handle] ?? null
}
const done = (paneKey: string): NotificationDispatchRequest => ({
  source: 'agent-task-complete',
  agentState: 'done',
  agentType: 'pi',
  paneKey,
  worktreeId: 'ws',
  worktreeLabel: 'ws',
  terminalTitle: 'bank statement',
  agentPrompt: 'summarise my bank statement',
  agentToolInput: 'cat statement.csv',
  agentLastAssistantMessage: 'Your balance is 1234 canary'
})

describe('notifications from a private pane', () => {
  it('drop every quoted text and show the generic private-pane line', () => {
    const scrubbed = withoutPrivatePaneText(done('tab-p:leaf-1'), runtime)
    const options = buildNotificationOptions(scrubbed)
    expect(options.body).toBe('Private pane finished')
    expect(JSON.stringify([scrubbed, options])).not.toMatch(/canary|bank|statement/)
    expect(scrubbed.paneKey).toBe('tab-p:leaf-1')
  })

  it('fall back to the generic line when the runtime cannot say', () => {
    const broken = {
      getTerminalHandleForPaneKey: (): string | null => {
        throw new Error('runtime_unavailable')
      }
    }
    expect(withoutPrivatePaneText(done('tab-x:leaf-1'), broken).privatePane).toBe(true)
  })

  it('leave a non-private pane notification unchanged', () => {
    const request = done('tab-n:leaf-1')
    expect(withoutPrivatePaneText(request, runtime)).toBe(request)
    expect(buildNotificationOptions(request).body).toContain('canary')
  })
})
