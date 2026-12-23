import { test, expect, navigationData } from '../../fixtures/dashboard-fixtures';
import { dayMonth, dayMonthYear, isoDate } from '../../utils/Dateutil';

const superAdmin = navigationData.roles.find(role => role.role === 'Super Admin')!;

test('Sync-4 | Verify executive dashboard figures follow the selected date range', { tag: '@regression' }, async ({ page, executiveDashboard, signInAs }) => {

    test.setTimeout(300000);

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

    await test.step('Missing EODs can only grow when the range gets longer', async () => {

        const day = await readRange('Today');
        const week = await readRange('Last 7 days');
        const month = await readRange('Last 30 days');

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

                // A range without any working day (for example today being a holiday) expects nothing and shows 0%
                const worked = expected === 0 ? 0 : Math.round(((expected - missing) / expected) * 1000) / 10;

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

        // The figures of the range that was picked, not of any other request
        const from = isoDate(firstDay);
        const to = isoDate(today);

        await Promise.all([
            page.waitForResponse(response => response.url().includes(`/api/executive/dashboard?from=${from}&to=${to}`) && response.status() === 200),
            page.getByRole('button', { name: String(firstDay.getDate()), exact: true }).click()
        ]);

        await expect(executiveDashboard.rangeGroup)
            .toContainText(new RegExp(`${dayMonth(firstDay)}( \\d{4})? – ${dayMonthYear(today)}`));

        const custom = await readCurrentRange();

        // The custom range is shorter than the last 30 days, so it cannot have more missing EODs. The last 30 days are read again now,
        // as the figures read at the start can be older than the ones of the custom range
        // A range that was open before may be answered from what the application kept, then no request is sent: the answer is awaited only for a short time
        const answer = page.waitForResponse(response => response.url().includes('/api/executive/dashboard?') && response.status() === 200, { timeout: 5000 }).catch(() => null);

        await executiveDashboard.selectRange('Last 30 days');
        await answer;

        const last30DaysNow = await readCurrentRange();

        expect(custom.missing, 'missing EODs of the custom range are not more than those of the last 30 days').toBeLessThanOrEqual(last30DaysNow.missing);

    });

});
