import { test, expect, teamLead, teamLeadData } from '../../fixtures/team-lead-fixtures';
import { pendingTabCount } from '../../utils/Pageutil';
import { greetingPattern } from '../../utils/Textutil';

const data = teamLeadData.dashboard;
const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

test('Sync-10 | Verify team dashboard widgets', { tag: ['@sanity', '@regression'] }, async ({ page, sidebar, teamDashboard, teamUtilization, signInAs }) => {

    test.setTimeout(300000);

    await signInAs(teamLead);

    await sidebar.clickLink('/team/dashboard');
    await teamDashboard.waitForLoaded();

    const team = await teamDashboard.teamStatusRows();

    await test.step('Greeting, date, cards and sections are shown', async () => {

        await expect(teamDashboard.heading).toHaveText(greetingPattern(teamLead.displayName));
        await expect(teamDashboard.main).toContainText(data.subtitle);

        await expect(teamDashboard.dateButton).toContainText('Today');

        for (const card of data.kpiCards) {
            expect(await teamDashboard.text(), `${card} card`).toContain(card);
        }

        for (const section of data.sections) {
            expect(await teamDashboard.text(), `${section} section`).toContain(section);
        }

        expect(team.length, 'The team has members').toBeGreaterThan(0);

    });

    await test.step('Team Status lists every member with a project and a known status', async () => {

        for (const member of team) {

            expect(member.employeeId, `Employee id of ${member.name}`).toMatch(/^NF-/);
            expect(member.projects, `Project of ${member.name}`).toMatch(/ — /);
            expect(data.statuses, `Status of ${member.name}`).toContain(member.status);

        }

        expect(new Set(team.map(member => member.employeeId)).size, 'Nobody is listed twice').toBe(team.length);

    });

    await test.step('Cards, status distribution and utilization overview agree with the Team Status list', async () => {

        const submitted = await teamDashboard.submittedToday();
        const distribution = await teamDashboard.statusDistribution();
        const overview = await teamDashboard.utilizationOverview();

        const count = (status: RegExp) => team.filter(member => status.test(member.status)).length;

        expect(distribution.total).toBe(team.length);
        expect(distribution.approved).toBe(count(/^Approved$/));
        expect(distribution.pending).toBe(count(/^Pending/));
        expect(distribution.missing).toBe(count(/^Missing$/));
        expect(distribution.onLeave).toBe(count(/^On Leave$/));

        expect(distribution.approved + distribution.pending + distribution.missing + distribution.onLeave).toBe(distribution.total);

        // Submitted Today "x/y N missing"
        expect(submitted.total).toBe(team.length);
        expect(submitted.missing).toBe(distribution.missing);
        expect(submitted.submitted).toBe(distribution.approved + distribution.pending);

        expect(overview.under + overview.optimal + overview.over).toBeLessThanOrEqual(team.length);
        expect(overview.average).toBe(await teamDashboard.teamUtilization());

        expect(await teamDashboard.overAllocated()).toBe(overview.over);

    });

    await test.step('Utilization chart shows the last seven days ending today', async () => {

        const days = await teamDashboard.trendDays();

        expect(days).toHaveLength(7);
        expect(days[6]).toBe(weekdays[new Date().getDay()]);

    });

    await test.step('Review approvals button opens the pending approvals of today', async () => {

        const pending = Number((await teamDashboard.reviewApprovals.innerText()).match(/\((\d+)\)/)![1]);

        await teamDashboard.reviewApprovals.click();

        await expect(page).toHaveURL(/\/team\/approvals\?from=\d{4}-\d{2}-\d{2}&to=\d{4}-\d{2}-\d{2}$/);

        expect(await pendingTabCount(page)).toBe(pending);

    });

    await test.step('Cards open the page that explains their figure', async () => {

        for (const link of data.cardLinks) {

            await sidebar.clickLink('/team/dashboard');
            await teamDashboard.waitForLoaded();

            await teamDashboard.kpiCard(link.card).click();

            await expect(page, link.card).toHaveURL(new RegExp(`${link.path}`));

        }

    });

    await test.step('Team Status and chart links open Team Utilization with the same team', async () => {

        await sidebar.clickLink('/team/dashboard');
        await teamDashboard.waitForLoaded();

        await page.getByRole('button', { name: 'View Utilization' }).click();

        await expect(page).toHaveURL(/\/team\/utilization$/);

        await teamUtilization.waitForLoaded();

        expect((await teamUtilization.memberNames()).sort()).toEqual(team.map(member => member.name).sort());

        await sidebar.clickLink('/team/dashboard');
        await teamDashboard.waitForLoaded();

        await page.getByRole('button', { name: 'View full report' }).click();

        await expect(page).toHaveURL(/\/team\/utilization$/);

    });

    await test.step('Yesterday can be chosen and the team stays the same', async () => {

        await sidebar.clickLink('/team/dashboard');
        await teamDashboard.waitForLoaded();

        await teamDashboard.chooseDate('Yesterday');

        await expect(teamDashboard.dateButton).toContainText('Yesterday');

        await teamDashboard.waitForLoaded();

        // The team is drawn again for the other day: it is read until it is the same team
        await expect.poll(async () => (await teamDashboard.teamStatusRows()).map(member => member.name).sort(), { message: 'The team stays the same' })
            .toEqual(team.map(member => member.name).sort());

        const distribution = await teamDashboard.statusDistribution();

        expect(distribution.approved + distribution.pending + distribution.missing + distribution.onLeave).toBeLessThanOrEqual(distribution.total);

        await teamDashboard.chooseDate('Today');

        await expect(teamDashboard.dateButton).toContainText('Today');

    });

});
