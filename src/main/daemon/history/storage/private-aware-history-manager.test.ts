import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PrivateAwareHistoryManager } from './private-aware-history-manager'
import { getHistorySessionDirName } from './history-paths'
import type { PendingOutputRecord } from '../../protocol/daemon-rpc-contract'

const record: PendingOutputRecord = { kind: 'output', data: 'secret canary\r\n' }

describe('PrivateAwareHistoryManager', () => {
  let basePath: string

  beforeEach(() => {
    basePath = mkdtempSync(join(tmpdir(), 'history-private-test-'))
  })

  afterEach(() => {
    rmSync(basePath, { recursive: true, force: true })
  })

  it('opens no writer and writes no scrollback for a private session', async () => {
    const manager = new PrivateAwareHistoryManager(basePath)
    manager.markPrivate('private-1')
    await manager.openSession('private-1', { cwd: '/tmp', cols: 80, rows: 24 })
    await manager.appendIncrements('private-1', 1, [record])
    expect(manager.hasWriter('private-1')).toBe(false)
    const dir = join(basePath, getHistorySessionDirName('private-1'))
    expect(readdirSync(dir)).toEqual(['private'])
    expect(manager.hasHistory('private-1')).toBe(false)
  })

  it('stays private for a reattach after a restart', () => {
    new PrivateAwareHistoryManager(basePath).markPrivate('private-2')
    const restarted = new PrivateAwareHistoryManager(basePath)
    expect(restarted.isPrivate('private-2')).toBe(true)
    restarted.registerWriter('private-2')
    restarted.reopenSession('private-2')
    expect(restarted.hasWriter('private-2')).toBe(false)
  })

  it('still records a non-private session', async () => {
    const manager = new PrivateAwareHistoryManager(basePath)
    await manager.openSession('plain-1', { cwd: '/tmp', cols: 80, rows: 24 })
    expect(manager.isPrivate('plain-1')).toBe(false)
    expect(manager.hasWriter('plain-1')).toBe(true)
    expect(existsSync(join(basePath, getHistorySessionDirName('plain-1'), 'meta.json'))).toBe(true)
  })
})
