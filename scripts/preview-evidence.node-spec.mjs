import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { passingCounts } from './preview-evidence.mjs'

const counts = { total: 3, passed: 3, failed: 0, skipped: 0, timedOut: 0 }

test('accepts exactly three passes and returns only counts', () => {
  const summary = { ...counts, runs: [{ details: 'omitted' }], extra: 'omitted' }
  assert.deepEqual(passingCounts(JSON.stringify(summary)), counts)
})

for (const [name, summary] of Object.entries({
  partial: { ...counts, total: 2, passed: 2 },
  failed: { ...counts, passed: 2, failed: 1 },
  skipped: { ...counts, passed: 2, skipped: 1 },
  'timed out': { ...counts, passed: 2, timedOut: 1 },
  'missing a count': { ...counts, timedOut: undefined },
  'string count': { ...counts, passed: '3' },
  'fractional count': { ...counts, passed: 2.5 },
  'zero evidence': { ...counts, total: 0, passed: 0 },
  'extra case': { ...counts, total: 4, passed: 4 },
  'empty object': {},
  'wrong JSON type': [],
})) {
  test(`rejects ${name}`, () => {
    assert.throws(() => passingCounts(JSON.stringify(summary)))
  })
}

test('rejects missing or malformed JSON evidence', () => {
  assert.throws(() => passingCounts(''))
  assert.throws(() => passingCounts('{"total":'))
})

test('CLI writes only passing counts and leaves no artifact for missing evidence', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'typing-race-evidence-'))
  const script = fileURLToPath(new URL('./preview-evidence.mjs', import.meta.url))
  const summary = join(directory, 'summary.json')
  const artifact = join(directory, 'artifact.json')
  const verify = () => spawnSync(process.execPath, [script, 'verify-results', summary, artifact])

  try {
    assert.equal(verify().status, 1)
    await assert.rejects(readFile(artifact), { code: 'ENOENT' })
    await writeFile(summary, JSON.stringify({ ...counts, internal: 'not uploaded' }))
    assert.equal(verify().status, 0)
    assert.deepEqual(JSON.parse(await readFile(artifact, 'utf8')), counts)
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})
