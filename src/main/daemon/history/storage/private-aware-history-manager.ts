import { existsSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { HistoryManager } from './history-manager'
import { getHistorySessionDirName } from './history-paths'
import { ensurePrivateDir } from '../../endpoint/publication/daemon-private-file-modes'
import { clearReplayableTerminalHistorySessionFiles } from './terminal-history-session-files'
import type { HistoryManagerOptions, OpenSessionOptions } from './terminal-history-manager-options'
import type { HistoryRecoveryFreeze } from './terminal-history-recovery-quarantine'

// A private pane's session dir holds only this empty marker, so a reattach after a restart stays unrecorded.
const PRIVATE_SESSION_MARKER = 'private'

/** History that never opens a writer for a private pane: no output.log, checkpoint or meta. */
export class PrivateAwareHistoryManager extends HistoryManager {
  private readonly privateSessions = new Set<string>()

  constructor(
    private readonly root: string,
    opts?: HistoryManagerOptions
  ) {
    super(root, opts)
  }

  markPrivate(sessionId: string): void {
    this.privateSessions.add(sessionId)
    // Drops any writer opened before the mark.
    this.suspendSession(sessionId)
    try {
      const dir = this.dirOf(sessionId)
      ensurePrivateDir(dir)
      clearReplayableTerminalHistorySessionFiles(dir)
      try {
        unlinkSync(join(dir, 'meta.json'))
      } catch {}
      writeFileSync(join(dir, PRIVATE_SESSION_MARKER), '')
    } catch (err) {
      // The in-memory mark still keeps this process from recording; only a restart could reopen it.
      console.warn('[terminal-history] Failed to write private-pane marker', err)
    }
  }

  isPrivate(sessionId: string): boolean {
    return (
      this.privateSessions.has(sessionId) ||
      existsSync(join(this.dirOf(sessionId), PRIVATE_SESSION_MARKER))
    )
  }

  override async openSession(sessionId: string, opts: OpenSessionOptions): Promise<void> {
    if (this.isPrivate(sessionId)) {
      return this.abandonRecoveryFreeze(opts.recoveryFreeze)
    }
    return super.openSession(sessionId, opts)
  }

  // reopenSession (wake) goes through here too.
  override registerWriter(sessionId: string, recoveryFreeze?: HistoryRecoveryFreeze): void {
    if (this.isPrivate(sessionId)) {
      return this.abandonRecoveryFreeze(recoveryFreeze)
    }
    super.registerWriter(sessionId, recoveryFreeze)
  }

  private dirOf(sessionId: string): string {
    return join(this.root, getHistorySessionDirName(sessionId))
  }
}
