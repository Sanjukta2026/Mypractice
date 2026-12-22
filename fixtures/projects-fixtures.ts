import { test as base, expect, navigationData } from './navigation-fixtures';
import { ProjectsAllocationPage } from '../pages/Projectsallocationpage';
import { StatusReportPocPage } from '../pages/Statusreportpocpage';
import projectsData from '../test-data/projectsdata.json';

type ProjectsFixtures = {
    projectsPage: ProjectsAllocationPage;
    pocPage: StatusReportPocPage;
};

export const test = base.extend<ProjectsFixtures>({

    projectsPage: async ({ page }, use) => {
        await use(new ProjectsAllocationPage(page));
    },

    pocPage: async ({ page }, use) => {
        await use(new StatusReportPocPage(page));
    },
});

export const admin = navigationData.roles.find(role => role.role === 'Admin')!;

export { expect, navigationData, projectsData };
