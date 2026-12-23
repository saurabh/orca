import { isPrivatePaneEnv } from '../../shared/terminal/private-pane'

// Main-process record of private PTYs. The daemon adapter marks them at spawn and reattach; the
// RPC gate, mirror, terminal list and notifications read it.
// ponytail: ids are never removed; a PTY id is not reused, and the set stays tiny.
const privatePtyIds = new Set<string>()

export function markPrivatePty(ptyId: string): void {
  privatePtyIds.add(ptyId)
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
