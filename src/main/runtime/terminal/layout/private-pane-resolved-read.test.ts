import { expect, it } from 'vitest'
import { markPrivatePty } from '../../../pty/private-panes'
import { runWithActiveRpcCaller } from '../../rpc/callers/active-call'
import { PRIVATE_PANE_REFUSAL } from '../../../../shared/terminal/private-pane'
import { setupTerminals, WORKTREE_ID } from './orca-runtime-layout-owner-start-fixture'

const cli = { kind: 'local-cli' } as const

// `orca terminal read` with no --terminal, or with --worktree, resolves the pane first; the runtime
// must refuse once that resolution lands on a private PTY.
async function privateActivePane() {
  const { runtime, terminals, showInWindow } = await setupTerminals(2)
  const [plain, secret] = terminals
  await showInWindow(secret!.tabId!)
  markPrivatePty(runtime.getTerminalPtyIdForHandle(secret!.handle)!)
  return { runtime, plain: plain!, secret: secret! }
}

it('refuses a read of the active pane, resolved with no --terminal, when it is private', async () => {
  const { runtime, secret } = await privateActivePane()
  const handle = await runtime.resolveActiveTerminal(`id:${WORKTREE_ID}`)
  expect(handle).toBe(secret.handle)
  await expect(runWithActiveRpcCaller(cli, () => runtime.readTerminal(handle))).rejects.toThrow(
    PRIVATE_PANE_REFUSAL
  )
})

it('refuses a read and a wait resolved by --worktree selector', async () => {
  const { runtime } = await privateActivePane()
  const handle = await runtime.resolveActiveTerminal(`path:/workspace`)
  await expect(runWithActiveRpcCaller(cli, () => runtime.readTerminal(handle))).rejects.toThrow(
    PRIVATE_PANE_REFUSAL
  )
  await expect(
    runWithActiveRpcCaller(cli, async () => runtime.waitForTerminal(handle, { timeoutMs: 1 }))
  ).rejects.toThrow(PRIVATE_PANE_REFUSAL)
})

it('still reads a private pane for its own desktop window, and a plain pane for the CLI', async () => {
  const { runtime, plain, secret } = await privateActivePane()
  await expect(
    runWithActiveRpcCaller({ kind: 'desktop' }, () => runtime.readTerminal(secret.handle))
  ).resolves.toBeDefined()
  await expect(
    runWithActiveRpcCaller(cli, () => runtime.readTerminal(plain.handle))
  ).resolves.toBeDefined()
})
