/** Set on a private pane's PTY env (`orca terminal create --private`); the program inside can read it. */
export const PRIVATE_PANE_ENV = 'ORCA_PRIVATE_PANE'

/** One refusal for every read, write, wait or mirror of a private pane by anything but its own window. */
export const PRIVATE_PANE_REFUSAL = 'terminal is private'

export function isPrivatePaneEnv(env: Record<string, string | undefined> | undefined): boolean {
  return env?.[PRIVATE_PANE_ENV] === '1'
}

/** Marks the pane private and turns off every shell's own history file, in place.
 *  zsh on macOS: /etc/zshrc resets HISTFILE, so ORCA_HISTFILE (which Orca's zsh wrapper restores
 *  HISTFILE from) must point at /dev/null too. fish ignores HISTFILE; private mode is its switch. */
export function applyPrivatePaneEnv(env: Record<string, string>): Record<string, string> {
  env[PRIVATE_PANE_ENV] = '1'
  env.HISTFILE = '/dev/null'
  env.ORCA_HISTFILE = '/dev/null'
  env.HISTSIZE = '0'
  env.fish_private_mode = '1'
  return env
}
