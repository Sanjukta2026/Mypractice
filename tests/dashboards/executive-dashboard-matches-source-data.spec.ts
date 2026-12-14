import { test, expect, navigationData } from '../../fixtures/dashboard-fixtures';

const superAdmin = navigationData.roles.find(role => role.role === 'Super Admin')!;
const admin = navigationData.roles.find(role => role.role === 'Admin')!;

test('Sync-4 | Verify executive dashboard figures match the project, user and allocation data', { tag: '@sanity' }, async ({ page, sidebar, executiveDashboard, projectsList, unallocatedResources, adminDashboard, signInAs }) => {

    test.setTimeout(180000);

    await signInAs(superAdmin);
    await executiveDashboard.waitForLoaded();

    // Numbers shown on the executive dashboard
    const portfolio = await executiveDashboard.getPortfolio();
    const roleCounts = await executiveDashboard.getRoleCounts();
    const activeInactive = await executiveDashboard.getActiveInactive();
    const unallocatedKpi = await executiveDashboard.kpiNumber('Unallocated Resources');

    await test.step('Project portfolio matches the project list', async () => {

        await sidebar.clickLink('/admin/reportee/pm/projects');
        await projectsList.waitForLoaded();

        const projects = await projectsList.getProjects();

        expect(await projectsList.total()).toBe(portfolio.Total);
        expect(projects).toHaveLength(portfolio.Total);

        // Each status in the portfolio equals the number of projects with that status
        for (const status of ['Active', 'On Hold', 'Completed', 'Inactive']) {
            expect(projects.filter(project => project.status === status), `${status} projects`).toHaveLength(portfolio[status]);
        }

    });

    await test.step('Unallocated Resources card matches the unallocated employees list', async () => {

        await sidebar.clickLink(superAdmin.homePath);
        await executiveDashboard.waitForLoaded();

        await executiveDashboard.kpiCard('Unallocated Resources').click();

        await expect(page).toHaveURL(/\/admin\/unallocated-resources/);
        await unallocatedResources.waitForLoaded();

        expect(await unallocatedResources.total()).toBe(unallocatedKpi);

        // One row for every employee that is counted
        await expect(unallocatedResources.rows).toHaveCount(unallocatedKpi);

    });

    await test.step('Workforce numbers match what the Admin sees for the same users', async () => {

        await signInAs(admin);
        await adminDashboard.waitForLoaded();

        const total = await adminDashboard.kpiValue('Total Users');
        const active = await adminDashboard.kpiValue('Active Users');
        const inactive = await adminDashboard.kpiValue('Inactive Users');

        expect(activeInactive).toEqual({ total, active, inactive });

        await adminDashboard.selectGroup('Role');

        expect((await adminDashboard.getBreakdownByName()).byName).toEqual(roleCounts);

    });

});
