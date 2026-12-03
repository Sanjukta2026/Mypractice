import{expect,test ,Locator} from '@playwright/test';
test('verify the duplicated dropdown',async({page})=>{
    await page.goto('https://testautomationpractice.blogspot.com/');
    const dropdown:Locator=page.locator('#colors>option');//having duplicate
    const optiontext:string[]=(await dropdown.allTextContents()).map((text=>text.trim()));
    const  myset=new Set<string>();//set to store the unique value
    const duplicates:string[]=[]//array to storethe duplicate value

    for(const option of optiontext){
        if(myset.has(option)){
            duplicates.push(option);
        }else{
            myset.add(option);
        }
        }
        console.log('duplicates:',duplicates);
        expect(duplicates.length).toBeGreaterThan(0);
    

})