import { test, expect } from '@playwright/test'
import { DevtoolsPage } from '@tanstack/devtools-e2e'

// The default open hotkey is 'Control+~'. On a US keyboard `~` is Shift+`,
// and TanStack Hotkeys matches the Shift that typing `~` needs.
async function pressOpenHotkey(page: import('@playwright/test').Page) {
  await page.keyboard.press('Control+Shift+Backquote')
}

test.describe('open hotkey', () => {
  test('Control+~ toggles the panel open', async ({ page }) => {
    const dt = new DevtoolsPage(page)
    await dt.goto()
    await expect(dt.panel()).toHaveAttribute('data-open', 'false')
    await pressOpenHotkey(page)
    await expect(dt.panel()).toHaveAttribute('data-open', 'true')
  })

  test('Control+~ does not open panel when a text input is focused', async ({
    page,
  }) => {
    const dt = new DevtoolsPage(page)
    await dt.goto()
    await page.getByTestId('text-input').focus()
    await pressOpenHotkey(page)
    await expect(dt.panel()).toHaveAttribute('data-open', 'false')
  })
})

test('a shortcut saved by an older version still opens the panel', async ({
  page,
}) => {
  // Before TanStack Hotkeys, the settings saved an array of keys.
  await page.addInitScript(() => {
    localStorage.setItem(
      'tanstack_devtools_settings',
      JSON.stringify({ openHotkey: ['Alt', 'Shift', 'Y'] }),
    )
  })
  const dt = new DevtoolsPage(page)
  await dt.goto()
  // The hotkey registers when the devtools mount.
  await dt.trigger().waitFor()
  await page.keyboard.press('Alt+Shift+KeyY')
  await expect(dt.panel()).toHaveAttribute('data-open', 'true')
})
