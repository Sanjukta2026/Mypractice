import{expect,test,Locator} from '@playwright/test';
test('Read all the data from table',async({page})=>{
    await page.goto('https://datatables.net/examples/core/basic_init/zero_configuration.html');
    let hasmorepages=true;
    while(hasmorepages){
         const rows=await page.locator('table tbody tr').all();
    for(let row of rows) {
        console.log(await row.innerText());
    }
    await page.waitForTimeout(3000);
    const nextbutton:Locator=page.locator('button[aria-label="Next"]');
    const isdisabled=await nextbutton.getAttribute('class');
    if(isdisabled?.includes('disabled')){
        hasmorepages=false;
    }else{
        await nextbutton.click();
    }

    }
})


    test('Filter the row and check the row count',async({page})=>{
    await page.goto('https://datatables.net/examples/core/basic_init/zero_configuration.html');
    const dropdown:Locator=await page.locator('#dt-length-0');
    await dropdown.selectOption({label:'25'});
    const row=await page.locator("table tbody tr").all();
    expect(row.length).toBe(25);


   
})

test.only('Searching the data from table',async({page})=>{
    await page.goto('https://datatables.net/examples/core/basic_init/zero_configuration.html');
    const searchbox:Locator= page.locator('#dt-search-0');
    await searchbox.fill('Paul Byrd');
    await page.waitForTimeout(5000);
    const rows=await page.locator('table tbody tr').all();
    if(rows.length>=1){
        let matchfound=false;
        for(let row of rows){

            const text=await row.innerText();
            if(text.includes('Paul Byrd')){
                console.log("Record found");
                matchfound=true;
                break;
            }
        }
        expect(matchfound).toBe(true);
    }
    else{
        console.log("No row found with the text");
    }
})
