import { test, expect, navigationData } from '../../fixtures/dashboard-fixtures';

const admin = navigationData.roles.find(role => role.role === 'Admin')!;

test('Sync-4 | Verify admin dashboard KPI cards open the right modules', { tag: '@regression' }, async ({ page, sidebar, adminDashboard, signInAs }) => {

    test.setTimeout(180000);

    await signInAs(admin);
    await adminDashboard.waitForLoaded();

    const auditEvents = await adminDashboard.kpiValue('Audit Events (24h)');

    await test.step('Audit Events card opens the audit log for the last 24 hours', async () => {

        await sidebar.clickLink(admin.homePath);
        await adminDashboard.waitForLoaded();

        await adminDashboard.kpiCard('Audit Events (24h)').click();

        await expect(page).toHaveURL(/\/admin\/audit\?from=/);

        await expect(page.getByRole('heading', { name: 'Audit Log' })).toBeVisible();

        await expect(page.locator('main')).toContainText(/Total Logs\s*\d+/, { timeout: 60000 });

        const totalLogs = Number((await page.locator('main').innerText()).replace(/\s+/g, ' ').match(/Total Logs (\d+)/)![1]);

        // The log of the last 24 hours cannot have fewer events than the card counts
        expect(totalLogs).toBeGreaterThanOrEqual(auditEvents);

    });

    const cards: { label: string; url: RegExp }[] = [
        { label: 'Total Users', url: /\/admin\/users$/ },
        { label: 'Active Users', url: /\/admin\/users$/ },
        { label: 'Inactive Users', url: /\/admin\/users$/ },
        { label: 'Departments', url: /\/admin\/org-masters$/ },
        { label: 'Designations', url: /\/admin\/org-masters$/ },
        { label: 'Locations', url: /\/admin\/org-masters$/ },
    ];

    for (const card of cards) {

        await test.step(`${card.label} card opens its page`, async () => {

            await page.goto(admin.homePath);
            await adminDashboard.waitForLoaded();

            await adminDashboard.kpiCard(card.label).click();

            await expect(page).toHaveURL(card.url);

        });

    }

});

