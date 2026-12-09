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

test('Test and Progress fit the viewport and remain navigable', async ({ page, viewport }) => {
  await page.goto('/')

  const header = page.getByRole('banner')
  const navigation = header.getByRole('navigation', { name: 'Practice' })
  const testButton = navigation.getByRole('button', { name: 'Test', exact: true })
  const progressButton = navigation.getByRole('button', { name: 'Progress', exact: true })
  const themeSelect = header.getByRole('combobox', { name: 'Theme', exact: true })
  const controls = [['Test', testButton], ['Progress', progressButton], ['Theme', themeSelect]]

  const testMain = page.getByRole('main', { name: 'Test', exact: true })
  await expect(testMain.getByRole('heading', { name: 'Typing practice' })).toBeVisible()
  await expect(testButton).toHaveAttribute('aria-current', 'page')
  await expect(progressButton).not.toHaveAttribute('aria-current', 'page')
  await expectHeaderLayout(page, viewport, controls)

  await progressButton.click()
  const progressMain = page.getByRole('main', { name: 'Progress', exact: true })
  await expect(progressMain.getByRole('heading', { name: 'Result history' })).toBeVisible()
  await expect(progressButton).toHaveAttribute('aria-current', 'page')
  await expect(testButton).not.toHaveAttribute('aria-current', 'page')
  await expectHeaderLayout(page, viewport, controls)

  await testButton.click()
  await expect(testMain.getByRole('heading', { name: 'Typing practice' })).toBeVisible()
  await expect(testButton).toHaveAttribute('aria-current', 'page')
  await expect(progressButton).not.toHaveAttribute('aria-current', 'page')
})
