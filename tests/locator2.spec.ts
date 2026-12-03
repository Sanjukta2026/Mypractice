import {test, expect} from '@playwright/test';
test('verify the locator',async ({page}) => {
    /*await page.goto('https://demoqa.com/');
    const logo = page.getByAltText('Selenium Online Training');
      await expect(logo).toBeVisible();
      await logo.click();
      
      await page.getByRole('link',{name: 'Go To Registration '}).click();
     //  await page.getByLabel('First Name').fill('sanju');

      //await expect (page.getByRole('heading',{name:'Reset Password'})).toBeVisible();*/

    await page.goto('https://the-internet.herokuapp.com/login');
    await page.getByLabel('Username').fill('sanju');
    await page.getByLabel('Password').fill('lija');



})