import {expect, test ,Locator} from '@playwright/test';
test('Verify the css locator',async ({page})=>{
    await page.goto('https://demowebshop.tricentis.com/');
    const searchinput:Locator=page.locator("input#small-searchterms");
    await expect(searchinput).toBeVisible();
    await searchinput.fill("samsung");
    await page.waitForTimeout(5000);
    //tag and attribute
    await page.locator("input[type='submit']").click();

    //tag and class
        //const searchinput:Locator=page.locator("input.search-box-text");
        await page.locator("input.search-box-text[value='Search store']").fill("test");



})
