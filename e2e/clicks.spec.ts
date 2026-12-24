import { expect, test } from '@playwright/test'

// #367
test('a double click opens a saved query and a history entry once, and runs once', async ({ page }) => {
  await page.route(/\/api\/queries$/, (r) => r.fulfill({ json: [{ Path: 'top.sql', Name: 'top', Folder: '', SQL: 'select 41 + 1' }] }))
  await page.goto('/')
  await page.getByRole('button', { name: /^Connect to / }).nth(3).click()
  await expect(page.getByRole('treeitem', { name: 'customers', exact: true }).last()).toBeVisible()
  await page.getByRole('button', { name: 'Saved queries', exact: true }).first().click()
  const tabs = page.getByRole('tab', { name: /top/ })
  await page.getByText('select 41 + 1').first().dblclick()
  await expect(tabs).toHaveCount(1)
  await page.waitForTimeout(300)
  await expect(tabs).toHaveCount(1)
  await page.getByRole('button', { name: 'Open', exact: true }).first().dblclick()
  await page.waitForTimeout(300)
  await expect(tabs).toHaveCount(2)
  const ran: string[] = []
  page.on('request', (r) => { if (/\/exec(\/stream)?$/.test(r.url())) ran.push(r.postData() ?? '') })
  await page.getByRole('button', { name: 'Run', exact: true }).last().dblclick()
  await expect(page.getByRole('gridcell', { name: '42' }).first()).toBeVisible()
  await page.waitForTimeout(300)
  expect(ran).toHaveLength(1)

  await page.getByRole('button', { name: 'History', exact: true }).first().click()
  const all = page.getByRole('tab').filter({ hasNotText: 'select 41 + 1' }), before = await all.count()
  expect(before).toBeGreaterThan(1)
  await page.locator('pre', { hasText: 'select 41 + 1' }).first().dblclick()
  await expect(all).toHaveCount(before + 1) // the tabs of the results are not counted: only the active query shows its own
  await page.waitForTimeout(300)
  await expect(all).toHaveCount(before + 1)
})
