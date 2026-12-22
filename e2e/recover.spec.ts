import { expect, test, type Page } from '@playwright/test'

// What the page does when something ends or fails under it.
const item = (page: Page, name: string) => page.getByRole('treeitem', { name, exact: true }).last()

test.afterEach(async ({ page }) => { // the server holds a limited number of sessions
  await page.unrouteAll({ behavior: 'ignoreErrors' })
  await page.evaluate(async () => {
    const open: Record<string, string> = JSON.parse(sessionStorage.getItem('manydb-open') ?? '{}')
    for (const sid of Object.values(open)) await fetch('/api/sessions/' + sid, { method: 'DELETE', headers: { Authorization: 'Bearer ' + (sessionStorage.getItem('manydb-token') ?? '') } }).catch(() => {})
  }).catch(() => {})
})

test('a login that ends is asked for over the page, which keeps its unsent changes; reloading a table link opens it once', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Connect', exact: true }).nth(1).click() // locked: its tables do not change
  await expect(item(page, 'customers')).toBeVisible()
  const workspace = page.url()

  const filter = encodeURIComponent(JSON.stringify({ Filters: [{ Column: 'name', Op: '=', Value: 'Bob' }] }))
  await page.goto(`${workspace}/t/-/customers?filter=${filter}`)
  const tabs = page.getByRole('tab', { name: /^customers/ })
  await expect(page.getByRole('gridcell', { name: 'Bob', exact: true })).toBeVisible()
  const n = await tabs.count()
  await page.reload()
  await expect(page.getByRole('gridcell', { name: 'Bob', exact: true })).toBeVisible()
  await expect(tabs).toHaveCount(n)

  await page.getByRole('gridcell', { name: 'Bob', exact: true }).dblclick()
  const edit = page.getByRole('dialog', { name: 'Edit name' })
  await edit.getByRole('textbox', { name: 'Value of name' }).fill('Bobby')
  await edit.getByRole('button', { name: 'Save', exact: true }).click()

  // the test server has no password, so the ended login is played here
  let out = true
  await page.route('**/api/**', (r) => {
    if (r.request().url().endsWith('/login')) { out = false; return r.fulfill({ json: { ok: true } }) }
    return out ? r.fulfill({ status: 401, json: { error: 'unauthorized', login: true } }) : r.continue()
  })
  const signIn = page.getByRole('heading', { name: 'Sign in again' })
  await item(page, 'orders').click()
  await expect(signIn).toBeVisible()
  await page.locator('input[type=password]').and(page.locator(':visible')).fill('anything')
  await page.keyboard.press('Enter')
  await expect(signIn).toHaveCount(0)
  await tabs.last().click()
  await expect(page.getByRole('gridcell', { name: 'Bobby', exact: true })).toBeVisible()
})

test('a change of the connection list that fails says so', async ({ page }) => {
  await page.goto('/')
  await page.route('**/api/connections', (r) => (r.request().method() === 'PUT' ? r.fulfill({ status: 500, json: { error: 'disk full' } }) : r.continue()))
  await page.getByRole('button', { name: 'More actions for shop' }).click()
  await page.getByRole('menuitem', { name: /^Delete/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('The change was not saved: disk full')
  await expect(page.getByText('4 connections')).toBeVisible()
})
