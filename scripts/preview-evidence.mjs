import { appendFile, readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

export function previewUrl(deploys, { pullNumber, sha, siteName }) {
  if (!Array.isArray(deploys) || !Number.isSafeInteger(pullNumber) || pullNumber <= 0 ||
      !/^[a-f0-9]{40}$/.test(sha) || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(siteName ?? '')) {
    throw new Error('Invalid preview lookup inputs')
  }

  const deploy = deploys.find((candidate) =>
    candidate?.state === 'ready' && candidate.context === 'deploy-preview' &&
    candidate.review_id === pullNumber && candidate.commit_ref === sha
  )
  if (!deploy || typeof deploy.id !== 'string' || !/^[a-z0-9]+$/.test(deploy.id)) {
    throw new Error('No ready Netlify preview matches the reviewed pull request and commit')
  }

  const origin = `https://${deploy.id}--${siteName}.netlify.app`
  if (deploy.deploy_ssl_url !== origin && deploy.deploy_ssl_url !== `${origin}/`) {
    throw new Error('Netlify did not return the expected immutable HTTPS preview URL')
  }
  return origin
}

const countNames = ['passed', 'total', 'skipped', 'failed', 'timedOut']

export function passingCounts(output) {
  const counts = {}
  for (const line of output.split(/\r?\n/)) {
    const separator = line.indexOf('=')
    const name = separator < 0 ? line : line.slice(0, separator)
    if (!countNames.includes(name)) {
      // Accept other single-line outputs, but reject multiline GitHub output syntax.
      if (line === '' || /^[A-Za-z][A-Za-z0-9_-]*=/.test(line)) continue
      throw new Error('Malformed TestSprite output')
    }
    const value = line.slice(separator + 1)
    if (separator < 0 || !/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) ||
        Object.hasOwn(counts, name)) {
      throw new Error('Invalid or duplicate TestSprite count')
    }
    counts[name] = Number(value)
  }
  if (!(counts.total > 0) || counts.passed !== counts.total ||
      counts.skipped !== 0 || counts.failed !== 0 || counts.timedOut !== 0) {
    throw new Error('TestSprite must report a positive total with every test passed')
  }
  return counts
}

async function main() {
  const [command, outputFile, summaryFile, artifactFile] = process.argv.slice(2)
  if (command === 'verify-results') {
    const counts = passingCounts(await readFile(outputFile, 'utf8'))
    const summary = JSON.parse(await readFile(summaryFile, 'utf8'))
    if (!summary || typeof summary !== 'object' || Object.keys(summary).length === 0) {
      throw new Error('Missing TestSprite summary evidence')
    }
    await writeFile(artifactFile, `${JSON.stringify(counts, null, 2)}\n`, { flag: 'wx' })
    return
  }
  if (command !== 'resolve-preview') throw new Error('Unknown preview evidence command')

  const { NETLIFY_SITE_ID, NETLIFY_SITE_NAME, NETLIFY_READ_TOKEN, PR_NUMBER, PR_SHA, GITHUB_OUTPUT } = process.env
  if (!NETLIFY_READ_TOKEN || !GITHUB_OUTPUT || !/^[a-zA-Z0-9-]+$/.test(NETLIFY_SITE_ID ?? '')) {
    throw new Error('Missing or invalid Netlify preview configuration')
  }
  const endpoint = new URL(`https://api.netlify.com/api/v1/sites/${NETLIFY_SITE_ID}/deploys`)
  endpoint.search = 'deploy-previews=true&per_page=100'
  const response = await fetch(endpoint, {
    headers: { Authorization: `Bearer ${NETLIFY_READ_TOKEN}` },
    redirect: 'error',
    signal: AbortSignal.timeout(30_000),
  })
  if (!response.ok) throw new Error('Netlify preview lookup failed')
  const url = previewUrl(await response.json(), {
    pullNumber: Number(PR_NUMBER),
    sha: PR_SHA,
    siteName: NETLIFY_SITE_NAME,
  })
  await appendFile(GITHUB_OUTPUT, `url=${url}\n`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(() => {
    // External responses and CLI files may contain sensitive data.
    console.error('Preview evidence verification failed')
    process.exitCode = 1
  })
}
