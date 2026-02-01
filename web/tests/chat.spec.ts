import { test, expect } from '@playwright/test';

test.describe('Larky Chat E2E', () => {
  test.beforeEach(async ({ page }) => {
    // Visit App
    await page.goto('http://localhost:5174', { timeout: 10000 });
  });

  test('should load the app and show sidebar', async ({ page }) => {
    // Check Title
    await expect(page).toHaveTitle(/Larky|Vite/);

    // Verify Sidebar
    await expect(page.getByText('Larky OS')).toBeVisible();
    await expect(page.getByText('Larky Agent')).toBeVisible();
  });

  test('should show connection buttons', async ({ page }) => {
    // Verify Connect Chat button
    await expect(page.getByRole('button', { name: /Connect Chat/i })).toBeVisible();
    
    // Verify Connect Freighter button
    await expect(page.getByRole('button', { name: /Connect Freighter/i })).toBeVisible();
  });

  test('should send a message', async ({ page }) => {
    const input = page.getByPlaceholder('Type a message');
    await expect(input).toBeVisible();
    
    await input.fill('Hello Agent, this is a test.');
    await page.getByRole('button', { name: 'Send' }).click();

    // Verify message appears in chat
    await expect(page.getByText('Hello Agent, this is a test.')).toBeVisible();
  });

  test('should show New Group Chat button', async ({ page }) => {
    await expect(page.getByRole('button', { name: /New Group Chat/i })).toBeVisible();
  });

  test('should open gig modal when $ button clicked', async ({ page }) => {
    // Click the $ button to open Gig modal
    await page.getByRole('button', { name: '$' }).click();
    
    // Check modal appears
    await expect(page.getByText('Create Gig Proposal')).toBeVisible();
    await expect(page.getByPlaceholder(/Title/i)).toBeVisible();
    await expect(page.getByPlaceholder(/Price/i)).toBeVisible();
  });
});
