import { expect, it } from 'vitest'
import { acceptsEdit } from './input'

it('accepts individual keystrokes and native deletions, including selection edits', () => {
  expect(acceptsEdit('', ' ', 'insertText')).toBe(true)
  expect(acceptsEdit('a', 'ab', 'insertText')).toBe(true)
  expect(acceptsEdit('abc', 'axc', 'insertText')).toBe(true)
  expect(acceptsEdit('abc', 'x', 'insertText')).toBe(true)
  expect(acceptsEdit('abc', 'ac', 'deleteContentBackward')).toBe(true)
  expect(acceptsEdit('abc', '', 'deleteByCut')).toBe(true)
  expect(acceptsEdit('abc', 'ax', 'deleteContentBackward')).toBe(false)
})

it('rejects paste, drop, autofill, replacements, and non-printable input', () => {
  for (const type of ['insertFromPaste', 'insertFromDrop', 'insertReplacementText', 'historyUndo']) {
    expect(acceptsEdit('', 'a', type)).toBe(false)
  }
  expect(acceptsEdit('', 'abc', 'insertText')).toBe(false)
  expect(acceptsEdit('', '\n', 'insertText')).toBe(false)
  expect(acceptsEdit('', 'a', '')).toBe(true)
})
