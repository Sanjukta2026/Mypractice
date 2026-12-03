import {expect,test , Locator} from '@playwright/test';
test('xpath axes', async ({page})=> {
await page.goto('https://www.w3schools.com/html/html_tables.asp');

//self
const selffield:Locator=page.locator("//td[text()='Germany']/self::td");
console.log( await selffield.textContent());
await expect(selffield).toHaveText('Germany');

//parents
const parentrow:Locator=page.locator("//td[text()='Germany']/parent::tr");
console.log(await parentrow.textContent());
await expect(parentrow).toContainText("Alfreds Futterkiste Maria Anders Germany");

//Child
const secrowfield:Locator=page.locator("//table[@id='customers']//tr[2]/child::td");
await expect(secrowfield).toHaveCount(3);

 //ancestor
 const table:Locator=page.locator("//td[text()='Germany']/ancestor::table");
 await expect(table).toHaveAttribute('id','customers');

//descendant
const descendantelements:Locator=page.locator("//table[@id='customers']/descendant::td");
await expect(descendantelements).toHaveCount(18);
 
//Following
const followingele:Locator=page.locator("//td[text()='Germany']/following::td[1]");
await expect(followingele).toHaveText('Centro comercial Moctezuma');

//following-sibiling
const followingsiblingele:Locator=page.locator("//td[text()='Germany']/following::td");
await expect(followingsiblingele).toHaveCount(0);
//following-sibiling2
const followingsib :Locator=page.locator("//td[text()='Maria Anders']/following::td[1]");

//Precceding
const precedingele:Locator=page.locator("//td[text()='Germany']/preceding::td[1]");
await expect(precedingele).toHaveText('Maria Anders');

//preceding-sibling
const precedingsibele:Locator=page.locator("//td[text()='Germany']/preceding-sibling::td");
await expect(precedingsibele).toHaveCount(1);
await expect(precedingsibele.nth(1)).toHaveText('Maria Anders');


})
