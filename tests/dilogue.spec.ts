import { test, expect, Locator } from '@playwright/test';
test('Simple dilogoue',async ({page})=>{
    await page.goto('https://testautomationpractice.blogspot.com/');
    //Playwrigh is autohandler the dialog
  //DILOGUE HANDLER
    page.on('dialog',(dialog)=>{
        console.log("dialog type is"+dialog.type());
        expect(dialog.type()).toBe('alert');
        console.log("dialog message is"+dialog.message());
        expect(dialog.message()).toBe('I am an alert box!');
        dialog.accept();
    });
      await page.locator('#alertBtn').click();
    await page.waitForTimeout(2000);
})
test('confirmation dialogue',async ({page})=>{
    await page.goto('https://testautomationpractice.blogspot.com/');
    //alert handler
    page.on('dialog',(dialog)=>{
        console.log('dialog type is'+dialog.type());
        expect(dialog.type()).toBe('confirm');
        console.log('dialog message is'+dialog.message());
        expect(dialog.message()).toBe('Press a button!');
        //dialog.accept();
        dialog.dismiss();
    });
    await page.locator('#confirmBtn').click();
    const text:string=await page.locator('#demo').innerText();
    console.log('text is'+text);
    expect(text).toBe('You pressed Cancel!');
    
    await page.waitForTimeout(2000);
})
test.only('prompt dialogue',async ({page})=>{
await page.goto('https://testautomationpractice.blogspot.com/');
    //alert handler
    page.on('dialog',(dialog)=>{
        console.log('dialog type is'+dialog.type());
        expect(dialog.type()).toBe('prompt');
        console.log('dialog message is'+dialog.message());
        expect(dialog.message()).toBe('Please enter your name:');
        expect(dialog.defaultValue()).toBe('Harry Potter');
        dialog.accept();
    });
    await page.locator('#promptBtn').click();
    const text:string=await page.locator('#demo').innerText();
    console.log('text is'+text);
    expect(text).toBe('You pressed OK!');
    await page.waitForTimeout(2000);
})