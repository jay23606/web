import { expect, test, type Page } from '@playwright/test'

// How the page starts: what it loads before it is asked to.

const WORKSPACE = /\/assets\/Workspace-[\w-]{8}\.js$/, EDITOR = /\/assets\/cmtheme-[\w-]{8}\.js$/

test.afterEach(async ({ page }) => { // the server holds a limited number of sessions
  await page.evaluate(async () => {
    const headers = { Authorization: 'Bearer ' + (sessionStorage.getItem('manydb-token') ?? '') }
    for (const sid of Object.values(JSON.parse(sessionStorage.getItem('manydb-open') ?? '{}'))) await fetch('/api/sessions/' + sid, { method: 'DELETE', headers }).catch(() => {})
  }).catch(() => {})
})
const asked = (page: Page, what: RegExp) => { const l: string[] = []; page.on('request', (r) => { if (what.test(r.url())) l.push(r.url()) }); return l }

test('the start page fetches the workspace before Connect is pressed, but not before its list is there', async ({ page }) => {
  let go = () => {}
  const held = new Promise<void>((ok) => { go = ok })
  await page.route('**/api/connections', async (r) => { await held; await r.continue() })
  const code = asked(page, WORKSPACE), editor = asked(page, EDITOR)
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.waitForTimeout(2500) // longer than the warm-up waits for an idle moment
  expect(code).toEqual([])
  const came = page.waitForResponse(WORKSPACE)
  go()
  await expect(page.getByText('4 connections')).toBeVisible()
  await (await came).finished()
  expect(code).toHaveLength(1)
  expect(editor).toHaveLength(1) // the workspace imports it
  await page.getByRole('button', { name: 'Connect', exact: true }).nth(3).click()
  await expect(page.getByRole('treeitem', { name: 'customers', exact: true }).last()).toBeVisible()
  expect(code).toHaveLength(1) // Connect used what was there
})

test('with the data saver on, the workspace is fetched when it is opened', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }))
  const code = asked(page, WORKSPACE)
  await page.goto('/')
  await expect(page.getByText('4 connections')).toBeVisible()
  await page.waitForTimeout(2500) // longer than the warm-up waits for an idle moment
  expect(code).toEqual([])
  await page.getByRole('button', { name: 'Connect', exact: true }).nth(3).click()
  await expect(page.getByRole('treeitem', { name: 'customers', exact: true }).last()).toBeVisible()
})

test('a warm-up that fails says nothing, and Connect loads the workspace again', async ({ page }) => {
  const thrown: string[] = []
  page.on('pageerror', (e) => thrown.push(String(e)))
  await page.route(WORKSPACE, (r) => r.abort())
  const failed = page.waitForEvent('requestfailed', (r) => WORKSPACE.test(r.url()))
  await page.goto('/')
  await failed
  await page.waitForTimeout(300)
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(thrown).toEqual([])
  await page.unroute(WORKSPACE)
  await page.getByRole('button', { name: 'Connect', exact: true }).nth(3).click()
  await expect(page.getByRole('treeitem', { name: 'customers', exact: true }).last()).toBeVisible()
})
