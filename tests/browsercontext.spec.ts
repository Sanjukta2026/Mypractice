import {test ,expect ,Locator, chromium} from 'playwright/test';
test('use of context browser',async ({})=>{
    const browser =await chromium.launch(); //create a browser instance
    const context=await browser.newContext();//create a new browser context
    const page=await context.newPage();//create a new page in the browser context
    page.goto('https://testautomationpractice.blogspot.com/')


});
