import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

function createMemoryStorage(): Storage {
  const values = new Map<string, string>()
  return {
    get length() { return values.size },
    clear: () => values.clear(),
    getItem: key => values.get(key) ?? null,
    key: index => [...values.keys()][index] ?? null,
    removeItem: key => { values.delete(key) },
    setItem: (key, value) => { values.set(String(key), String(value)) },
  }
}

if (!window.localStorage) {
  const local = createMemoryStorage()
  const session = createMemoryStorage()
  Object.defineProperty(window, 'localStorage', { configurable: true, get: () => local })
  Object.defineProperty(window, 'sessionStorage', { configurable: true, get: () => session })
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: () => local })
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, get: () => session })
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  window.localStorage.clear()
  window.sessionStorage.clear()
  delete document.documentElement.dataset.theme
  document.documentElement.style.removeProperty('color-scheme')
})
