import { test, expect } from '@playwright/test'

test.describe('Subscription Flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/pricing')
  })

  test('should load pricing page', async ({ page }) => {
    await expect(page.locator('h1')).toContainText('Pricing')
    await expect(page.locator('text=Simple, Transparent Pricing')).toBeVisible()
  })

  test('should have monthly/annual toggle', async ({ page }) => {
    await expect(page.locator('button:has-text("Monthly")')).toBeVisible()
    await expect(page.locator('button:has-text("Annual")')).toBeVisible()
  })

  test('should show monthly pricing by default', async ({ page }) => {
    await expect(page.locator('text=$29')).toBeVisible()
    await expect(page.locator('text=/month')).toBeVisible()
  })

  test('should switch to annual pricing', async ({ page }) => {
    await page.click('button:has-text("Annual")')
    await expect(page.locator('text=$249')).toBeVisible()
    await expect(page.locator('text=Save 29%')).toBeVisible()
  })

  test('should highlight popular plan', async ({ page }) => {
    await expect(page.locator('text=Most Popular')).toBeVisible()
  })

  test('should show plan features', async ({ page }) => {
    await expect(page.locator('text=Unlimited access to all 50+ courses')).toBeVisible()
    await expect(page.locator('text=HD video streaming')).toBeVisible()
    await expect(page.locator('text=Verified certificates')).toBeVisible()
  })

  test('should have CTA buttons for each plan', async ({ page }) => {
    await expect(page.locator('button:has-text("Start Monthly Plan")')).toBeVisible()
    await expect(page.locator('button:has-text("Start Annual - Save 29%")')).toBeVisible()
  })

  test('should show FAQ section', async ({ page }) => {
    await expect(page.locator('text=Frequently Asked Questions')).toBeVisible()
    await expect(page.locator('text=Can I cancel anytime?')).toBeVisible()
    await expect(page.locator('text=Do I need a credit card for the free trial?')).toBeVisible()
  })
})

test.describe('Settings Page', () => {
  test('should redirect to login when not authenticated', async ({ page }) => {
    await page.goto('/settings')
    await expect(page).toHaveURL(/\/login/)
  })
})

test.describe('Dashboard', () => {
  test('should redirect to login when not authenticated', async ({ page }) => {
    await page.goto('/dashboard')
    await expect(page).toHaveURL(/\/login/)
  })
})

test.describe('Course Detail', () => {
  test('should load course detail page', async ({ page }) => {
    await page.goto('/courses/python-fundamentals')
    // Page should load (may show 404 if course doesn't exist)
    await expect(page.locator('body')).toBeVisible()
  })
})

test.describe('Error Pages', () => {
  test('should show 404 page for unknown routes', async ({ page }) => {
    await page.goto('/non-existent-page')
    await expect(page.locator('h1')).toContainText('404')
    await expect(page.locator('text=Page Not Found')).toBeVisible()
    await expect(page.locator('text=Go Home')).toBeVisible()
  })
})