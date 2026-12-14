import { test, expect, navigationData } from '../../fixtures/dashboard-fixtures';
import { dayMonth, dayMonthYear } from '../../utils/Dateutil';

const superAdmin = navigationData.roles.find(role => role.role === 'Super Admin')!;

test('Sync-4 | Verify executive dashboard figures follow the selected date range', async ({ page, executiveDashboard, signInAs }) => {

    test.setTimeout(180000);

    await signInAs(superAdmin);
    await executiveDashboard.waitForLoaded();

    const today = new Date();

    // Reads the figures once the dashboard has finished refreshing
    const readCurrentRange = async () => {

        await executiveDashboard.waitForLoaded();

        // The summary sentence and the KPI card must have caught up with the new range
        await expect.poll(async () => (await executiveDashboard.getComplianceInsight()).missing)
            .toBe(await executiveDashboard.kpiNumber('Missing EODs'));

        return {
            compliance: await executiveDashboard.kpiNumber('EOD Compliance'),
            missing: await executiveDashboard.kpiNumber('Missing EODs'),
            insight: await executiveDashboard.getComplianceInsight(),
        };

    };

    // The dashboard asks the server for the figures of the new range: wait for that answer
    const figuresArrived = () => page.waitForResponse(response =>
        response.url().includes('/api/executive/dashboard?') && response.status() === 200
    );

    const readRange = async (name: string) => {

        await Promise.all([figuresArrived(), executiveDashboard.selectRange(name)]);

        return readCurrentRange();

    };

    // Figures of the last 30 days, read once while the range is opened for the first time
    let last30Days!: Awaited<ReturnType<typeof readCurrentRange>>;

    await test.step('Missing EODs can only grow when the range gets longer', async () => {

        const day = await readRange('Today');
        const week = await readRange('Last 7 days');
        const month = await readRange('Last 30 days');

        last30Days = month;

        expect(day.missing).toBeLessThanOrEqual(week.missing);
        expect(week.missing).toBeLessThanOrEqual(month.missing);

        // A longer range expects at least as many EODs
        expect(day.insight.expected).toBeLessThanOrEqual(week.insight.expected);
        expect(week.insight.expected).toBeLessThanOrEqual(month.insight.expected);

    });

    await test.step('EOD compliance is worked out from the missing and expected EODs', async () => {

        for (const range of ['Today', 'Last 7 days', 'Last 30 days', 'This month']) {

            await executiveDashboard.selectRange(range);

            // Whatever the card shows, it has to follow from the missing and expected numbers beside it
            await expect.poll(async () => {

                const compliance = await executiveDashboard.kpiNumber('EOD Compliance');
                const { missing, expected } = await executiveDashboard.getComplianceInsight();

                const worked = Math.round(((expected - missing) / expected) * 1000) / 10;

                return compliance >= 0 && compliance <= 100 && missing <= expected && Math.abs(compliance - worked) < 0.11;

            }, { message: `${range}: (expected - missing) / expected` }).toBe(true);

        }

    });

    await test.step('A custom range shows exactly the chosen dates and cannot go into the future', async () => {

        // Pick the 7th of this month (or today, early in the month) as the first day
        const firstDay = new Date(today.getFullYear(), today.getMonth(), Math.min(7, today.getDate()));

        await executiveDashboard.selectRange('Custom');

        const fromInput = executiveDashboard.rangeGroup.getByRole('textbox', { name: 'Select date' }).first();

        await fromInput.click();

        // Days after today cannot be picked
        const lastDayOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();

        if (today.getDate() < lastDayOfMonth) {
            await expect(page.getByRole('button', { name: String(today.getDate() + 1), exact: true })).toBeDisabled();
        }

        await Promise.all([figuresArrived(), page.getByRole('button', { name: String(firstDay.getDate()), exact: true }).click()]);

        await expect(executiveDashboard.rangeGroup)
            .toContainText(new RegExp(`${dayMonth(firstDay)}( \\d{4})? – ${dayMonthYear(today)}`));

        const custom = await readCurrentRange();

        // The custom range is shorter than the last 30 days, so it cannot have more missing EODs
        expect(custom.missing).toBeLessThanOrEqual(last30Days.missing);

    });

    await test.step('Missing EODs card opens the EOD reports and the Missing EOD tab lists the gaps', async () => {

        await executiveDashboard.selectRange('This month');

        await executiveDashboard.kpiCard('Missing EODs').click();

        await expect(page).toHaveURL(/\/admin\/reportee\/pm\/eod\?tab=missing/);

        await expect(page.getByRole('heading', { name: 'EOD Reports' })).toBeVisible();

        // The Missing EOD tab lists how many employees have gaps in the selected period
        await page.getByRole('button', { name: /^Missing EOD$/ }).or(page.getByRole('tab', { name: /^Missing EOD$/ })).first().click();

        await expect(executiveDashboard.main).toContainText(/\d+ employees?\s*·\s*\d+ missing days? in range/, { timeout: 60000 });

    });

});
