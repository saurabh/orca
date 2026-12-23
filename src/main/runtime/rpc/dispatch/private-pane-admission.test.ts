import { describe, expect, it } from 'vitest'
import { markPrivatePty, setPrivatePanePhoneCheck } from '../../../pty/private-panes'
import { PRIVATE_PANE_REFUSAL } from '../../../../shared/terminal/private-pane'
import { privatePaneRefusal } from './private-pane-admission'

markPrivatePty('pty-private-admission')
const ptyOfHandle: Record<string, string> = {
  term_private: 'pty-private-admission',
  term_plain: 'pty-plain-admission'
}
const runtime = { getTerminalPtyIdForHandle: (handle: string) => ptyOfHandle[handle] ?? null }
const cli = { kind: 'local-cli' } as const
const phone = { kind: 'paired-device', deviceId: 'phone-1' } as const
const pairedDesktop = { kind: 'paired-device', deviceId: 'desktop-1' } as const
const agentOnPhone = { kind: 'paired-device', deviceId: 'phone-1', agent: true } as const
setPrivatePanePhoneCheck((deviceId) => deviceId === 'phone-1')

describe('privatePaneRefusal', () => {
  it('refuses an agent reading a private pane', () => {
    expect(privatePaneRefusal(runtime, 'terminal.read', { terminal: 'term_private' }, cli)).toBe(
      PRIVATE_PANE_REFUSAL
    )
  })

  it('refuses sends and waits from the CLI, a paired desktop and an agent on a phone pairing', () => {
    for (const method of ['terminal.send', 'terminal.wait', 'terminal.subscribe']) {
      for (const caller of [cli, pairedDesktop, agentOnPhone]) {
        expect(privatePaneRefusal(runtime, method, { terminal: 'term_private' }, caller)).toBe(
          PRIVATE_PANE_REFUSAL
        )
      }
    }
  })

  it("admits the owner's paired phone", () => {
    for (const method of ['terminal.read', 'terminal.send', 'terminal.subscribe']) {
      expect(privatePaneRefusal(runtime, method, { terminal: 'term_private' }, phone)).toBeNull()
    }
  })

  it('refuses orchestration mail addressed to a private pane', () => {
    expect(privatePaneRefusal(runtime, 'orchestration.send', { to: 'term_private' }, cli)).toBe(
      PRIVATE_PANE_REFUSAL
    )
  })

  it('refuses a caller whose identity is unknown', () => {
    expect(
      privatePaneRefusal(runtime, 'terminal.read', { terminal: 'term_private' }, undefined)
    ).toBe(PRIVATE_PANE_REFUSAL)
  })

  it("admits the pane's own desktop window", () => {
    expect(
      privatePaneRefusal(
        runtime,
        'terminal.send',
        { terminal: 'term_private' },
        { kind: 'desktop' }
      )
    ).toBeNull()
  })

  it('admits frame-only calls such as close and rename', () => {
    expect(
      privatePaneRefusal(runtime, 'terminal.close', { terminal: 'term_private' }, cli)
    ).toBeNull()
    expect(
      privatePaneRefusal(runtime, 'terminal.rename', { terminal: 'term_private' }, cli)
    ).toBeNull()
  })

  it('leaves non-private panes and non-handle addresses unchanged', () => {
    expect(privatePaneRefusal(runtime, 'terminal.read', { terminal: 'term_plain' }, cli)).toBeNull()
    expect(
      privatePaneRefusal(runtime, 'terminal.send', { terminal: 'term_plain' }, phone)
    ).toBeNull()
    expect(privatePaneRefusal(runtime, 'orchestration.send', { to: 'coordinator' }, cli)).toBeNull()
    expect(privatePaneRefusal(runtime, 'terminal.list', {}, cli)).toBeNull()
  })

  it('fails closed when the runtime cannot place the handle while a private pane exists', () => {
    const unavailable = {
      getTerminalPtyIdForHandle: (): string | null => {
        throw new Error('runtime_unavailable')
      }
    }
    expect(privatePaneRefusal(unavailable, 'terminal.read', { terminal: 'term_x' }, cli)).toBe(
      PRIVATE_PANE_REFUSAL
    )
  })

  it('looks up any handle spelling, not only term_ handles', () => {
    const alias = { getTerminalPtyIdForHandle: () => 'pty-private-admission' }
    expect(privatePaneRefusal(alias, 'terminal.read', { terminal: 'pane:tab-1:leaf-1' }, cli)).toBe(
      PRIVATE_PANE_REFUSAL
    )
  })
})
