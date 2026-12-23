import { test, expect, teamLead, teamLeadData } from '../../fixtures/team-lead-fixtures';
import { dateInputFormat, firstDayOfMonth, firstDayOfPreviousMonth, lastDayOfPreviousMonth, mondayOfWeek } from '../../utils/Dateutil';
import * as fs from 'fs';

const data = teamLeadData.reports;

test('Sync-10 | Verify team reports', { tag: ['@sanity', '@regression'] }, async ({ page, sidebar, teamDashboard, teamReports, signInAs }) => {

    test.setTimeout(300000);

    await signInAs(teamLead);

    await sidebar.clickLink('/team/dashboard');
    await teamDashboard.waitForLoaded();

    const team = (await teamDashboard.teamStatusRows()).map(member => member.name).sort();

    await sidebar.clickLink('/team/reports');
    await teamReports.waitForLoaded();

    const today = new Date();

    await test.step('Title, tabs, date presets and export buttons are shown', async () => {

        await expect(teamReports.main).toContainText(data.subtitle);

        for (const tab of data.tabs) await expect(teamReports.button(tab), tab).toBeVisible();

        for (const preset of data.presets) await expect(teamReports.button(preset), preset).toBeVisible();

        for (const exportButton of data.exports) await expect(teamReports.button(exportButton), exportButton).toBeVisible();

        await expect(teamReports.button('Download all')).toBeVisible();

        // The first look is the current month up to today
        expect(await teamReports.range()).toEqual({ from: dateInputFormat(firstDayOfMonth(today)), to: dateInputFormat(today) });

        await expect(teamReports.main).toContainText(`${today.getDate()} days`);

    });

    await test.step('Summary cards add up the employees listed below them', async () => {

        const summary = await teamReports.summary();
        const members = await teamReports.members();

        expect(members.map(member => member.name).sort(), 'Reports are for the team of the Team Lead').toEqual(team);

        expect(summary.employees).toBe(members.length);
        expect(summary.entries).toBe(members.reduce((total, member) => total + member.entries, 0));
        expect(summary.hours).toBeCloseTo(members.reduce((total, member) => total + member.hours, 0), 2);

        expect(summary.average).toBeCloseTo(summary.employees ? summary.hours / summary.employees : 0, 2);

    });

    await test.step('Picking a person shows that person\'s own entries and totals', async () => {

        const members = await teamReports.members();

        for (const member of members) {

            await teamReports.main.getByText(member.name, { exact: true }).first().click();

            await expect.poll(() => teamReports.selectedPerson()).toBe(member.name);

            const totals = await teamReports.personTotals();

            expect(totals.entries, `Entries of ${member.name}`).toBe(member.entries);
            expect(totals.hours, `Hours of ${member.name}`).toBeCloseTo(member.hours, 2);
            expect(totals.days).toBeLessThanOrEqual(totals.entries);

        }

    });

    await test.step('Date presets set the range', async () => {

        await teamReports.choosePreset('This week');

        expect(await teamReports.range()).toEqual({ from: dateInputFormat(mondayOfWeek(today)), to: dateInputFormat(today) });

        const week = await teamReports.summary();

        await teamReports.choosePreset('Last month');

        expect(await teamReports.range()).toEqual({ from: dateInputFormat(firstDayOfPreviousMonth(today)), to: dateInputFormat(lastDayOfPreviousMonth(today)) });

        await teamReports.choosePreset('This month');

        expect(await teamReports.range()).toEqual({ from: dateInputFormat(firstDayOfMonth(today)), to: dateInputFormat(today) });

        // A week is part of the month
        expect(week.hours).toBeLessThanOrEqual((await teamReports.summary()).hours);

    });

    await test.step('Client, project and employee filters narrow the report and Clear filters resets them', async () => {

        const all = await teamReports.summary();

        await expect(teamReports.projectFilter).toBeDisabled();

        const clients = (await teamReports.clientFilter.locator('option').allInnerTexts()).filter(option => !/^(Select Client|All clients|W\/O Client)/.test(option));

        expect(clients.length).toBeGreaterThan(0);

        await teamReports.clientFilter.selectOption({ label: clients[0] });
        await teamReports.settle();

        await expect(teamReports.projectFilter).toBeEnabled();

        expect(await teamReports.projectFilter.locator('option').allInnerTexts()).toContain('All projects');

        expect((await teamReports.summary()).employees).toBeLessThanOrEqual(all.employees);
        expect((await teamReports.summary()).hours).toBeLessThanOrEqual(all.hours);

        await teamReports.clearFilters.click();
        await teamReports.settle();

        await expect(teamReports.clientFilter).toHaveValue('');
        expect(await teamReports.summary()).toEqual(all);

        const members = await teamReports.members();

        await teamReports.employeeSearch.fill(members[0].name.toLowerCase());
        await teamReports.settle();

        // The list is drawn again after typing: it is read until it holds only the members of that name
        const term = members[0].name.toLowerCase();

        await expect.poll(async () => {

            const found = (await teamReports.members()).map(member => member.name);

            return found.length > 0 && found.every(name => name.toLowerCase().includes(term));

        }, { message: 'Only the members matching the search are shown' }).toBe(true);

        expect((await teamReports.members()).map(member => member.name)).toContain(members[0].name);

        await teamReports.employeeSearch.fill('zzzzqq');
        await teamReports.settle();

        await expect.poll(async () => (await teamReports.members()).length, { message: 'No member matches the search' }).toBe(0);

        await teamReports.clearFilters.click();
        await teamReports.settle();

        expect(await teamReports.members()).toHaveLength(members.length);

    });

    await test.step('See the whole team lists everyone with the same figures', async () => {

        const summary = await teamReports.summary();

        await teamReports.button('See the whole team').click();
        await teamReports.settle();

        await expect(teamReports.main).toContainText('Everyone\'s EOD entries');

        const text = await teamReports.text();

        for (const name of team) expect(text, name).toContain(name);

        expect((await teamReports.summary()).hours).toBe(summary.hours);

    });

    await test.step('Missing EOD tab counts the days the team has not reported', async () => {

        await teamReports.openTab('Missing EOD');

        // The headline, the cards and the table are drawn one after the other: they are read when the tab stops changing
        await teamReports.settle();

        await expect.poll(async () => (await teamReports.missingHeadline()).employees === (await teamReports.missingCards()).gaps, { message: 'The headline and the cards agree' }).toBe(true);

        const headline = await teamReports.missingHeadline();
        const cards = await teamReports.missingCards();
        const rows = await teamReports.missingRows();

        expect(headline.employees).toBe(cards.gaps);
        expect(headline.days).toBe(cards.days);

        expect(rows).toHaveLength(headline.employees);

        const missingDays = rows.reduce((total, row) => total + Number(row.missing.match(/^(\d+)\//)![1]), 0);

        expect(missingDays).toBe(headline.days);

        // Everybody counts the same working days of the range
        expect(new Set(rows.map(row => row.missing.match(/\/(\d+) /)![1])).size).toBe(1);

        expect(cards.atRisk + cards.missing).toBe(cards.gaps);

        expect(rows.map(row => row.name).sort().every(name => team.includes(name))).toBe(true);

        for (const row of rows) {
            expect(Number(row.missing.match(/\((\d+)%\)/)![1]), `Percent of ${row.name}`).toBe(Math.round(Number(row.missing.match(/^(\d+)\//)![1]) / Number(row.missing.match(/\/(\d+) /)![1]) * 100));
        }

        await expect(teamReports.button('Send reminder to everyone')).toBeVisible();

    });

    await test.step('Download all exports the whole team in the chosen format', async () => {

        await teamReports.openTab('EOD by employee');

        // Excel, PDF and CSV choose the format, Download all makes the file
        const extensions: Record<string, string> = { Excel: 'xlsx', PDF: 'pdf', CSV: 'csv' };

        for (const format of data.exports) {

            await teamReports.button(format).click();

            const [download] = await Promise.all([
                page.waitForEvent('download'),
                teamReports.button('Download all').click()
            ]);

            expect(download.suggestedFilename(), format).toMatch(new RegExp(`\\.${extensions[format]}$`, 'i'));

            if (format === 'CSV') {

                const content = fs.readFileSync((await download.path()), 'utf8');

                for (const name of team) expect(content, name).toContain(name);

            }

        }

    });

    await test.step('One person or a selection of people can be downloaded', async () => {

        await teamReports.button('CSV').click();

        const members = await teamReports.members();

        // The Download button of the picked person
        await teamReports.main.getByText(members[0].name, { exact: true }).first().click();

        await expect.poll(() => teamReports.selectedPerson()).toBe(members[0].name);

        const [personFile] = await Promise.all([
            page.waitForEvent('download'),
            page.getByRole('button', { name: 'Download', exact: true }).click()
        ]);

        expect(personFile.suggestedFilename()).toContain(members[0].name.replace(/ /g, '-'));

        const person = fs.readFileSync((await personFile.path()), 'utf8');

        expect(person).toContain(members[0].name);

        for (const other of members.slice(1)) expect(person, `${other.name} is not in the file of ${members[0].name}`).not.toContain(other.name);

        // Ticking a person offers to download only the ticked ones
        await teamReports.main.locator('input[type=checkbox]').last().check();

        const [selectedFile] = await Promise.all([
            page.waitForEvent('download'),
            page.getByRole('button', { name: 'Download selected' }).click()
        ]);

        const selected = fs.readFileSync((await selectedFile.path()), 'utf8');

        expect(selected).toContain(members[members.length - 1].name);

        await page.getByRole('button', { name: 'Clear', exact: true }).click();

        await expect(page.getByRole('button', { name: 'Download selected' })).toHaveCount(0);

    });

});
