/**
 * CLI dispatch test: drives `bin/delete-chat.mjs` as a child process against a
 * throwaway home, so no verb can ever reach the real ~/.dsh. It pins which
 * verbs are allowed to fall through to the session listing, which ones must
 * fail without a session id, and that conflicting verbs never pick a winner.
 *
 * Run with: node --test test/cli.test.mjs
 */

import { spawnSync } from 'node:child_process'
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

const CLI = fileURLToPath(new URL('../bin/delete-chat.mjs', import.meta.url))
const SESSION_ID = 'session-cli-fixture'

let root

/**
 * Run the CLI against a throwaway home.
 * @param home - fake DSH home.
 * @param args - CLI arguments before the injected `--home`.
 * @returns `{ status, stdout, stderr }`.
 */
function runCli(home, args) {
  const result = spawnSync(process.execPath, [CLI, ...args, '--home', home], { encoding: 'utf8' })
  return { status: result.status, stdout: result.stdout ?? '', stderr: result.stderr ?? '' }
}

/**
 * Build a fake home whose trash holds the given session ids.
 * @param name - subdirectory under the test root.
 * @param ids - session ids to place under `session-trash/flat/`.
 * @returns the fake home directory.
 */
async function makeHome(name, ids = []) {
  const home = join(root, name)
  await mkdir(home, { recursive: true })
  for (const id of ids) {
    const dir = join(home, 'session-trash', 'flat', id)
    await mkdir(dir, { recursive: true })
    await writeFile(join(dir, 'session.jsonl'), `fixture for ${id}\n`)
  }
  return home
}

before(async () => {
  root = await mkdtemp(join(tmpdir(), 'dsh-cli-'))
})

after(async () => {
  if (root !== undefined) await rm(root, { recursive: true, force: true })
})

describe('cli dispatch', () => {
  it('lists sessions for --list and for no arguments', async () => {
    const home = await makeHome('empty-list')
    for (const args of [['--list'], []]) {
      const run = runCli(home, args)
      assert.equal(run.status, 0, run.stderr)
      assert.match(run.stdout, /^root: /m)
      assert.match(run.stdout, /^sessions: 0$/m)
      assert.ok(run.stdout.includes(`trash: ${join(home, 'session-trash')} (0)`), run.stdout)
    }
  })

  it('fails explicit verbs missing a session id instead of printing a listing', async () => {
    const home = await makeHome('missing-id')
    for (const verb of ['--preview', '--trash', '--restore', '--purge']) {
      const run = runCli(home, [verb])
      assert.notEqual(run.status, 0, `${verb} must exit non-zero`)
      assert.match(run.stderr, new RegExp(`${verb} needs a session id`))
      assert.doesNotMatch(run.stdout, /^root:|^sessions:/m, `${verb} must not print the session listing`)
    }
  })

  it('rejects conflicting verbs deterministically and touches nothing', async () => {
    const home = await makeHome('conflict', [SESSION_ID])
    const pairs = [
      ['--trash', '--restore'],
      ['--restore', '--trash'],
      ['--purge', SESSION_ID, '--trash'],
      ['--preview', SESSION_ID, '--empty'],
      ['--list', '--trash-list'],
      ['--trash-list', '--list'],
    ]
    for (const args of pairs) {
      const run = runCli(home, args)
      assert.notEqual(run.status, 0, `${args.join(' ')} must exit non-zero`)
      assert.match(run.stderr, /conflicting verbs:/)
      assert.doesNotMatch(run.stdout, /^root:|^sessions:/m, 'a conflict must not print a listing')
    }

    const forward = runCli(home, ['--trash', '--restore'])
    const reverse = runCli(home, ['--restore', '--trash'])
    assert.equal(forward.status, reverse.status)
    assert.equal(forward.stdout, reverse.stdout)
    assert.equal(forward.stderr, reverse.stderr, 'the error must not depend on flag order')
    assert.equal(
      await readFile(join(home, 'session-trash', 'flat', SESSION_ID, 'session.jsonl'), 'utf8'),
      `fixture for ${SESSION_ID}\n`,
      'neither conflicted verb may act',
    )
  })

  it('keeps --empty gated behind --yes and reports how much it would empty', async () => {
    const home = await makeHome('empty-gate', [SESSION_ID])
    const run = runCli(home, ['--empty'])
    assert.equal(run.status, 1)
    assert.match(run.stdout, /emptying 1 session\(s\) needs --yes/)
    assert.doesNotMatch(run.stdout, /^sessions:/m)
    assert.equal(
      await readFile(join(home, 'session-trash', 'flat', SESSION_ID, 'session.jsonl'), 'utf8'),
      `fixture for ${SESSION_ID}\n`,
      'the trashed session must survive the refused empty',
    )
  })

  it('still dispatches --trash-list as its own verb', async () => {
    const home = await makeHome('trash-list', [SESSION_ID])
    const run = runCli(home, ['--trash-list'])
    assert.equal(run.status, 0, run.stderr)
    assert.match(run.stdout, /^root: /m)
    assert.match(run.stdout, /^sessions: 1$/m)
    assert.ok(run.stdout.includes(SESSION_ID), run.stdout)
  })

  it('--purge without --yes exits non-zero and leaves the trash untouched', async () => {
    const home = await makeHome('purge-gate', [SESSION_ID])
    const dir = join(home, 'session-trash', 'flat', SESSION_ID)
    const file = join(dir, 'session.jsonl')
    const before = await readFile(file, 'utf8')

    const run = runCli(home, ['--purge', SESSION_ID])
    assert.equal(run.status, 1)
    assert.match(run.stdout, new RegExp(`permanent deletion of ${SESSION_ID} needs --yes`))
    assert.equal(await readFile(file, 'utf8'), before, 'the trashed payload must be untouched')
    assert.deepEqual(await readdir(dir), ['session.jsonl'])
    assert.deepEqual(await readdir(join(home, 'session-trash')), ['flat'], 'no manifest may be written')
  })
})
