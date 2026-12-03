import{test,expect,Locator} from '@playwright/test';
async function selectDate(targetyear:string,targetmonth:string,targetdate:string,page:Page,isfuture:boolean){
    while(true){
        const curentMonth=await page.locator('.ui-datepicker-month').textContent();
        const currentYear=await page.locator('.ui-datepicker-year').textContent();
        if(curentMonth===targetmonth && currentYear===targetyear){
            break;
    }
    if(isfuture){
        await page.locator('.ui-datepicker-next').click();
}
else{
        await page.locator('.ui-datepicker-prev').click();
}}}