import{expect,test,Locator} from '@playwright/test';
test('verify the onehrfunctionality',async({page})=>{
    await page.goto('https://nforce-one-hr-git-dev-nforce-one.vercel.app/login');
    await page.locator('#_r_0_').fill("superadmin@nforceone.com");
    await page.locator('#_r_1_').fill('ChangeMe123!');
    await page.locator('.nf-login-submit').click();
})