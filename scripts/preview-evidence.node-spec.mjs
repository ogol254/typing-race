import assert from 'node:assert/strict'
import test from 'node:test'
import { passingCounts, previewUrl } from './preview-evidence.mjs'

const request = { pullNumber: 7, sha: 'a'.repeat(40), siteName: 'typing-race' }
const origin = 'https://abc123--typing-race.netlify.app'
const deploy = {
  id: 'abc123',
  state: 'ready',
  context: 'deploy-preview',
  review_id: 7,
  commit_ref: request.sha,
  deploy_ssl_url: `${origin}/`,
}

test('selects a ready deploy preview for the exact pull request and head', () => {
  assert.equal(previewUrl([{ ...deploy, commit_ref: 'b'.repeat(40) }, deploy], request), origin)
})

test('rejects missing, unready, unrelated, and production deploys', () => {
  assert.throws(() => previewUrl([], request))
  for (const change of [
    { state: 'building' },
    { review_id: 8 },
    { commit_ref: 'b'.repeat(40) },
    { context: 'production' },
    { context: 'branch-deploy' },
    { deploy_ssl_url: undefined, ssl_url: origin },
    { id: '../abc123' },
  ]) {
    assert.throws(() => previewUrl([{ ...deploy, ...change }], request))
  }
})

test('rejects mutable, noncanonical, or unrelated targets', () => {
  for (const url of [
    'https://deploy-preview-7--typing-race.netlify.app',
    'https://typing-race.netlify.app',
    'https://abc123--other-site.netlify.app',
    origin.replace('https:', 'http:'),
    origin.replace('https://', 'https://user:pass@'),
    `${origin}:443`,
    `${origin}/path`,
    `${origin}/?`,
    `${origin}/#`,
    `${origin}.example.org`,
  ]) {
    assert.throws(() => previewUrl([{ ...deploy, deploy_ssl_url: url }], request))
  }
})

const passing = 'passed=3\ntotal=3\nskipped=0\nfailed=0\ntimedOut=0\n'

test('allows positive all-pass counts and returns only safe fields', () => {
  assert.deepEqual(passingCounts(`${passing}details=omitted\r\n`), {
    passed: 3, total: 3, skipped: 0, failed: 0, timedOut: 0,
  })
})

test('fails closed on absent, invalid, duplicate, or nonpassing counts', () => {
  for (const output of [
    '',
    passing.replace('passed=3', 'passed=2'),
    passing.replaceAll('=3', '=0'),
    passing.replace('skipped=0', 'skipped=1'),
    passing.replace('failed=0', 'failed=1'),
    passing.replace('timedOut=0', 'timedOut=1'),
    passing.replace('timedOut=0', ''),
    passing.replace('passed=3', 'passed=3.0'),
    passing.replace('total=3', 'total=9007199254740992'),
    `${passing}passed=3\n`,
    `${passing}details<<EOF\nsecret\nEOF\n`,
  ]) {
    assert.throws(() => passingCounts(output))
  }
})
