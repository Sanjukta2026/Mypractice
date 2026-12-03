import{expect ,test,Locator}from '@playwright/test';
test('Handle the Jquery datepicker',async({page})=>{
    await page.goto('https://testautomationpractice.blogspot.com/');
    const datepicker=page.locator("#datepicker");
    await expect(datepicker).toBeVisible();
    await datepicker.click();
   // datepicker.fill('06/21/2026');

    //Select target date

   
        await expect(page.locator('.ui-datepicker')).toBeVisible();

    // Target date: August 26, 2026
    const targetMonth = 'August';
    const targetYear = '2026';
    const targetDate = '26';

    // Navigate until target month and year are displayed
    while (true) {

        const currentMonth = (
            await page.locator('.ui-datepicker-month').textContent()
        )?.trim();

        const currentYear = (
            await page.locator('.ui-datepicker-year').textContent()
        )?.trim();

        console.log(`Current: ${currentMonth} ${currentYear}`);

        // Stop when target month/year is reached
        if (currentMonth === targetMonth && currentYear === targetYear) {
            break;
        }

        // If current date is September 2026 and target is August 2026
        // click Previous
        await page.locator('.ui-datepicker-prev').click();

        await page.waitForTimeout(200);
    }

    // Select date 26 from the current month
    const date = page.locator(
        '.ui-datepicker-calendar td:not(.ui-datepicker-other-month) a',
        { hasText: targetDate }
    );

    await date.click();

    // Verify selected date
    await expect(datepicker).toHaveValue('08/26/2026');

});
