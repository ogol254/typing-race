import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import * as passages from '../typing/passages'

import { TestView } from './TestView'

const { selectPassage } = passages

afterEach(() => vi.useRealTimers())

function type(input: HTMLElement, value: string, inputType = 'insertText') {
  fireEvent.input(input, { target: { value }, inputType })
}

it('supports keyboard typing, native correction, and difficulty and duration settings', async () => {
  const user = userEvent.setup()
  const { container } = render(<TestView />)
  const input = screen.getByRole('textbox', { name: 'Type the passage' })
  const difficulty = screen.getByRole('combobox', { name: 'Difficulty' })
  const duration = screen.getByRole('combobox', { name: 'Duration' })
  expect(difficulty).toHaveValue('medium')
  expect(duration).toHaveValue('30')
  await user.selectOptions(difficulty, 'hard')
  expect(screen.getByText(selectPassage('hard').text)).toBeInTheDocument()
  await user.selectOptions(difficulty, 'easy')
  await user.selectOptions(duration, '60')
  expect(screen.getByText('60 s')).toBeVisible()

  await user.tab()
  expect(input).toHaveFocus()
  await user.keyboard('Wx')
  expect(difficulty).toBeDisabled()
  expect(duration).toBeDisabled()
  expect(container.querySelector('[data-character="correct"]')).toHaveTextContent('W')
  expect(container.querySelector('[data-character="incorrect"]')).toHaveTextContent('e')
  expect(container.querySelector('[data-next]')).toHaveAttribute('data-character', 'pending')
  await user.keyboard('{Backspace}e')
  expect(input).toHaveValue('We')
  expect(container.querySelector('[data-character="incorrect"]')).toBeNull()
})

it('ignores paste, drop, composition and replacement input before starting', () => {
  vi.useFakeTimers({ toFake: ['performance', 'setInterval', 'clearInterval'] })
  render(<TestView />)
  const input = screen.getByRole('textbox')
  expect(fireEvent.paste(input)).toBe(false)
  expect(fireEvent.drop(input)).toBe(false)
  type(input, 'A', 'insertFromPaste')
  type(input, 'A', 'insertReplacementText')
  type(input, 'At')
  fireEvent.input(input, { target: { value: 'A' }, inputType: 'insertText', isComposing: true })
  act(() => { vi.advanceTimersByTime(60000) })
  expect(input).toHaveValue('')
  expect(screen.getByText('30 s')).toBeVisible()
  expect(screen.getByRole('status')).toBeEmptyDOMElement()
  type(input, 'A')
  expect(input).toHaveValue('A')
  expect(screen.getByRole('combobox', { name: 'Duration' })).toBeDisabled()
})

it('shows live metrics, warns near the deadline, and freezes the run on timeout', () => {
  vi.useFakeTimers({ toFake: ['performance', 'setInterval', 'clearInterval'] })
  render(<TestView />)
  const input = screen.getByRole('textbox')
  fireEvent.change(screen.getByRole('combobox', { name: 'Duration' }), { target: { value: '15' } })
  type(input, 'A')
  act(() => { vi.advanceTimersByTime(1000) })
  expect(screen.getByText('14 s')).toBeVisible()
  expect(screen.getByText('12')).toBeVisible()
  type(input, 'Ax')
  expect(screen.getByText('50.0%')).toBeVisible()
  act(() => { vi.advanceTimersByTime(9000) })
  expect(screen.getByRole('status')).toHaveTextContent('Five seconds')
  act(() => { vi.advanceTimersByTime(7000) })
  expect(screen.getByRole('status')).toHaveTextContent('Test complete')
  expect(screen.getByText('15.00 s')).toBeVisible()
  expect(input).toHaveAttribute('readonly')
  type(input, 'Axt')
  expect(input).toHaveValue('Ax')
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(input).toHaveFocus()
  expect(input).toHaveValue('')
  expect(screen.getByText('15 s')).toBeVisible()
  expect(screen.getByText(selectPassage('medium', 'medium-market').text)).toBeInTheDocument()
})

it('completes a passage before the deadline using the clock at the last character', () => {
  vi.useFakeTimers({ toFake: ['performance', 'setInterval', 'clearInterval'] })
  vi.spyOn(passages, 'selectPassage').mockReturnValue({ id: 'short', difficulty: 'medium', text: 'Cat' })
  render(<TestView />)
  const input = screen.getByRole('textbox')
  type(input, 'C')
  act(() => { vi.advanceTimersByTime(2234) })
  type(input, 'Ca')
  type(input, 'Cat')
  expect(screen.getByRole('status')).toHaveTextContent('Test complete')
  expect(within(screen.getByRole('region', { name: 'Test complete' })).getByText('2.23 s')).toBeVisible()
  expect(screen.getByText('3')).toBeVisible()
  expect(within(screen.getByRole('region', { name: 'Test complete' })).getByText('100.0%')).toBeVisible()
  expect(input).toHaveAttribute('readonly')
  type(input, 'Ca')
  expect(input).toHaveValue('Cat')
})

it('checks the monotonic deadline when the document becomes visible', () => {
  const now = vi.spyOn(performance, 'now').mockReturnValue(100)
  render(<TestView />)
  type(screen.getByRole('textbox'), 'A')
  now.mockReturnValue(40000)
  fireEvent(document, new Event('visibilitychange'))
  expect(screen.getByText('30.00 s')).toBeVisible()
})

it('focuses the completed guest summary and keeps final metrics until keyboard retry', async () => {
  const now = vi.spyOn(performance, 'now').mockReturnValue(100)
  render(<TestView />)
  const user = userEvent.setup()
  const input = screen.getByRole('textbox')
  const difficulty = screen.getByRole('combobox', { name: 'Difficulty' })
  const duration = screen.getByRole('combobox', { name: 'Duration' })
  await user.selectOptions(difficulty, 'easy')
  await user.selectOptions(duration, '15')
  const original = selectPassage('easy')
  input.focus()
  await user.keyboard(`${original.text[0]}~`)
  now.mockReturnValue(15100)
  await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })

  const summary = screen.getByRole('region', { name: 'Test complete' })
  expect(within(summary).getByRole('heading')).toHaveFocus()
  const expectedMetrics = [
    ['Net WPM', '1'], ['Accuracy', '50.0%'], ['Elapsed time', '15.00 s'],
    ['Gross WPM', '2'], ['Correct characters', '1'], ['Incorrect characters', '1'],
  ]
  const readMetrics = () => within(summary).getAllByRole('term').map(term => [
    term.textContent, term.nextElementSibling?.textContent,
  ])
  expect(readMetrics()).toEqual(expectedMetrics)
  expect(within(summary).getByText(/guest result.*wasn’t saved/i)).toBeVisible()
  expect(within(summary).getByText(/sign-in.*required to retain results/i)).toBeVisible()
  expect(screen.getByRole('heading', { name: 'Pacing' })).toBeVisible()
  expect(screen.getByRole('heading', { name: 'Most missed keys' })).toBeVisible()
  expect(within(summary).queryByRole('link')).not.toBeInTheDocument()
  expect(difficulty).toBeDisabled()
  expect(duration).toBeDisabled()
  expect(input).toHaveAttribute('readonly')
  await act(async () => {
    type(input, `${original.text[0]}~x`)
    now.mockReturnValue(75100)
    document.dispatchEvent(new Event('visibilitychange'))
  })
  expect(input).toHaveValue(`${original.text[0]}~`)
  expect(readMetrics()).toEqual(expectedMetrics)

  await user.tab()
  expect(within(summary).getByRole('button', { name: 'Try again' })).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(summary).not.toBeInTheDocument()
  expect(input).toHaveFocus()
  expect(input).not.toHaveAttribute('readonly')
  expect(input).toHaveValue('')
  expect(duration).toHaveValue('15')
  expect(difficulty).toHaveValue('easy')
  expect(screen.getByText('15 s')).toBeVisible()
  expect(screen.getByText(selectPassage('easy', original.id).text)).toBeInTheDocument()
  expect(screen.queryByText(original.text)).not.toBeInTheDocument()
})
