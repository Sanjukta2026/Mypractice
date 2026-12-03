import {test, expect ,Locator,Page} from 'playwright/test';
test('use of frames', async ({page})=>{
    await page.goto('https://ui.vision/demo/webtest/frames/');
    const frames=page.frames();
    console.log('total frames are'+frames.length);
    //Aproaches 1---page.frames:
    const frame= page.frame({url:'https://ui.vision/demo/webtest/frames/frame_1.html'});
    if(frame!=null){
        await frame.locator("input[name='mytext1']").fill('Hello Frmae1');
    }else{
        console.log('frame is not found');
    }
    
})
//Aproach 2---page.frameLocator
test('use of franes',async ({page})=>{
    await page.goto('https://ui.vision/demo/webtest/frames/');
    page.frameLocator("src='frame_1.html'").locator("input[name='mytext2']").fill('Hello Frame1');

})

test.only('use of innerframes',async ({page})=>{
    await page.goto('https://ui.vision/demo/webtest/frames/');
    const frame3=page.frame({url:/\/frame_3$/});
    expect(frame3, 'frame_3 should be loaded').not.toBeNull();
    if(frame3){
   const textField=frame3.locator("input[name='mytext3']");
   await textField.fill('context');
   await expect(textField).toHaveValue('context');
   //const childframe2=frame3.childFrames();
   //console.log('inner frame is'+childframe2);
   //const radio=childframe2[0].getByLabel('i am a human');
   //await radio.check();

   //await expect(radio).toBeChecked();
    }else{
        console.log('frame is not found');
    }
    await page.waitForTimeout(2000);

})