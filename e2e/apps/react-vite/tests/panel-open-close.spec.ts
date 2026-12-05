import { test, expect } from '@playwright/test'
import { DevtoolsPage } from '@tanstack/devtools-e2e'

test.describe('panel open/close', () => {
  test('opens via trigger and closes via close button', async ({ page }) => {
    const dt = new DevtoolsPage(page)
    await dt.goto()
    await dt.openViaTrigger()
    await expect(dt.panel()).toHaveAttribute('data-open', 'true')
    await dt.closeViaButton()
    await expect(dt.panel()).toHaveAttribute('data-open', 'false')
  })

  test('Escape closes an open panel', async ({ page }) => {
    const dt = new DevtoolsPage(page)
    await dt.goto()
    await dt.openViaTrigger()
    await page.keyboard.press('Escape')
    await expect(dt.panel()).toHaveAttribute('data-open', 'false')
  })

  test("Escape in an app's ARIA dialog leaves the panel open", async ({
    page,
  }) => {
    const dt = new DevtoolsPage(page)
    await dt.goto()
    await dt.openViaTrigger()
    // An app dialog built with role="dialog", which closes itself on Escape.
    await page.evaluate(() => {
      const dialog = document.createElement('div')
      dialog.setAttribute('role', 'dialog')
      dialog.innerHTML = '<button id="aria-dialog-button">In dialog</button>'
      dialog.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape') return
        event.preventDefault()
        dialog.remove()
      })
      document.body.append(dialog)
    })
    await page.locator('#aria-dialog-button').focus()
    await page.keyboard.press('Escape')

    await expect(page.locator('#aria-dialog-button')).toHaveCount(0)
    await expect(dt.panel()).toHaveAttribute('data-open', 'true')
  })
})
