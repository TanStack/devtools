import { expect, test } from '@playwright/test'
import { DevtoolsPage, SELECTORS } from '@tanstack/devtools-e2e'
import type { Page } from '@playwright/test'

/**
 * The PiP button opens a real popup with `window.open`, and Solid moves the
 * open panel into it. These check that the devtools keys work there.
 */
const openInPip = async (page: Page) => {
  const dt = new DevtoolsPage(page)
  await dt.goto()
  await dt.openViaTrigger()
  const popupOpened = page.waitForEvent('popup')
  await page.getByTestId(SELECTORS.pipButton).click()
  const popup = await popupOpened
  const pip = new DevtoolsPage(popup)
  await expect(pip.panel()).toBeVisible()
  return { popup, pip }
}

const storedOpenHotkey = (page: Page) =>
  page.evaluate(
    () =>
      JSON.parse(localStorage.getItem('tanstack_devtools_settings') ?? '{}')
        .openHotkey,
  )

test('records the open shortcut inside the picture-in-picture window', async ({
  page,
}) => {
  const { popup, pip } = await openInPip(page)
  await pip.tab('settings').click()
  await popup.getByRole('button', { name: 'Record shortcut' }).click()
  await popup.keyboard.press('Alt+Shift+KeyY')

  await expect.poll(() => storedOpenHotkey(page)).toBe('Alt+Shift+Y')
  await expect(
    popup.getByRole('button', { name: 'Record shortcut' }),
  ).toBeVisible()
})

test('Escape cancels recording inside the picture-in-picture window', async ({
  page,
}) => {
  const { popup, pip } = await openInPip(page)
  await pip.tab('settings').click()
  await popup.getByRole('button', { name: 'Record shortcut' }).click()
  await expect(
    popup.getByRole('button', { name: /Press a shortcut/ }),
  ).toBeVisible()
  await popup.keyboard.press('Escape')

  await expect(
    popup.getByRole('button', { name: 'Record shortcut' }),
  ).toBeVisible()
  // Escape only cancelled the recording.
  await expect(pip.panel()).toBeVisible()
  expect(await storedOpenHotkey(page)).toBe('Control+~')
})

test('a pane moves with the keyboard inside the picture-in-picture window', async ({
  page,
}) => {
  const { popup, pip } = await openInPip(page)
  await pip.stripEntry('Event Probe').click()
  await expect(pip.groupTabBars()).toHaveCount(2)

  await pip.pluginTab('event-probe').focus()
  await popup.keyboard.press('Enter')
  await expect(pip.status()).toContainText('picked up')
  await popup.keyboard.press('ArrowLeft')
  await popup.keyboard.press('Enter')
  await expect(pip.groupTabBars()).toHaveCount(1)
})
