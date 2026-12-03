import {expect ,test,Locator} from '@playwright/test';
test('verify the multiselect dropdown',async({page})=>{
    await page.goto('https://testautomationpractice.blogspot.com/');
    //select by using visibletext
    await page.locator('#colors').selectOption(['Red','Green','Blue']);
    //Select by using value attribute
    await page.locator('#colors').selectOption(['red','green','blue']);
    //select by using label attribute
    await page.locator('#colors').selectOption([{label:'Red'},{label:'Green'},{label:'Blue'}]);
    //select by using index attribue
    await page.locator('#colors').selectOption([{index:0},{index:1},{index:2}]);
    //check the number of option in the dropdown
    const dropdown:Locator=page.locator('#colors>option');
    await expect(dropdown).toHaveCount(7);
    //check a specific option present in the dropdown or not
    const alloptiontext:string[]=(await dropdown.allTextContents()).map((text=>text.trim()));
    console.log('alloptiontext:',alloptiontext);
    expect(alloptiontext).toContain('Red');
    //print the all option from the dropdown
    for(const option of alloptiontext){
        console.log('option:',option);
    }

})