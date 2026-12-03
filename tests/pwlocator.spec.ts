
import { test, expect, Locator } from  '@playwright/test';
test('verify the getByAltTextlocator',async({page})=>{
    await page.goto('https://www.uipath.com/resources/automation-analyst-reports/idc-report-agentic-testing-with-uipath-test-cloud?utm_source=bing&utm_medium=paid_search&utm_team=pdi&utm_team_geo=global&utm_campaign=US_Tier-1_ENG_Mix_T8_Agentic-Testing&utm_term=automation%20testing-p-c-o&utm_content=&gclid=8a0afb30b68e147e25cd915af7552750&gclsrc=3p.ds&msclkid=8a0afb30b68e147e25cd915af7552750');
    const logo:Locator=page.getByAltText(/Evolving Agentic Testing/);
    //await expect(logo).toBeVisible();
    //await logo.click();
    await expect(page.getByText("How AI-driven QA is redefining software quality.")).toBeVisible();
    await page.getByPlaceholder('Business Email').fill('sanju134@gmail.com');

}) 
