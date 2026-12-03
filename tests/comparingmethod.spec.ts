import {expect ,test ,Locator} from '@playwright/test';
test('verify the method comparision',async({page})=>{
    await page.goto('https://demowebshop.tricentis.com/');
    //Retrive the tittle of the products
    const tittle:Locator=page.locator('.product-title');//Here Locator is interface
    const tittlecount=await tittle.count();
    for(let i=0;i<tittlecount;i++){
     const productname:string=await tittle.nth(i).innerText();
     console.log(productname);
    // console.log(await tittle.nth(2).textContent());
     

    }
    //use of allInnerText
    const prodname:string[]=await tittle.allInnerTexts();
    console.log("productname:",prodname);
    //use of allTextContent
    const prodname1:string[]=await tittle.allTextContents();
    console.log("productname:",prodname1);
    const productnametrimmed:string[]=prodname1.map(text=>text.trim());
    console.log("Trimed product name",productnametrimmed);

    //all method (It will convert locator to locator array)
    const productofalllocator:Locator[]= await tittle.all();
    console.log(productofalllocator);
    for(let produloc of productofalllocator){
        console.log(await produloc.innerText());
    }
})