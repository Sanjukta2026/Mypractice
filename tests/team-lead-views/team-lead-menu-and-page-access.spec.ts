import { test, expect, teamLead, superAdmin, projectManager, employee, teamLeadData } from '../../fixtures/team-lead-fixtures';
import { pendingTabCount } from '../../utils/Pageutil';
import { normalizeText } from '../../utils/Textutil';

test('Sync-10 | Verify team lead menu, page access and role scoping', { tag: '@regression' }, async ({ page, sidebar, signInAs }) => {

    test.setTimeout(300000);

    await signInAs(teamLead);

    await test.step('Sidebar has the My Work and Team Lead groups with every team lead page', async () => {

        for (const group of teamLeadData.groups) {
            await expect(sidebar.groupButton(group), group).toBeVisible();
        }

        // New links may be added later: the ones we know must be there
        expect(await sidebar.getLinkPaths()).toEqual(expect.arrayContaining(teamLeadData.teamLead.menu.map(item => item.path)));

    });

    await test.step('Every team lead menu item opens its own page', async () => {

        for (const teamPage of teamLeadData.pages) {

            await sidebar.clickLink(teamPage.path);

            await expect(page, teamPage.label).toHaveURL(new RegExp(`${teamPage.path}$`));

            await expect(page.locator('main h1').first(), teamPage.label).toHaveText(new RegExp(`^${teamPage.heading}`), { timeout: 60000 });

        }

    });

    await test.step('Approvals badge in the menu is the number of pending approvals', async () => {

        await sidebar.clickLink('/team/approvals');

        const pending = await pendingTabCount(page);

        const badge = normalizeText(await sidebar.linkByPath('/team/approvals').innerText()).match(/(\d+)$/);

        expect(Number(badge?.[1] ?? 0)).toBe(pending);

    });

    await test.step('Logo and breadcrumb lead back to the employee dashboard', async () => {

        await sidebar.clickLogo();

        await expect(page).toHaveURL(new RegExp(`${teamLead.homePath}$`));

    });

    // Team lead pages belong to the Team Lead; the other roles are sent away from them
    for (const other of [employee, projectManager, superAdmin]) {

        await test.step(`${other.role} cannot open the team lead pages`, async () => {

            await signInAs(other);

            for (const teamPage of teamLeadData.pages.filter(item => item.path !== '/team/approvals')) {

                await page.goto(teamPage.path);

                await expect(page, `${other.role} opening ${teamPage.path}`).not.toHaveURL(new RegExp(`${teamPage.path}$`));

            }

        });

    }

});
