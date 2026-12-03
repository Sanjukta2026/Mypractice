import{expect,test,Locator} from '@playwright/test';
test('verify the dropdown',async({page})=>{
    await page.goto('https://testautomationpractice.blogspot.com/');
    //select the dropdown approach1
    await page.locator('#country').selectOption('India');
    //Selectby using value attribute
    await page.locator('#country').selectOption({value:'India'});
    //Select by using label attribute
    await page.locator('#country').selectOption({label:'India'});
    //Select by using index attribute
    await page.locator('country').selectOption({index:3});
    //count the number of option in the dropdown
    const dropdown:Locator= page.locator('#country>option');
    await expect(dropdown).toHaveCount(10);
    //check a specific option is present in the dropdown or not
    const alloptiontext:string[]=(await dropdown.allTextContents()).map((text=>text.trim()));
    console.log('alloptiontext:',alloptiontext);
    expect(alloptiontext).toContain('Japan');
    //Printing all the option from the dropdown
    for(const option of alloptiontext){
        console.log('option:',option);
    }
    await page.waitForTimeout(3000);
})