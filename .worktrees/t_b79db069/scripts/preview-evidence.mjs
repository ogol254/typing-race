import { readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

const expectedCounts = { total: 3, passed: 3, failed: 0, skipped: 0, timedOut: 0 }

export function passingCounts(summaryJson) {
  const summary = JSON.parse(summaryJson)
  if (!summary || typeof summary !== 'object' || Array.isArray(summary)) {
    throw new Error('Invalid TestSprite summary')
  }

  const counts = {}
  for (const [name, expected] of Object.entries(expectedCounts)) {
    const value = summary[name]
    if (!Number.isSafeInteger(value) || value !== expected) {
      throw new Error('TestSprite must report exactly three passed cases')
    }
    counts[name] = value
  }
  return counts
}

async function main() {
  const [command, summaryFile, artifactFile] = process.argv.slice(2)
  if (command !== 'verify-results') throw new Error('Unknown preview evidence command')

  const counts = passingCounts(await readFile(summaryFile, 'utf8'))
  await writeFile(artifactFile, `${JSON.stringify(counts, null, 2)}\n`, { flag: 'wx' })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(() => {
    // CLI files may contain sensitive data.
    console.error('Preview evidence verification failed')
    process.exitCode = 1
  })
}
