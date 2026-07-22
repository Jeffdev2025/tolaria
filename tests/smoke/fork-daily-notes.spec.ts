import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { createFixtureVaultCopy, openFixtureVaultDesktopHarness, removeFixtureVaultCopy } from '../helpers/fixtureVault'
import { openCommandPalette } from './helpers'

// Fork feature #19 — see FORK.md. Not tagged @smoke: it guards a fork feature,
// not a core upstream pre-push workflow. Runs in `pnpm playwright:regression`.

let tempVaultDir: string

function todayTitle(): string {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

async function runPaletteCommand(page: import('@playwright/test').Page, query: string): Promise<void> {
  await openCommandPalette(page)
  await page.locator('input[placeholder="Type a command..."]').fill(query)
  await page.keyboard.press('Enter')
}

test.describe('Fork — daily notes', () => {
  test.beforeEach(async ({ page }) => {
    tempVaultDir = createFixtureVaultCopy()
    await page.setViewportSize({ width: 1600, height: 900 })
  })

  test.afterEach(() => {
    removeFixtureVaultCopy(tempVaultDir)
  })

  test("creates today's note on disk, then reopens it instead of duplicating", async ({ page }) => {
    await openFixtureVaultDesktopHarness(page, tempVaultDir)

    await runPaletteCommand(page, "Today's Note")

    const title = todayTitle()
    await expect(page.getByText(title, { exact: true }).first()).toBeVisible()

    const written = fs.readdirSync(tempVaultDir, { recursive: true }) as string[]
    const dailyFiles = written.filter((entry) => path.basename(entry) === `${title}.md`)
    expect(dailyFiles, 'the daily note should exist on disk').toHaveLength(1)

    // Second run must reuse the note rather than create `2026-07-21-1.md`.
    await runPaletteCommand(page, "Today's Note")

    const afterSecondRun = fs.readdirSync(tempVaultDir, { recursive: true }) as string[]
    expect(afterSecondRun.filter((entry) => path.basename(entry).startsWith(title))).toHaveLength(1)
  })

  test('feature flag removes the daily note commands from the palette', async ({ page }) => {
    await openFixtureVaultDesktopHarness(page, tempVaultDir)

    await runPaletteCommand(page, 'Disable Daily Notes')

    await openCommandPalette(page)
    await page.locator('input[placeholder="Type a command..."]').fill("Today's Note")
    await expect(page.getByText("Today's Note", { exact: true })).toHaveCount(0)
  })
})
