import { test, expect, teamLead, teamLeadData } from '../../fixtures/team-lead-fixtures';
import { dayLabel, addDays } from '../../utils/Dateutil';
import { TeamUtilizationPage } from '../../pages/Teamutilizationpage';

const data = teamLeadData.utilization;

test('Sync-10 | Verify team utilization page', { tag: '@sanity' }, async ({ page, sidebar, teamDashboard, teamUtilization, signInAs }) => {

    test.setTimeout(300000);

    await signInAs(teamLead);

    await sidebar.clickLink('/team/dashboard');
    await teamDashboard.waitForLoaded();

    const dashboardUtilization = await teamDashboard.teamUtilization();
    const dashboardTeam = await teamDashboard.teamStatusRows();

    await sidebar.clickLink('/team/utilization');
    await teamUtilization.waitForLoaded();

    const members = await teamUtilization.members();

    await test.step('Title, date, filters and summary cards are shown', async () => {

        await expect(teamUtilization.main).toContainText('View and analyze your team\'s utilization and approved hours.');
        await expect(teamUtilization.dateButton).toHaveText(TeamUtilizationPage.dateLabel(new Date()));

        expect(await teamUtilization.statusFilter.locator('option').allInnerTexts()).toEqual(data.statusOptions);
        expect(await teamUtilization.sortSelect.locator('option').allInnerTexts()).toEqual(data.sortOptions);

        await expect(teamUtilization.search).toBeVisible();

        const text = await teamUtilization.text();

        for (const label of ['TEAM AVG UTILIZATION', 'APPROVED / AVAILABLE', 'Team Members (', 'Weekly Trend']) {
            expect(text, label).toContain(label);
        }

    });

    await test.step('Member list, summary cards and team dashboard agree', async () => {

        expect(members.length).toBeGreaterThan(0);

        expect(await teamUtilization.memberCount()).toBe(members.length);
        expect(await teamUtilization.total()).toBe(members.length);

        // Team average on this page is the team utilization card of the dashboard
        expect(await teamUtilization.teamAverage()).toBe(dashboardUtilization);

        // Approved and available hours of the card are the sum of the members
        const summary = await teamUtilization.approvedAndAvailable();

        const hours = members.map(member => member.hours?.match(/([\d.]+)h\s*\/\s*([\d.]+)h/)).filter(Boolean) as RegExpMatchArray[];

        expect(hours, 'Every member shows approved and available hours').toHaveLength(members.length);

        expect(hours.reduce((total, match) => total + parseFloat(match[1]), 0)).toBeCloseTo(summary.approved, 1);
        expect(hours.reduce((total, match) => total + parseFloat(match[2]), 0)).toBeCloseTo(summary.available, 1);

        if (summary.available > 0) {
            expect(Math.abs(await teamUtilization.teamAverage() - (summary.approved / summary.available) * 100)).toBeLessThan(1);
        }

    });

    await test.step('Each member has a utilization that fits the hours shown', async () => {

        for (const member of members) {

            const [, approved, available] = member.hours!.match(/([\d.]+)h\s*\/\s*([\d.]+)h/)!.map(Number.parseFloat);

            expect(member.project, `Project of ${member.name}`).toMatch(/ — /);

            if (available > 0) {
                expect(Math.abs(member.percent! - (approved / available) * 100), `Utilization of ${member.name}`).toBeLessThan(1);
            }

        }

    });

    await test.step('Project filter shows only the members of the chosen project', async () => {

        const projects = (await teamUtilization.projectFilter.locator('option').allInnerTexts()).filter(option => option !== 'All my projects');

        expect(projects.length).toBeGreaterThan(0);

        for (const project of projects) {

            await teamUtilization.projectFilter.selectOption({ label: project });
            await teamUtilization.settle();

            const shown = await teamUtilization.members();

            expect(shown.length, `${project} has members`).toBeGreaterThan(0);
            expect(shown.length).toBeLessThanOrEqual(members.length);
            expect(await teamUtilization.total()).toBe(shown.length);

            // The team dashboard lists the projects of every member: the filter shows exactly the members of the chosen project
            const expected = dashboardTeam.filter(member => member.projects.includes(project)).map(member => member.name).sort();

            expect(shown.map(member => member.name).sort(), `Members of ${project}`).toEqual(expected);

        }

        await teamUtilization.projectFilter.selectOption({ index: 0 });
        await teamUtilization.settle();

        expect(await teamUtilization.memberNames()).toEqual(members.map(member => member.name));

    });

    await test.step('Status filter keeps only the members with that status', async () => {

        // The status of every member as the list shows it
        const noEod = members.filter(member => member.status === 'No EOD').map(member => member.name);

        for (const option of data.statusOptions.slice(1)) {

            await teamUtilization.statusFilter.selectOption({ label: option });
            await teamUtilization.settle();

            const shown = await teamUtilization.members();

            expect(shown.length, `${option} members`).toBeLessThanOrEqual(members.length);
            expect(await teamUtilization.total(), `${option} total`).toBe(shown.length);

            if (option === 'No EOD') {
                expect(shown.map(member => member.name).sort()).toEqual(noEod.sort());
            }

        }

        await teamUtilization.statusFilter.selectOption({ index: 0 });
        await teamUtilization.settle();

        expect(await teamUtilization.memberNames()).toEqual(members.map(member => member.name));

    });

    await test.step('Members can be sorted by name and by utilization', async () => {

        await teamUtilization.sortSelect.selectOption({ label: data.sortOptions[2] });
        await teamUtilization.settle();

        const names = await teamUtilization.memberNames();

        expect(names).toEqual([...names].sort((first, second) => first.localeCompare(second)));

        await teamUtilization.sortSelect.selectOption({ label: data.sortOptions[0] });
        await teamUtilization.settle();

        const high = (await teamUtilization.members()).map(member => member.percent!);

        expect(high).toEqual([...high].sort((first, second) => second - first));

        await teamUtilization.sortSelect.selectOption({ label: data.sortOptions[1] });
        await teamUtilization.settle();

        const low = (await teamUtilization.members()).map(member => member.percent!);

        expect(low).toEqual([...low].sort((first, second) => first - second));

    });

    await test.step('Search finds a member by name', async () => {

        const first = members[0].name;

        await teamUtilization.search.fill(first.toLowerCase());
        await teamUtilization.settle();

        const found = await teamUtilization.memberNames();

        expect(found).toContain(first);
        expect(found.every(name => name.toLowerCase().includes(first.toLowerCase()))).toBe(true);

        await teamUtilization.search.fill('zzzzqq');
        await teamUtilization.settle();

        expect(await teamUtilization.members()).toHaveLength(0);

        await teamUtilization.search.fill('');
        await teamUtilization.settle();

        expect(await teamUtilization.memberNames()).toHaveLength(members.length);

    });

    await test.step('Selecting a member shows that member\'s day, hours and project details', async () => {

        for (const member of members) {

            await teamUtilization.selectMember(member.name);

            await expect.poll(async () => (await teamUtilization.details()).name).toBe(member.name);

            const details = await teamUtilization.details();
            const [, approved, available] = member.hours!.match(/([\d.]+)h\s*\/\s*([\d.]+)h/)!.map(Number.parseFloat);

            expect(details.approved, `Approved hours of ${member.name}`).toBe(approved);
            expect(details.available, `Available hours of ${member.name}`).toBe(available);
            expect(details.remaining, `Remaining hours of ${member.name}`).toBe(Math.max(available - approved, 0));
            expect(details.loggedDays).toBeLessThanOrEqual(details.workingDays);
            expect(details.role).toMatch(/\S/);

        }

    });

    await test.step('Weekly trend shows 7 or 14 days ending today', async () => {

        const range = teamUtilization.main.locator('select').filter({ has: page.locator('option', { hasText: 'Last 14 Days' }) });

        const today = dayLabel(new Date());

        await range.selectOption({ label: 'Last 7 Days' });
        await teamUtilization.settle();

        await expect.poll(async () => (await teamUtilization.trendDays()).length).toBe(7);

        const week = await teamUtilization.trendDays();

        expect(week).toHaveLength(7);
        expect(week[6]).toBe(today);

        await range.selectOption({ label: 'Last 14 Days' });
        await teamUtilization.settle();

        // The chart draws itself again after the change
        await expect.poll(async () => (await teamUtilization.trendDays()).length).toBe(14);

        const fortnight = await teamUtilization.trendDays();

        expect(fortnight).toHaveLength(14);
        expect(fortnight[13]).toBe(today);
        expect(fortnight.slice(7)).toEqual(week);

    });

    await test.step('Yesterday can be chosen and the same team is listed', async () => {

        await teamUtilization.chooseDate('Yesterday');

        await expect(teamUtilization.dateButton).toHaveText(TeamUtilizationPage.dateLabel(addDays(new Date(), -1)));

        await teamUtilization.settle();

        expect((await teamUtilization.memberNames()).sort()).toEqual(members.map(member => member.name).sort());

        await teamUtilization.chooseDate('Today');

        await expect(teamUtilization.dateButton).toHaveText(TeamUtilizationPage.dateLabel(new Date()));

    });

});
