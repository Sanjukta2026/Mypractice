import { test, expect, teamLead, superAdmin, teamLeadData } from '../../fixtures/team-lead-fixtures';
import { normalizeText } from '../../utils/Textutil';
import { waitForStableText } from '../../utils/Pageutil';

const view = teamLeadData.reportee;
const forbidden = new RegExp(view.forbidden, 'i');

test('Sync-10 | Verify Super Admin reportee view is read-only', { tag: ['@sanity', '@regression'] }, async ({ page, sidebar, teamProjects, projectsList, signInAs }) => {

    test.setTimeout(300000);

    // The projects the Team Lead leads, to compare with what the Super Admin sees for the same Team Lead
    await signInAs(teamLead);

    await sidebar.clickLink('/team/projects');
    await teamProjects.waitForLoaded();

    const ledProjects = await teamProjects.projects();

    expect(ledProjects.length).toBeGreaterThan(0);

    await signInAs(superAdmin);

    // Every button of the page that would change data (Add, Edit, Delete...) must be missing
    const changingButtons = async () => (await page.locator('main').getByRole('button').evaluateAll(buttons =>
        buttons.map(button => ((button as HTMLElement).innerText || button.getAttribute('aria-label') || '').trim())
    )).filter(name => forbidden.test(name));

    await test.step('Reportee Views group lists the project manager pages', async () => {

        await expect(sidebar.groupButton('Reportee Views')).toBeVisible();

        for (const reporteePage of view.pages) {
            await expect(sidebar.linkByPath(reporteePage.path), reporteePage.label).toBeVisible();
        }

    });

    await test.step('Projects & Allocation shows the read-only, system-wide banner', async () => {

        await sidebar.clickLink('/admin/reportee/pm/projects');
        await projectsList.waitForLoaded();

        await expect(page.getByText(`Super Admin: Project Manager Views: Projects & Allocation (${view.banner})`)).toBeVisible();

    });

    await test.step('Projects tab has no way to add, edit or delete a project', async () => {

        const columns = (await page.locator('main th').allInnerTexts()).map(normalizeText);

        expect(columns).toEqual(view.projectColumns);

        expect(await changingButtons()).toEqual([]);

        // The list is system-wide: it counts every project
        expect(await projectsList.total()).toBe((await projectsList.getProjects()).length);

        // Opening a row changes nothing: no dialog, no other page
        const url = page.url();

        await projectsList.rows.first().click();

        await expect(page.getByRole('dialog')).toHaveCount(0);
        expect(page.url()).toBe(url);

    });

    await test.step('Filtering by the Team Lead shows the projects the Team Lead leads', async () => {

        const teamLeadFilter = page.getByLabel('Filter by Team Lead');

        await expect(teamLeadFilter.locator('option').filter({ hasText: new RegExp(`^${teamLead.displayName}$`) })).toHaveCount(1);

        await teamLeadFilter.selectOption({ label: teamLead.displayName });

        await expect.poll(async () => (await projectsList.getDetails()).every(project => project.teamLead === teamLead.displayName)).toBe(true);

        const shown = await projectsList.getDetails();

        expect(shown.map(project => project.name).sort()).toEqual(ledProjects.map(project => project.name).sort());

        for (const led of ledProjects) {

            const row = shown.find(project => project.name === led.name)!;

            expect(row.status, `Status of ${led.name}`).toBe(led.status);
            expect(row.code, `Code of ${led.name}`).toBe(led.code);

            // "-" is shown for an internal project
            expect(row.client === '-' ? 'Internal' : row.client, `Client of ${led.name}`).toBe(led.client);

        }

        await teamLeadFilter.selectOption({ index: 0 });

    });

    await test.step('Allocation tab lists allocations without any edit control', async () => {

        await page.getByRole('button', { name: 'Allocation', exact: true }).click();

        await expect(page.getByText(/^\d+ allocations?$/)).toBeVisible();
        await expect(page.locator('main tbody tr').first()).toBeVisible();

        await waitForStableText(page.locator('main'));

        const columns = (await page.locator('main th').allInnerTexts()).map(normalizeText);

        expect(columns).toEqual(view.allocationColumns);

        expect(await changingButtons()).toEqual([]);

        // Only a search box and a project filter are offered
        await expect(page.locator('main input, main select, main textarea')).toHaveCount(2);

        const total = Number((await page.getByText(/^\d+ allocations?$/).innerText()).match(/^(\d+)/)![1]);

        expect(normalizeText(await page.getByText(/^Showing \d+ to \d+ of \d+ allocations$/).innerText())).toContain(`of ${total}`);

        // Filtering and searching are allowed and only narrow the list
        await page.getByLabel('Filter by project').selectOption({ index: 1 });

        await waitForStableText(page.locator('main'));

        expect(Number((await page.getByText(/^\d+ allocations?$/).innerText()).match(/^(\d+)/)![1])).toBeLessThan(total);

    });

    await test.step('EOD Reports and Project Utilization are for viewing and exporting only', async () => {

        for (const reporteePage of view.pages.slice(1)) {

            await sidebar.clickLink(reporteePage.path);

            await expect(page.locator('main h1, main h2').filter({ hasText: reporteePage.heading }).first()).toBeVisible({ timeout: 60000 });

            await waitForStableText(page.locator('main'));

            expect(await changingButtons(), reporteePage.label).toEqual([]);

            await expect(page.locator('main textarea'), `${reporteePage.label} has no text areas to write in`).toHaveCount(0);

        }

    });

    await test.step('Team Lead pages are not available to the Super Admin', async () => {

        for (const path of view.teamLeadPaths) {

            await page.goto(path);

            await expect(page, path).toHaveURL(/\/admin\/executive-dashboard$/);

        }

    });

});
