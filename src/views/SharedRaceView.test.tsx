import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import * as passages from '../typing/passages'
import { SharedRaceView } from './SharedRaceView'

afterEach(() => vi.useRealTimers())

it('keeps each shared-device result separate and hidden until all players finish', async () => {
  vi.useFakeTimers({ toFake: ['performance', 'setInterval', 'clearInterval'] })
  vi.spyOn(passages, 'selectPassage').mockReturnValue({ id: 'short', difficulty: 'medium', text: 'Cat' })
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(<SharedRaceView onExit={() => {}} />)

  await user.type(screen.getByLabelText('Player 1'), 'Amina')
  await user.type(screen.getByLabelText('Player 2'), 'Brian')
  await user.click(screen.getByRole('button', { name: 'Start shared race' }))
  const firstInput = screen.getByRole('textbox', { name: 'Type the passage, Amina' })
  await user.type(firstInput, 'Cat')
  expect(await screen.findByRole('heading', { name: 'Turn complete' })).toBeInTheDocument()
  expect(screen.queryByText('Shared race results')).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Ready, Brian' }))
  const secondInput = screen.getByRole('textbox', { name: 'Type the passage, Brian' })
  await user.type(secondInput, 'Cat')
  expect(await screen.findByRole('heading', { name: 'Turn complete' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Show results' }))

  const results = screen.getByRole('region', { name: 'Shared race results' })
  expect(results).toHaveTextContent('Amina')
  expect(results).toHaveTextContent('Brian')
  expect(results).toHaveTextContent('These results are stored only in this page session.')
})

it('rejects duplicate player names before the race starts', async () => {
  const user = userEvent.setup()
  render(<SharedRaceView onExit={() => {}} />)
  await user.type(screen.getByLabelText('Player 1'), 'Amina')
  await user.type(screen.getByLabelText('Player 2'), 'amina')
  await user.click(screen.getByRole('button', { name: 'Start shared race' }))
  expect(screen.getByRole('alert')).toHaveTextContent('Each player needs a different name.')
  expect(screen.getByLabelText('Player 1')).toBeInTheDocument()
})
