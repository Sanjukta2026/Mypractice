import {expect ,test,Locator} from '@playwright/test';
test('verify the chrome cpu in the dynamictable',async({page})=>{
    await page.goto('https://practice.expandtesting.com/dynamic-table');
    const table:Locator=page.locator("table.table tbody");
    await expect(table).toBeVisible();
    //count the row from table
    const rows:Locator[]= await table.locator('tr').all();
    console.log("the row count:",(await rows).length);
    expect(rows).toHaveLength(4);
    
    //Read each row to verify the chrome presence
    let cpuload='';
     for(let row of rows){
     const processname:string=await row.locator('td').nth(0).innerText();
     if(processname=='Chrome'){
     cpuload=await row.locator("td",{hasText:'%'}).innerText();//the text which contain percentile in that row
     console.log("cpuload of chrome",cpuload)
     break;
     }
     }

     //Compare CPU value with yellow tag
     let yellowtag:string=await page.locator('#chrome-cpu').innerText();
          console.log("the yellowboxtag",yellowtag);
       if(yellowtag.includes(cpuload)){
        console.log("cpuload of chrome is equal");
       }else{
        console.log("cpuload of chrome is not equal");
       }
       expect(yellowtag).toContain(cpuload);
        await page.waitForTimeout(5000);


})