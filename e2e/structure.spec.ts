import { expect, test, type Page } from '@playwright/test'

// The structure view of a table that changes: from elsewhere, and by its own rename.
const item = (page: Page, name: string) => page.getByRole('treeitem', { name, exact: true }).last()
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).and(page.locator(':visible'))
async function runSQL(page: Page, sql: string) {
  await button(page, 'New query').first().click()
  await page.locator('.cm-content').last().click()
  await page.keyboard.insertText(sql)
  await page.getByRole('toolbar', { name: 'Query toolbar' }).last().getByRole('button', { name: 'Run all' }).click()
  await expect(page.getByRole('tablist', { name: 'Results' }).last().getByRole('tab').first()).toBeVisible()
}

test.afterEach(async ({ page }) => { // the server holds a limited number of sessions
  await page.evaluate(async () => {
    const open: Record<string, string> = JSON.parse(sessionStorage.getItem('manydb-open') ?? '{}')
    for (const sid of Object.values(open)) await fetch('/api/sessions/' + sid, { method: 'DELETE', headers: { Authorization: 'Bearer ' + (sessionStorage.getItem('manydb-token') ?? '') } }).catch(() => {})
  }).catch(() => {})
})

test('Reload reads the columns again and asks before it drops a draft; a rename takes the tab along', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Connect', exact: true }).nth(3).click() // shop, the last by name
  await expect(item(page, 'customers')).toBeVisible()
  await runSQL(page, 'CREATE TABLE moving (id INTEGER PRIMARY KEY, a TEXT)')
  await page.getByRole('button', { name: 'Refresh the list' }).click()
  await item(page, 'moving').click()
  await page.getByRole('button', { name: 'View', exact: true }).click()
  await page.getByRole('menuitemradio', { name: 'Structure' }).click()
  await expect(page.getByLabel('Column 2 name')).toHaveValue('a')

  await runSQL(page, 'ALTER TABLE moving ADD COLUMN b TEXT')
  await page.getByRole('tab', { name: /^moving/ }).click()
  await page.getByLabel('Column 2 name').fill('draft')
  await button(page, 'Reload').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Discard' }).click()
  await expect(page.getByLabel('Column 2 name')).toHaveValue('a')
  await expect(page.getByLabel('Column 3 name')).toHaveValue('b')

  await page.getByLabel('Table name').fill('moved')
  await button(page, 'Preview changes').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Send changes' }).click()
  await expect(page.getByRole('tab', { name: /^moved/ })).toBeVisible()
  await expect(item(page, 'moved')).toBeVisible()
  await expect(page.getByLabel('Column 3 name')).toHaveValue('b')
  await expect(button(page, 'Preview changes')).toBeDisabled()
})
