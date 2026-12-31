import { test, expect } from '@playwright/test'

test.describe('Home Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
  })

  test('should load home page successfully', async ({ page }) => {
    await expect(page).toHaveTitle(/MadhuTechSkills/)
    await expect(page.locator('h1')).toContainText('One Subscription')
    await expect(page.locator('text=Unlimited Learning')).toBeVisible()
  })

  test('should have working navigation', async ({ page }) => {
    await expect(page.getByRole('img', { name: 'MadhuTechSkills' }).first()).toBeVisible()
    await expect(page.locator('text=Dashboard')).toBeVisible()
    await expect(page.locator('text=Catalog')).toBeVisible()
    await expect(page.locator('text=Certificates')).toBeVisible()
  })

  test('should navigate to courses page', async ({ page }) => {
    await page.click('text=Catalog')
    await expect(page).toHaveURL(/\/courses/)
    await expect(page.locator('h1')).toContainText('Course Catalog')
  })

  test('should navigate to pricing page', async ({ page }) => {
    await page.click('text=Pricing')
    await expect(page).toHaveURL(/\/pricing/)
    await expect(page.locator('h1')).toContainText('Pricing')
  })

  test('should show course categories', async ({ page }) => {
    await expect(page.locator('text=Python')).toBeVisible()
    await expect(page.locator('text=JavaScript')).toBeVisible()
    await expect(page.locator('text=Java')).toBeVisible()
  })

  test('should have CTA buttons', async ({ page }) => {
    await expect(page.locator('text=Start Free Trial')).toBeVisible()
    await expect(page.locator('text=Browse Courses')).toBeVisible()
  })
})

test.describe('Authentication Flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login')
  })

  test('should load login page', async ({ page }) => {
    await expect(page.locator('h1')).toContainText('Welcome back')
    await expect(page.locator('label:has-text("Email")')).toBeVisible()
    await expect(page.locator('label:has-text("Password")')).toBeVisible()
  })

  test('should show validation errors for empty form', async ({ page }) => {
    await page.click('button:has-text("Sign In")')
    await expect(page.locator('text=Email is required')).toBeVisible()
    await expect(page.locator('text=Password is required')).toBeVisible()
  })

  test('should show validation error for invalid email', async ({ page }) => {
    await page.fill('input[type="email"]', 'invalid-email')
    await page.fill('input[type="password"]', 'password123')
    await page.click('button:has-text("Sign In")')
    await expect(page.locator('text=Invalid email format')).toBeVisible()
  })

  test('should navigate to register page', async ({ page }) => {
    await page.click('text=Create one')
    await expect(page).toHaveURL(/\/register/)
    await expect(page.locator('h1')).toContainText('Create your account')
  })

  test('should navigate to forgot password page', async ({ page }) => {
    await page.click('text=Forgot password?')
    await expect(page).toHaveURL(/\/forgot-password/)
    await expect(page.locator('h1')).toContainText('Forgot password?')
  })

  test('should have social login buttons', async ({ page }) => {
    await expect(page.locator('button:has-text("GitHub")')).toBeVisible()
    await expect(page.locator('button:has-text("Google")')).toBeVisible()
  })
})

test.describe('Registration Flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/register')
  })

  test('should load register page', async ({ page }) => {
    await expect(page.locator('h1')).toContainText('Create your account')
    await expect(page.locator('label:has-text("First Name")')).toBeVisible()
    await expect(page.locator('label:has-text("Last Name")')).toBeVisible()
    await expect(page.locator('label:has-text("Email")')).toBeVisible()
    await expect(page.locator('label:has-text("Password")')).toBeVisible()
    await expect(page.locator('label:has-text("Confirm Password")')).toBeVisible()
  })

  test('should show validation errors for empty form', async ({ page }) => {
    await page.click('button:has-text("Create Account")')
    await expect(page.locator('text=First name is required')).toBeVisible()
    await expect(page.locator('text=Last name is required')).toBeVisible()
    await expect(page.locator('text=Email is required')).toBeVisible()
    await expect(page.locator('text=Password is required')).toBeVisible()
    await expect(page.locator('text=Please confirm your password')).toBeVisible()
  })

  test('should show password strength indicator', async ({ page }) => {
    await page.fill('input[name="password"]', 'weak')
    await expect(page.locator('text=Very Weak')).toBeVisible()
    
    await page.fill('input[name="password"]', 'StrongPass123!')
    await expect(page.locator('text=Strong')).toBeVisible()
  })

  test('should show password requirements', async ({ page }) => {
    await page.click('text=Show requirements')
    await expect(page.locator('text=At least 8 characters')).toBeVisible()
    await expect(page.locator('text=One uppercase letter')).toBeVisible()
    await expect(page.locator('text=One lowercase letter')).toBeVisible()
    await expect(page.locator('text=One number')).toBeVisible()
    await expect(page.locator('text=One special character')).toBeVisible()
  })

  test('should validate password match', async ({ page }) => {
    await page.fill('input[name="password"]', 'Password123!')
    await page.fill('input[name="confirmPassword"]', 'Different123!')
    await page.click('button:has-text("Create Account")')
    await expect(page.locator('text=Passwords do not match')).toBeVisible()
  })

  test('should have social login buttons', async ({ page }) => {
    await expect(page.locator('button:has-text("GitHub")')).toBeVisible()
    await expect(page.locator('button:has-text("Google")')).toBeVisible()
  })
})

test.describe('Course Catalog', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/courses')
  })

  test('should load course catalog', async ({ page }) => {
    await expect(page.locator('h1')).toContainText('Course Catalog')
    await expect(page.locator('text=Explore')).toBeVisible()
  })

  test('should have search input', async ({ page }) => {
    await expect(page.locator('input[placeholder*="Search"]')).toBeVisible()
  })

  test('should have language filter', async ({ page }) => {
    await expect(page.locator('select').first()).toBeVisible()
  })

  test('should have level filter', async ({ page }) => {
    await expect(page.locator('select').nth(1)).toBeVisible()
  })

  test('should have view mode toggle', async ({ page }) => {
    await expect(page.locator('button[aria-label="Grid view"]')).toBeVisible()
    await expect(page.locator('button[aria-label="List view"]')).toBeVisible()
  })

  test('should filter by language', async ({ page }) => {
    await page.selectOption('select', 'Python')
    await expect(page.url()).toContain('language=Python')
  })

  test('should filter by level', async ({ page }) => {
    await page.selectOption('select:nth-of-type(2)', 'Beginner')
    await expect(page.url()).toContain('level=Beginner')
  })

  test('should clear filters', async ({ page }) => {
    await page.selectOption('select', 'Python')
    await page.click('text=Clear all')
    await expect(page.url()).not.toContain('language=')
  })

  test('should switch to list view', async ({ page }) => {
    await page.click('button[aria-label="List view"]')
    await expect(page.locator('button[aria-label="List view"]')).toHaveClass(/bg-bg-card/)
  })
})

test.describe('Responsive Design', () => {
  test('should work on mobile viewport', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 })
    await page.goto('/')
    
    await expect(page.locator('h1')).toContainText('One Subscription')
    await expect(page.locator('button[aria-label="Open menu"]')).toBeVisible()
  })

  test('should work on tablet viewport', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 })
    await page.goto('/')
    
    await expect(page.locator('h1')).toContainText('One Subscription')
  })

  test('should work on desktop viewport', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 })
    await page.goto('/')
    
    await expect(page.locator('h1')).toContainText('One Subscription')
    await expect(page.locator('text=Dashboard')).toBeVisible()
  })
})