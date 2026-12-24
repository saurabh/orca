import { describe, expect, it } from 'vitest'
import { stripPrivatePaneHookEnv } from './private-panes'
import { PRIVATE_PANE_ENV } from '../../shared/terminal/private-pane'

describe('stripPrivatePaneHookEnv', () => {
  it('removes agent hook env from a private pane', () => {
    process.env.ORCA_AGENT_HOOK_TEST_INHERITED = '1'
    const env = { [PRIVATE_PANE_ENV]: '1', ORCA_AGENT_HOOK_PORT: '9', KEEP: 'x' }
    const spawnOptions = { env: { ORCA_AGENT_HOOK_TOKEN: 't' }, envToDelete: [] as string[] }
    stripPrivatePaneHookEnv({ env, spawnOptions })
    expect(env).toEqual({ [PRIVATE_PANE_ENV]: '1', KEEP: 'x' })
    expect(spawnOptions.env).toEqual({})
    expect(spawnOptions.envToDelete).toContain('ORCA_AGENT_HOOK_TEST_INHERITED')
    delete process.env.ORCA_AGENT_HOOK_TEST_INHERITED
  })

  it('leaves a normal pane alone', () => {
    const env = { ORCA_AGENT_HOOK_PORT: '9' }
    stripPrivatePaneHookEnv({ env, spawnOptions: {} })
    expect(env).toEqual({ ORCA_AGENT_HOOK_PORT: '9' })
  })
})
