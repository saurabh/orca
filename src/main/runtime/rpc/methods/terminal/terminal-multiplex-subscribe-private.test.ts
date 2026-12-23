import { describe, expect, it, vi } from 'vitest'
import { markPrivatePty } from '../../../../pty/private-panes'
import { PRIVATE_PANE_REFUSAL } from '../../../../../shared/terminal/private-pane'
import type {
  MultiplexSubscribeRequest,
  TerminalMultiplexConnection
} from './terminal-multiplex-connection'
import { resolveMultiplexSubscribePty } from './terminal-multiplex-subscribe-resolution'

markPrivatePty('pty-private-mirror')

function mirrorConnection(ptyId: string) {
  const sendStreamError = vi.fn()
  const emit = vi.fn()
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: a resolved subscribe reads only these fields.
  const state = {
    runtime: { resolveLiveLeafForHandle: () => ({ ptyId }) },
    pendingPtyWaitControllers: new Map(),
    streams: new Map(),
    closed: false,
    detachStream: vi.fn(),
    cancelPendingPtyWaits: vi.fn(),
    sendStreamError,
    emit
  } as unknown as TerminalMultiplexConnection
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: resolution reads only streamId, terminal and client.
  const request = { streamId: 7, terminal: 'term_x' } as unknown as MultiplexSubscribeRequest
  return { state, request, sendStreamError, emit }
}

describe('multiplex subscribe of a private pane', () => {
  it('refuses the phone and web mirror stream', () => {
    const { state, request, sendStreamError, emit } = mirrorConnection('pty-private-mirror')
    expect(resolveMultiplexSubscribePty(state, request)).toBeNull()
    expect(sendStreamError).toHaveBeenCalledWith(7, PRIVATE_PANE_REFUSAL)
    expect(emit).toHaveBeenCalledWith({ type: 'end', streamId: 7 })
  })

  it('still mirrors a non-private pane', () => {
    const { state, request, sendStreamError } = mirrorConnection('pty-plain-mirror')
    expect(resolveMultiplexSubscribePty(state, request)).toBe('pty-plain-mirror')
    expect(sendStreamError).not.toHaveBeenCalled()
  })
})
