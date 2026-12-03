import {expect, test} from '@playwright/test';
test('verify the sorted dropdown',async({page})=>{
    await page.goto('https://testautomationpractice.blogspot.com/');
    const dropdown=page.locator('#animals');
    console.log(await dropdown.allTextContents());
    const dropdowntext:string[]=(await dropdown.allTextContents()).map((text=>text.trim()));
    const originaldropdowntext :string[]=[...dropdowntext];//...-spread operator
    const sorteddropdowntext:string[]=[...dropdowntext].sort();
    console.log('originaldropdowntext:',originaldropdowntext);
    console.log('sorteddropdowntext:',sorteddropdowntext);
    expect(originaldropdowntext).toEqual(sorteddropdowntext);


})