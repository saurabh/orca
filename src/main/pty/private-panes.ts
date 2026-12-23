import { isPrivatePaneEnv, PRIVATE_PANE_REFUSAL } from '../../shared/terminal/private-pane'
import { getActiveRpcCaller, isInsideRpcCall } from '../runtime/rpc/callers/active-call'
import type { RpcCallerIdentity } from '../runtime/rpc/callers/rpc-caller-identity'

// Main-process record of private PTYs. The daemon adapter marks them at spawn and reattach; the
// RPC gate, mirror, terminal list and notifications read it.
// ponytail: ids are never removed; a PTY id is not reused, and the set stays tiny.
const privatePtyIds = new Set<string>()

export function markPrivatePty(ptyId: string): void {
  privatePtyIds.add(ptyId)
}

export function hasPrivatePtys(): boolean {
  return privatePtyIds.size > 0
}

export function isPrivatePty(ptyId: string | null | undefined): boolean {
  return ptyId != null && privatePtyIds.has(ptyId)
}

/** Marks the PTY when its spawn env asks for a private pane (`orca terminal create --private`). */
export function markPrivatePtyIfRequested(
  ptyId: string,
  env: Record<string, string | undefined> | undefined
): void {
  if (isPrivatePaneEnv(env)) {
    privatePtyIds.add(ptyId)
  }
}

const AGENT_HOOK_ENV_PREFIX = 'ORCA_AGENT_HOOK_'

/**
 * A private pane's agent gets no hook channel, so its prompts and replies never reach Orca's
 * status rows, notifications, agent list or phone; inherited copies are dropped too.
 */
export function stripPrivatePaneHookEnv(launch: {
  env: Record<string, string> | undefined
  spawnOptions: { env?: Record<string, string>; envToDelete?: string[] }
}): void {
  const { env, spawnOptions } = launch
  if (!isPrivatePaneEnv(env)) {
    return
  }
  for (const target of [env, spawnOptions.env]) {
    for (const key of Object.keys(target ?? {})) {
      if (key.startsWith(AGENT_HOOK_ENV_PREFIX)) {
        delete target![key]
      }
    }
  }
  const envToDelete = (spawnOptions.envToDelete ??= [])
  for (const key of Object.keys(process.env)) {
    if (key.startsWith(AGENT_HOOK_ENV_PREFIX) && !envToDelete.includes(key)) {
      envToDelete.push(key)
    }
  }
}

// Set where the device registry loads; until then no device is a phone.
let isPairedPhone: (deviceId: string) => boolean = () => false

export function setPrivatePanePhoneCheck(check: (deviceId: string) => boolean): void {
  isPairedPhone = check
}

/** A person may see a private pane: its own desktop window, or a paired phone (scope 'mobile') that
 *  does not call as an agent. The CLI, agents, plugins, paired desktops and unknown callers may not. */
export function callerMaySeePrivatePane(caller: RpcCallerIdentity | undefined): boolean {
  if (caller?.kind === 'desktop') {
    return true
  }
  return caller?.kind === 'paired-device' && caller.agent !== true && isPairedPhone(caller.deviceId)
}

/** The gate after a handle resolves to its PTY: inside an RPC call from a caller that may not see
 *  private panes, a private PTY throws. */
export function assertRpcCallerMayUsePty(ptyId: string | null | undefined): void {
  if (isPrivatePty(ptyId) && isInsideRpcCall() && !callerMaySeePrivatePane(getActiveRpcCaller())) {
    throw new Error(PRIVATE_PANE_REFUSAL)
  }
}
