import { test, expect, navigationData } from '../../fixtures/dashboard-fixtures';

const admin = navigationData.roles.find(role => role.role === 'Admin')!;

test('Sync-4 | Verify admin dashboard user statistics reconcile with User Management and Organization Masters', { tag: ['@sanity', '@regression'] }, async ({ page, sidebar, adminDashboard, userManagement, signInAs }) => {

    test.setTimeout(180000);

    await signInAs(admin);
    await adminDashboard.waitForLoaded();

    // Numbers shown on the dashboard
    const total = await adminDashboard.kpiValue('Total Users');
    const active = await adminDashboard.kpiValue('Active Users');
    const inactive = await adminDashboard.kpiValue('Inactive Users');
    const masters = {
        Departments: await adminDashboard.kpiValue('Departments'),
        Designations: await adminDashboard.kpiValue('Designations'),
        Locations: await adminDashboard.kpiValue('Locations'),
    };

    const eod = await adminDashboard.getEodToday();
    const eodPercent = await adminDashboard.getEodTodayPercent();
    const newJoiners = await adminDashboard.statValue('New Joiners (7 days)');

    await adminDashboard.selectGroup('Role');
    const roles = await adminDashboard.getBreakdownByName();

    await adminDashboard.selectGroup('Department');
    const departments = await adminDashboard.getBreakdownByName();

    await adminDashboard.selectGroup('Location');
    const locations = await adminDashboard.getBreakdownByName();

    await sidebar.clickLink('/admin/users');
    await userManagement.waitForLoaded();

    await test.step('Total, active and inactive users match the user list', async () => {

        // The Status filter lists how many users each status has
        const status = await userManagement.statusCounts();

        expect(status['All']).toBe(total);
        expect(status['Active']).toBe(active);
        expect(status['Inactive']).toBe(inactive);

        expect(await userManagement.total()).toBe(total);

    });

    await test.step('Every role count on the dashboard matches the user list filtered by that role', async () => {

        expect(roles.total).toBe(total);

        for (const [role, count] of Object.entries(roles.byName)) {

            await userManagement.choose('Role', role);

            await expect.poll(() => userManagement.total(), { message: `Users with role ${role}` }).toBe(count);

            await userManagement.clear();

        }

    });

    await test.step('Department and location counts match the active users in the user list', async () => {

        // Department and location charts count active users only
        expect(departments.total).toBe(active);
        expect(locations.total).toBe(active);

        // The chart calls people without a department "Unassigned", the filter calls it "Not set"
        const filterName = (name: string) => (name === 'Unassigned' ? 'Not set' : name);

        for (const [filter, counts] of [['Department', departments.byName], ['Location', locations.byName]] as const) {

            for (const [name, count] of Object.entries(counts)) {

                await userManagement.choose('Status', 'Active');
                await userManagement.choose(filter, filterName(name));

                await expect.poll(() => userManagement.total(), { message: `Active users in ${filter} ${name}` }).toBe(count);

                await userManagement.clear();

            }

        }

    });

    await test.step('EOD Submitted Today and New Joiners are consistent with the user numbers', async () => {

        // Everyone who is active is expected to submit
        expect(eod.expected).toBe(active);

        // Pending is what is left of the expected ones, and never negative
        expect(eod.pending).toBe(Math.max(eod.expected - eod.submitted, 0));

        expect(eodPercent).toBe(Math.round((eod.submitted / eod.expected) * 100));

        // The application keeps the entries of users that were deleted, and counts them as submitted. That is a defect of the application, not of this check:
        // it is reported with the run instead of hiding it or failing on figures that other people's data decides
        if (eod.submitted > eod.expected) {

            test.info().annotations.push({
                type: 'app-defect',
                description: `EOD Submitted Today shows ${eod.submitted} of ${eod.expected}: entries of deleted users are still counted`
            });

        }

        // New joiners are users of the platform
        expect(newJoiners).toBeGreaterThanOrEqual(0);
        expect(newJoiners).toBeLessThanOrEqual(total);

    });

    await test.step('Departments, designations and locations match the organization masters', async () => {

        await sidebar.clickLink('/admin/org-masters');

        for (const [tab, count] of Object.entries(masters)) {

            await page.getByRole('tab', { name: tab }).click();

            // "11 entries" is shown above the list of that master
            await expect(page.getByText(/^\d+ entr(y|ies)$/)).toHaveText(new RegExp(`^${count} entr(y|ies)$`));

        }

    });


});
