import { expect, test } from '@playwright/test'

// #368
test('Enter saves the connection form, and says what is missing', async ({ page }) => {
  await page.goto('/')
  await page.getByTitle('New SQLite connection').click()
  const form = page.getByRole('dialog')
  await form.getByLabel('File path').fill('/nowhere/enter.db')
  await page.keyboard.press('Enter')
  await expect(form.getByText('A name is required.')).toBeVisible()
  await form.getByLabel('Name', { exact: true }).fill('entered')
  await form.getByLabel('Mask columns').fill('email, ')
  const put: { Name: string }[][] = [] // answered here: the other tests count the connections of the server
  await page.route(/\/api\/connections$/, (r) => { if (r.request().method() !== 'PUT') return r.continue(); put.push(r.request().postDataJSON()); return r.fulfill({ json: {} }) })
  await form.getByRole('button', { name: 'Driver' }).click()
  await page.getByLabel('Filter').fill('no such engine')
  await page.keyboard.press('Enter') // the filter of a list is not the form
  await page.keyboard.press('Escape')
  expect(put).toHaveLength(0)
  await form.getByLabel('Mask columns').focus()
  await page.keyboard.press('Enter')
  await expect(form).toHaveCount(0)
  expect(put).toHaveLength(1)
  expect(put[0].at(-1)).toMatchObject({ Name: 'entered', Database: '/nowhere/enter.db', Mask: ['email'] })
})
