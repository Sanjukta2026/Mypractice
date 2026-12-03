import { test, expect } from '@playwright/test';

test('test', async ({ page }) => {
  await page.goto('https://www.google.com/sorry/index?continue=https://www.google.com/search%3Fq%3Dnforceone%26oq%3Dnforceone%26gs_lcrp%3DEgZjaHJvbWUyBggAEEUYOdIBCDY1NDlqMGoyqAIAsAIB%26sourceid%3Dchrome%26ie%3DUTF-8%26sei%3D-fTYavO5JcehnesPy8rfwAM&q=EhAkAUkAiPVtYLmFkjAwJ074GPrp49YGIjBaGkA5LsnY2C6lf42RPrULaCj0p_uojCq4po8JdAhqZlffqmgSiRvNoC_absW5ls4yAVJaAUNg356JtcDB0vdy');
  await page.locator('iframe[name="a-wvi40foivxnr"]').contentFrame().getByRole('checkbox', { name: 'I\'m not a robot' }).click();
 // await page1.goto('https://nforceone.com/');
 // await page1.getByRole('link', { name: 'About Us', exact: true }).click();
 // await page1.getByRole('link', { name: 'Join the team' }).click();
});