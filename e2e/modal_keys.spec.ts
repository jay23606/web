import { expect, test, type Page } from '@playwright/test'

// Nothing behind an open dialog, palette or menu reacts to a shortcut, as in the terminal.

const item = (page: Page, name: string) => page.getByRole('treeitem', { name, exact: true }).last()
const press = async (page: Page, k: string) => { await page.keyboard.press('Control+d'); await page.keyboard.press(k) }
const tabs = (page: Page) => page.getByRole('tablist', { name: 'Tabs' }).getByRole('tab')

test.afterEach(async ({ page }) => { // the server holds a limited number of sessions
  await page.evaluate(async () => { for (const sid of Object.values(JSON.parse(sessionStorage.getItem('manydb-open') ?? '{}'))) await fetch('/api/sessions/' + sid, { method: 'DELETE' }) }).catch(() => {})
})

test('no shortcut acts behind a dialog', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Connect', exact: true }).nth(1).click() // locked: its tables do not change
  await item(page, 'customers').click()
  const grid = page.getByRole('grid', { name: 'Table data' }), dialog = page.getByRole('dialog')
  for (const [was, now] of [['Cy', 'Cyd'], ['Ann', 'Anna']]) { // two rows: Discard asks
    await grid.getByRole('gridcell', { name: was, exact: true }).dblclick()
    await dialog.getByRole('textbox', { name: 'Value of name' }).fill(now)
    await dialog.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(grid.getByRole('gridcell', { name: now, exact: true })).toBeVisible()
  }
  await expect(page.getByRole('region', { name: 'Staged changes' })).toBeVisible()
  const count = await tabs(page).count(), sent: string[] = []
  page.on('request', (r) => { if (r.method() !== 'GET') sent.push(new URL(r.url()).pathname) })

  // what each key does with nothing in front of the table: send, a tab closed or opened, a page, the sidebar, undo, another dialog
  const KEYS = ['s', 'w', 'e', 'd', 'm', '0', 'z', 'Backspace', '?', ':', 'r', 'n', '1', '"', 'Shift+S', 'Shift+K', ',']
  const surfaces: [string, () => Promise<void>][] = [
    ['a confirmation', () => press(page, 'Backspace')],
    ['the settings', () => press(page, ',')],
    ['the help', () => press(page, '?')],
    ['the palette', () => page.getByRole('button', { name: 'Open anything', exact: true }).first().click()],
    ['the plan', () => page.getByRole('button', { name: 'Send changes' }).first().click()],
    ['a cell editor', () => grid.getByRole('gridcell', { name: 'Bob', exact: true }).dblclick()],
  ]
  for (const [name, open] of surfaces) await test.step(name, async () => {
    await open()
    await expect(dialog).toHaveCount(1)
    const title = await dialog.getAttribute('aria-label') ?? await dialog.getByRole('heading').first().textContent()
    await page.waitForTimeout(200) // what the dialog itself asks for on opening
    sent.length = 0
    for (const k of KEYS) {
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()) // not typed into a field, nor a press of the button that has the focus
      await press(page, k)
    }
    await page.waitForTimeout(200)
    expect(sent).toEqual([])
    await expect(dialog).toHaveCount(1)
    expect(await dialog.getAttribute('aria-label') ?? await dialog.getByRole('heading').first().textContent()).toBe(title)
    await expect(tabs(page)).toHaveCount(count)
    await expect(page.getByRole('status', { name: 'Keys after the prefix' })).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(grid.getByRole('gridcell', { name: 'Cyd', exact: true })).toBeVisible() // still staged
    await expect(page.getByRole('region', { name: 'Staged changes' })).toBeVisible()
  })

  await test.step('a menu', async () => {
    await grid.getByRole('gridcell', { name: 'Bob', exact: true }).click({ button: 'right' })
    await expect(page.getByRole('menu')).toBeVisible()
    sent.length = 0
    for (const k of ['s', 'w', 'e']) await press(page, k)
    await expect(tabs(page)).toHaveCount(count)
    expect(sent).toEqual([])
    await page.keyboard.press('Escape')
  })

  // and with everything closed they work again
  await press(page, 'e')
  await expect(tabs(page)).toHaveCount(count + 1)
})
