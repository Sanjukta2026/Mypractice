import {expect , test,Locator} from '@playwright/test';

test('verify the actionclass',async ({page})=>{
    page.goto('https://testautomationpractice.blogspot.com/');
  const textbox:Locator= page.locator('#name');
  await expect(textbox).toBeVisible();
  const maxlength:String|null= await textbox.getAttribute('maxlength');
   expect(maxlength).toBe('40');
   //use of textbox
   await textbox.fill('sanju');
   console.log('value of the textvalue:',await textbox.textContent());//return nothing because textcontent is used to get the text of the element but in this case we are using input box so it will return nothing
    console.log('value of the textvalue:',await textbox.inputValue());//return the value of the input box
    const enteredvalue:string=await textbox.inputValue();
    expect(enteredvalue).toBe('Sanju');
    await page.waitForTimeout(3000);
    


})

//Radio Butto


test('verify the radio button',async ({page})=>{
   await page.goto('https://testautomationpractice.blogspot.com/');
   const radiobutton:Locator=page.locator('#male');
   await expect(radiobutton).toBeVisible();
   await expect(radiobutton).toBeEnabled();
   expect (await radiobutton.isChecked()).toBe(false);
   await radiobutton.check(); //check the radio button
   expect (await radiobutton.isChecked()).toBe(true);
   await expect(radiobutton).toBeChecked();
   await page.waitForTimeout(3000);
    


})

test.only('verify the checkbox',async ({page})=>{
   await page.goto('https://testautomationpractice.blogspot.com/');
    //select one checkbox
   const checkbox:Locator=page.getByLabel('Sunday');
   //checkbox.check();
   //await expect(checkbox).toBeChecked();
  // await page.waitForTimeout(3000);
   //Select multiple checkbox
   const allday: string[] = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
   const allcheckbox: Locator[] = allday.map((day: string) => page.getByLabel(day));
   expect(allcheckbox.length).toBe(allday.length);
   expect (allcheckbox.length).toBe(7);

   for(const checkbox of allcheckbox){
    await checkbox.check();
    await expect(checkbox).toBeChecked();
   }
  //uncheck last three checkbox
   for(const checkbox of allcheckbox.slice(-3)){
    await checkbox.uncheck();
    await expect(checkbox).not.toBeChecked();
 }
 //uncheck which is already checked and check which is already unchecked
 for(const checkbox of allcheckbox){
    if(await checkbox.isChecked()){ //true
        //only if checked
        await checkbox.uncheck();
        await expect(checkbox).not.toBeChecked();
    } else{
        //only if unchecked
        await checkbox.check();
        await expect(checkbox).toBeChecked();
    }
 }
   await page.waitForTimeout(3000);

//Select random checkbox
const Index: number[]=[1,3,6];
for(const i of Index){
    allcheckbox[i].check();
    await expect(allcheckbox[i]).toBeChecked();

}
//Select the checkbox based on the label text
const weekname:String= 'Friday';
for(const label of allday){
    if(label.toLowerCase()===weekname.toLowerCase()){
        const checkbox:Locator =page.getByLabel(label);
        checkbox.check();
        await expect(checkbox).toBeChecked();

    }
}

})