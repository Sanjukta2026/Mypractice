import {expect,test} from '@playwright/test';
test("verify the tittle",async({page})=>{
    await page.goto('https://careers.mastercard.com/us/en/search-results'
        ,{waitUntil:'domcontentloaded'});
    
  await expect(page).toHaveTitle("Search and Apply for Jobs at Mastercard");
 const rejectCookies = page.getByRole('button', { name: 'Reject all' });
  await expect(rejectCookies).toBeVisible();
  await rejectCookies.click();
  await expect(rejectCookies).toBeHidden();
 const input = page.getByRole('combobox', { name: 'Search job title' });
 await expect(input).toBeVisible();
 await input.pressSequentially('sales', { delay: 100 });
 const job = page.getByText('Manager, Specialist Sales', { exact: true });
 await expect(job).toBeVisible();
 await job.click();
 await expect(page).toHaveURL(/\/job\//);
 const applyButton = page.getByRole('button', { name: /^Apply Now for/ });
 await expect(applyButton).toBeVisible();
 await applyButton.click();

})