// The MCP approval sheet. The requests are played: a waiting one is an entry of GET /api/mcp/approvals, as internal/web/mcp.go lists it.
import { expect, test, type Page } from '@playwright/test'

type Waiting = { id: string; token: string; connection: string; sql: string }
async function played(page: Page) {
  const waiting: Waiting[] = [], answers: { id: string; approve: boolean }[] = []
  await page.route('**/api/mcp/approvals', (r) => r.fulfill({ json: waiting }))
  await page.route('**/api/mcp/approvals/*', (r) => {
    const id = new URL(r.request().url()).pathname.split('/').pop()!, i = waiting.findIndex((w) => w.id === id)
    if (i < 0) return r.fulfill({ status: 400, json: { error: 'no such pending approval (answered or timed out)' } })
    waiting.splice(i, 1)
    answers.push({ id, approve: r.request().postDataJSON().approve })
    return r.fulfill({ json: null })
  })
  return { answers, ask: (id: string, sql: string) => { waiting.push({ id, token: 'agent', connection: 'shop', sql }) }, forget: () => { waiting.length = 0 } }
}
const sheet = (page: Page) => page.getByRole('dialog', { name: 'MCP client wants to run a statement' })

test('the connections page and the SQL viewer show a waiting request, which can be answered there', async ({ page }) => {
  const mcp = await played(page)
  await page.goto('/')
  await expect(page.getByText('4 connections')).toBeVisible()
  mcp.ask('a', 'update customers set name = 1')
  await expect(sheet(page)).toContainText('update customers set name = 1')
  await page.waitForTimeout(800) // answers are taken once the sheet has been there for a moment
  await sheet(page).getByRole('button', { name: 'Approve' }).click()
  await expect(sheet(page)).toBeHidden()
  await page.goto('/sql')
  mcp.ask('b', 'delete from customers')
  await expect(sheet(page)).toContainText('delete from customers')
  await page.waitForTimeout(800)
  await sheet(page).getByRole('button', { name: 'Deny' }).click()
  await expect(sheet(page)).toBeHidden()
  expect(mcp.answers).toEqual([{ id: 'a', approve: true }, { id: 'b', approve: false }])
})

test('an answer that comes too late says so', async ({ page }) => {
  const mcp = await played(page)
  await page.goto('/')
  mcp.ask('a', 'update customers set name = 1')
  await expect(sheet(page)).toBeVisible()
  await page.waitForTimeout(800)
  mcp.forget()
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Deny')?.click()) // at once: the sheet goes with the next look at the list
  await expect(page.getByRole('dialog', { name: 'Your answer was not used' })).toContainText('no such pending approval')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
