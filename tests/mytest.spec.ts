

import { test, expect } from '@playwright/test';

test('verify the tittle', async ({ page }) => {
  await page.goto('https://rahulshettyacademy.com/AutomationPractice/');

  let title: string = await page.title();
  console.log('Title:', title);

  await expect(page).toHaveTitle(/Practice Page/);
});