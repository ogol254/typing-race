import { expect, test } from '@playwright/test'

async function expectHeaderLayout(page, viewport, controls) {
  const { innerWidth, scrollWidth } = await page.evaluate(() => ({
    innerWidth: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }))
  expect(innerWidth, 'window width').toBe(viewport.width)
  expect(scrollWidth, 'document scroll width').toBeLessThanOrEqual(innerWidth)

  const bounds = []
  for (const [name, control] of controls) {
    await expect(control).toBeVisible()
    const box = await control.boundingBox()
    expect(box, `${name} bounds`).not.toBeNull()
    expect(box.x, `${name} left edge`).toBeGreaterThanOrEqual(0)
    expect(box.y, `${name} top edge`).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width, `${name} right edge`).toBeLessThanOrEqual(innerWidth)
    expect(box.y + box.height, `${name} bottom edge`).toBeLessThanOrEqual(viewport.height)

    for (const [otherName, other] of bounds) {
      const overlapWidth = Math.min(box.x + box.width, other.x + other.width) - Math.max(box.x, other.x)
      const overlapHeight = Math.min(box.y + box.height, other.y + other.height) - Math.max(box.y, other.y)
      expect(overlapWidth > 0 && overlapHeight > 0, `${name} overlaps ${otherName}`).toBe(false)
    }
    bounds.push([name, box])
  }
}

test('Test, Progress, and Leaderboard fit the viewport and remain navigable', async ({ page, viewport }) => {
  await page.goto('/')

  const header = page.getByRole('banner')
  const navigation = header.getByRole('navigation', { name: 'Practice' })
  const testButton = navigation.getByRole('button', { name: 'Test', exact: true })
  const progressButton = navigation.getByRole('button', { name: 'Progress', exact: true })
  const leaderboardButton = navigation.getByRole('button', { name: 'Leaderboard', exact: true })
  const appearance = header.getByLabel('Appearance, System', { exact: true })
  const controls = [['Test', testButton], ['Progress', progressButton], ['Leaderboard', leaderboardButton], ['Appearance', appearance]]

  const testMain = page.getByRole('main', { name: 'Find your flow.', exact: true })
  await expect(testMain.getByRole('heading', { name: 'Find your flow.' })).toBeVisible()
  await expect(testButton).toHaveAttribute('aria-current', 'page')
  await expect(progressButton).not.toHaveAttribute('aria-current', 'page')
  await expectHeaderLayout(page, viewport, controls)

  await progressButton.click()
  const progressMain = page.getByRole('main', { name: 'Every race is a step forward.', exact: true })
  await expect(progressMain.getByRole('heading', { name: 'Your best is still ahead.' })).toBeVisible()
  await expect(progressButton).toHaveAttribute('aria-current', 'page')
  await expect(testButton).not.toHaveAttribute('aria-current', 'page')
  await expectHeaderLayout(page, viewport, controls)

  await leaderboardButton.click()
  await expect(page.getByRole('region', { name: 'Global leaderboard' })).toBeVisible()
  await expect(leaderboardButton).toHaveAttribute('aria-current', 'page')
  await expectHeaderLayout(page, viewport, controls)

  await testButton.click()
  await expect(testMain.getByRole('heading', { name: 'Find your flow.' })).toBeVisible()
  await expect(testButton).toHaveAttribute('aria-current', 'page')
  await expect(progressButton).not.toHaveAttribute('aria-current', 'page')
})

test('keyboard correction and full-passage completion work before the deadline', async ({ page }) => {
  await page.goto('/')
  const difficulty = page.getByRole('combobox', { name: 'Difficulty' })
  const duration = page.getByRole('combobox', { name: 'Duration' })
  await difficulty.selectOption('easy')
  await duration.selectOption('60')
  const passage = await page.locator('#practice-passage').textContent()
  const input = page.getByRole('textbox', { name: 'Type the passage' })
  const wrong = passage[0] === 'x' ? 'y' : 'x'

  await input.pressSequentially(wrong)
  await expect(difficulty).toBeDisabled()
  await expect(duration).toBeDisabled()
  await expect(page.locator('[data-character="incorrect"]')).toHaveCount(1)
  await input.press('Backspace')
  await input.pressSequentially(passage)

  await expect(page.getByRole('status')).toContainText('Test complete')
  const completedInput = page.getByRole('textbox', { name: 'Completed input' })
  await expect(completedInput).toHaveValue(passage)
  await expect(completedInput).not.toBeEditable()
  await expect(page.getByText('100.0%', { exact: true })).toBeVisible()
  const elapsed = await page.getByText('Elapsed time', { exact: true }).locator('..').locator('dd').textContent()
  expect(Number.parseFloat(elapsed)).toBeLessThan(60)
})

test('guest results fit the viewport and put retry next in the keyboard order', async ({ page }) => {
  await page.clock.install()
  await page.goto('/')
  const duration = page.getByRole('combobox', { name: 'Duration' })
  const input = page.getByRole('textbox', { name: 'Type the passage' })
  const passage = page.locator('#practice-passage')
  const original = await passage.textContent()
  await duration.selectOption('15')
  await input.pressSequentially(original[0])
  await page.clock.fastForward(15000)

  const summary = page.getByRole('region', { name: 'Test complete' })
  const retry = summary.getByRole('button', { name: 'Try again' })
  await expect(summary.getByRole('heading')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(retry).toBeFocused()
  await expect(retry).toBeInViewport()
  expect((await retry.boundingBox()).height).toBeGreaterThanOrEqual(44)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.keyboard.press('Enter')
  await expect(summary).toHaveCount(0)
  await expect(input).toBeFocused()
  await expect(input).toBeEditable()
  await expect(duration).toHaveValue('15')
  await expect(passage).not.toHaveText(original)
})
