import {expect ,test ,Locator} from '@playwright/test';
test('verify the statictable',async({page})=>{
    await page.goto('https://testautomationpractice.blogspot.com/');
    const table:Locator=page.locator("table[name='BookTable']>tbody");
   await expect(table).toBeVisible();

   //Count the row in the table
  //or const rows:Locator=page.locator("table[name='BookTable']>tbody>tr");
   //locatorchaining
   const rows:Locator=table.locator('tr');
   await expect(rows).toHaveCount(7);//approach1
   const rowcount=await rows.count();
   console.log("the number of rows:",rowcount);
   expect(rowcount).toBe(7); //approach2

   //Count the number of header and column
  const colms:Locator=rows.locator('th');
   await expect(colms).toHaveCount(4);
   const colmcount=await colms.count();
   console.log("the number of column count:",colmcount);
   expect(colmcount).toBe(4);

   //Read all the data from specific row
  const secountRowShell:Locator= rows.nth(2).locator('td');
  const secoundRowText=await secountRowShell.allInnerTexts();
  console.log("The secoundrow text:",secoundRowText);
  await expect(secountRowShell).toHaveText(['Learn Java','Mukesh','Java','500']);
  console.log("read the secoundrow data:")
  for(let text of secoundRowText){
    console.log(text);
                       }
   //Read all the table data
   const allRowData=await rows.all(); //to get allrow locator-return array of locator
   for(let row of allRowData.slice(1)){ //skip the header row
    const cols=row.locator('td').allInnerTexts();
    console.log(cols);
    console.log((await cols).join('\t'));
   }
   
   //Print the book name where author name is Mukesh
   console.log("book written by Mukesh:");
   const mukeshbook:string[]=[];
   for(let row of allRowData.slice(1)){
    const cells=await row.locator('td').allInnerTexts();
    const author=cells[1];
    const book=cells[0];
    if(author === 'Mukesh'){
        console.log(`${book}\t${author}`);
        mukeshbook.push(book);
    }
   }
   expect(mukeshbook).toHaveLength(2);

   //Calculate the total price of the book
  let totalprice:number=0;
   for(let row of allRowData.slice(1)){//skip the header row so ,we are using slice
    const cells=await row.locator('td').allInnerTexts();
    const price=cells[3];
    totalprice=totalprice+parseInt(price);
   }
   console.log("Totalprice",totalprice);
   expect(totalprice).toBe(7100);

})