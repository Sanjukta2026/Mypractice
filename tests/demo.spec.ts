import {test ,expect, Locator} from 'playwright/test';

test('verify the tittle',async({page})=>{
    await page.goto('https://demowebshop.tricentis.com/');
    const products:Locator=page.locator("//h2/a[contains(@href,'computer')]");
    const productcount:number=await products.count();
    console.log('No of product related to computer:',productcount);
    expect(productcount).toBeGreaterThan(0);
    
    console.log('First computer product name:',await products.first().textContent());
    console.log('last computer product name:',await products.last().textContent());
    console.log('nth computer product name:',await products.nth(3).textContent());

    let allproductnames: string[]= await products.allTextContents();
    for(let pt of allproductnames){
        console.log('All computer product names',pt);
    }
   
    //Starts with:
    const buildproducts:Locator=page.locator('//h2/a[starts-with(@href,"/build")]');
    const count=await buildproducts.count();
    expect(count).toBeGreaterThan(0);

    //last
    const lastproduct:Locator=page.locator('//div[@class="column follow-us"]//li[last()]');
   await expect (lastproduct).toBeVisible();
   


   // await page.goto('https://adactinhotelapp.com/');
    //await page.locator('#username').fill('sanju');
   // await page.locator('#password').fill('test@1234');
   // await page.getByRole('button',{name:'login'}).click();

})
