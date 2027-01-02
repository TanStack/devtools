import { expect, test } from '@playwright/test'
import { DevtoolsPage, SELECTORS } from '@tanstack/devtools-e2e'
import type { Locator } from '@playwright/test'

/**
 * These cover the computed color of plugin titles. jsdom cannot, because it does
 * not resolve `all` or the colors inherited past it.
 */

const colorOf = (locator: Locator) =>
  locator.evaluate((element) => getComputedStyle(element).color)

for (const theme of ['dark', 'light'] as const) {
  test(`an element title follows the ${theme} theme unless it sets its own color`, async ({
    page,
  }) => {
    const dt = new DevtoolsPage(page)
    await dt.goto('/?element-titles')
    // A page style for `h3` must not reach a title the plugin renders itself.
    await page.addStyleTag({ content: 'h3 { color: rgb(0, 255, 0) }' })
    await dt.openViaTrigger()
    if (theme === 'light') {
      await dt.tab('settings').click()
      await page
        .getByTestId(SELECTORS.mainPanel)
        .getByLabel('Theme')
        .selectOption('light')
      await dt.tab('plugins').click()
    }

    const control = dt.stripEntry('Unstyled')
    const unstyled = control.getByText('Unstyled')
    const colored = dt.stripEntry('Colored').getByText('Colored')
    const text = dt.stripEntry('Event Probe').getByRole('heading')

    // Polled: the color of a control fades in over a transition.
    await expect
      .poll(async () => (await colorOf(unstyled)) === (await colorOf(text)))
      .toBe(true)
    expect(await colorOf(unstyled)).not.toBe('rgb(0, 0, 0)')
    await expect(colored).toHaveCSS('color', 'rgb(255, 0, 0)')

    const idle = await colorOf(unstyled)
    await control.hover()
    await expect.poll(() => colorOf(unstyled)).not.toBe(idle)
    await expect
      .poll(async () => (await colorOf(unstyled)) === (await colorOf(control)))
      .toBe(true)
  })
}
