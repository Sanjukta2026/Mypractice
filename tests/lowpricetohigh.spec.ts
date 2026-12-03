import{test ,expect,Locator} from '@playwright/test';
test('verify the price',async({page})=>{
    await page.goto('https://bstackdemo.com/');
   const dropdown:Locator= page.locator("//select");
   //dropdown.click();
   await dropdown.selectOption({label:'Lowest to highest'});
   const alltextprice=await page.locator('b').allTextContents();
   //console.log("All the pricetext:",price);
const productprice= alltextprice.map(text=>text.trim()).filter(text=>!text.includes('$')).map(text=>Number(text));
console.log('all the product price',productprice);
const lowprice=Math.min(...productprice);
const highprice=Math.max(...productprice);

})

