import  {expect , test ,Locator} from '@playwright/test';
test('verify the hiddendropdown',async({page})=>{
await page.goto('https://www.amazon.com/');
//click on search field and entered the text
await page.locator("input[id='twotabsearchtextbox']").fill('smart');
await page.waitForTimeout(5000);
const option:Locator=page.locator(".s-suggestion");
//count sugguestion
const optioncount:number=await option.count();
console.log("number of sugguestion :",optioncount);
//print all sugguestion
console.log("printing all auto sugguestion...")
for(let i=0;i<optioncount;i++){
    console.log(await option.nth(i).innerText());//we can use inner text and textcontent method to get the sugguestion

}
//click on the "smartphone " option
for(let i=0;i<optioncount;i++){
    const text:string = await option.nth(i).innerText();
    
    if(text.trim() === "smart tv"){
        await option.nth(i).click();
        break;
    }

}

})