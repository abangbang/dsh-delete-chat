import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildReleaseNotes, extractSection, normalizeVersion } from '../scripts/release-notes.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

test('normalizeVersion accepts tags with or without the v prefix and rejects junk', () => {
  assert.equal(normalizeVersion('v0.5.0'), '0.5.0')
  assert.equal(normalizeVersion('1.2.3-rc.1'), '1.2.3-rc.1')
  assert.throws(() => normalizeVersion('main'), /不是有效的版本号/)
})

test('extractSection returns only the requested version', () => {
  const changelog = [
    '# Changelog',
    '',
    '## [Unreleased]',
    '',
    '- pending work',
    '',
    '## [1.2.0] — 2026-01-02',
    '',
    '### Added',
    '',
    '- new thing',
    '',
    '## [1.1.0] — 2026-01-01',
    '',
    '- old thing',
  ].join('\n')
  const section = extractSection(changelog, '1.2.0')
  assert.match(section, /^## \[1\.2\.0\]/)
  assert.match(section, /new thing/)
  assert.doesNotMatch(section, /pending work|old thing|1\.1\.0/)
})

test('extractSection fails loudly when the version is missing', () => {
  assert.throws(() => extractSection('# Changelog\n\n## [1.0.0] — 2026-01-01\n\n- old\n', '2.0.0'), /没有 2\.0\.0 这一节/)
})

test('v0.5.0 uses concise curated notes instead of the full changelog', async () => {
  const notes = await buildReleaseNotes(root, 'v0.5.0')
  const curated = await readFile(join(root, 'release-notes', 'v0.5.0.md'), 'utf8')
  assert.equal(notes, curated.trim())
  assert.ok(notes.length < 900, `release notes too long: ${notes.length}`)
  assert.doesNotMatch(notes, /Unreleased|SUBMISSION|screenshots\.json|workflow|^## \[0\./m)
})

test('CLI writes the release notes to the requested file', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'delete-chat-notes-'))
  try {
    const output = join(directory, 'notes.md')
    const run = spawnSync(process.execPath, [join(root, 'scripts', 'release-notes.mjs'), 'v0.5.0', output], { cwd: root, encoding: 'utf8' })
    assert.equal(run.status, 0, run.stderr)
    assert.equal(await readFile(output, 'utf8'), `${await readFile(join(root, 'release-notes', 'v0.5.0.md'), 'utf8').then(text => text.trim())}\n`)
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})
