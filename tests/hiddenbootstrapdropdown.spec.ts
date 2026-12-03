import {expect ,test ,Locator} from '@playwright/test';
test ('verify the hiddendropdownbootstrap',async({page})=>{
    await page.goto("https://opensource-demo.orangehrmlive.com/web/index.php/auth/login");
    //login into the orangehrm
    await page.locator("input[name='username']").fill("Admin");
    await page.locator("input[name='password']").fill("admin123");
    await page.locator('.oxd-button').click();
    // click on PIM
    await page.getByText('PIM').click();
    //click on jobtittle
    await page.locator('Form i').nth(2).click();
    await page.waitForTimeout(4000);
   //capture all option from dropdown
    const opt=page.locator("div[role='option'] span");
    const countopt=await opt.count();
    //capture all option
    console.log("print all the optiontext...")
    for(let i=0;i< countopt;i++){
       console.log(await opt.nth(i).innerText());

    }
    //Select specific option
    for(let i=0;i< countopt;i++){
       const text:string=await opt.nth(i).innerText();
       if(text == 'Automation Tester'){
        await opt.nth(i).click();
        break;
       }

    }
    await page.waitForTimeout(3000);
})