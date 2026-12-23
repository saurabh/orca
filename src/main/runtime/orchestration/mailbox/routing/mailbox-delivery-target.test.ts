import { describe, expect, it, vi } from 'vitest'
import { OrchestrationMailboxDeliveryTarget } from './mailbox-delivery-target'
import { markPrivatePty } from '../../../../pty/private-panes'

function target(readShell: () => Promise<boolean>) {
  return new OrchestrationMailboxDeliveryTarget({
    getDb: () => null,
    getMailboxTerminalForPaneKey: () => null,
    getTerminalForHandle: () => null,
    hasTerminalHandle: () => true,
    isStructuredSessionOwner: () => false,
    canProbePtyLiveness: () => true,
    controllerKnowsPtyIsLive: () => true,
    isLeafPtyProvenAbsent: async () => false,
    foregroundShellProbe: () => ({ incarnationId: 'inc-1', read: readShell })
  })
}

/** Delivers each batch in its own turn; a re-probe re-enters delivery as production does. */
async function probe(
  readShell: () => Promise<boolean>,
  batches: string[][]
): Promise<[string, boolean][]> {
  vi.useFakeTimers()
  try {
    const delivery = target(readShell)
    const redelivered: [string, boolean][] = []
    const deliver = (mailbox: string): void => {
      delivery.deferForTerminalProbe('pty-1', mailbox, false, (probed, reprobe) => {
        redelivered.push([probed, reprobe])
        if (reprobe) {
          deliver(probed)
        }
      })
    }
    for (const batch of batches) {
      batch.forEach(deliver)
      await Promise.resolve()
    }
    await vi.runAllTimersAsync()
    return redelivered
  } finally {
    vi.useRealTimers()
  }
}

describe('deferForTerminalProbe', () => {
  // An exited agent's status outlives it; typing then runs the pointer in the shell and consumes the mail.
  it('holds every mailbox of a terminal while a shell is in front of the exited agent', async () => {
    expect(await probe(async () => true, [['term_a', 'run:r1']])).toEqual([])
  })
  it('re-reads when the agent returns during a forced read that saw a shell', async () => {
    vi.useFakeTimers()
    try {
      const verdicts = [false, true, false]
      let reads = 0
      const typed: string[] = []
      let delivery: OrchestrationMailboxDeliveryTarget
      const deliver = (mailbox: string): void => {
        delivery.deferForTerminalProbe('pty-1', mailbox, false, (probed, reprobe) =>
          reprobe ? deliver(probed) : typed.push(probed)
        )
      }
      // The first two reads each see a later delivery join: new mail, then the agent's return edge.
      delivery = target(async () => {
        reads += 1
        await Promise.resolve()
        if (reads <= 2) {
          deliver(`run:r${reads}`)
        }
        return verdicts[reads - 1] ?? false
      })
      deliver('term_a')
      await vi.runAllTimersAsync()
      expect({ reads, typed }).toEqual({ reads: 3, typed: ['term_a', 'run:r1', 'run:r2'] })
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('resolveTerminal for a private pane', () => {
  const terminalOf = (ptyId: string) => ({
    ptyId,
    handle: 'term_a',
    paneKeys: [],
    lastAgentStatus: null,
    lastAgentStatusObservedLive: false
  })
  const delivery = (ptyId: string) =>
    new OrchestrationMailboxDeliveryTarget({
      getDb: () => null,
      getMailboxTerminalForPaneKey: () => null,
      getTerminalForHandle: () => terminalOf(ptyId),
      hasTerminalHandle: () => true,
      isStructuredSessionOwner: () => false,
      canProbePtyLiveness: () => true,
      controllerKnowsPtyIsLive: () => true,
      isLeafPtyProvenAbsent: async () => false,
      foregroundShellProbe: () => null
    })

  // Mail is typed into the pane, so it must never find a private one to type into.
  it('never resolves a private pane as a mail target', () => {
    markPrivatePty('pty-private-mail')
    expect(delivery('pty-private-mail').resolveTerminal('term_a')).toBeNull()
  })

  it('still resolves a non-private pane', () => {
    expect(delivery('pty-plain-mail').resolveTerminal('term_a')?.ptyId).toBe('pty-plain-mail')
  })
})
