const deletionTypes = new Set([
  'deleteContentBackward', 'deleteContentForward', 'deleteWordBackward', 'deleteWordForward',
  'deleteSoftLineBackward', 'deleteSoftLineForward', 'deleteHardLineBackward', 'deleteHardLineForward',
  'deleteByCut', 'deleteContent',
])

export function editSpan(previous: string, next: string) {
  // Trim the unchanged prefix and suffix to isolate a native selection edit.
  let start = 0
  while (start < previous.length && start < next.length && previous[start] === next[start]) start++
  let oldEnd = previous.length
  let newEnd = next.length
  while (oldEnd > start && newEnd > start && previous[oldEnd - 1] === next[newEnd - 1]) {
    oldEnd--
    newEnd--
  }

  return { start, inserted: next.slice(start, newEnd) }
}

export function acceptsEdit(previous: string, next: string, inputType: string, data?: string | null): boolean {
  if (previous === next) return false
  const { inserted } = editSpan(previous, next)
  if (deletionTypes.has(inputType) || !inputType && !inserted) return inserted === ''
  if (inputType && inputType !== 'insertText') return false
  return /^[ -~]$/.test(data ?? inserted) && inserted.length <= 1
}
