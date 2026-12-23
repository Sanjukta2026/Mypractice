import { test as base, expect, navigationData } from './navigation-fixtures';
import type { RoleData } from './navigation-fixtures';
import { TeamDashboardPage } from '../pages/Teamdashboardpage';
import { TeamProjectsPage } from '../pages/Teamprojectspage';
import { TeamUtilizationPage } from '../pages/Teamutilizationpage';
import { TeamReportsPage } from '../pages/Teamreportspage';
import { ProjectsListPage } from '../pages/Projectslistpage';
import teamLeadData from '../test-data/teamleaddata.json';

type TeamLeadFixtures = {
    teamDashboard: TeamDashboardPage;
    teamProjects: TeamProjectsPage;
    teamUtilization: TeamUtilizationPage;
    teamReports: TeamReportsPage;
    projectsList: ProjectsListPage;
};

export const test = base.extend<TeamLeadFixtures>({

    teamDashboard: async ({ page }, use) => {
        await use(new TeamDashboardPage(page));
    },

    teamProjects: async ({ page }, use) => {
        await use(new TeamProjectsPage(page));
    },

    teamUtilization: async ({ page }, use) => {
        await use(new TeamUtilizationPage(page));
    },

    teamReports: async ({ page }, use) => {
        await use(new TeamReportsPage(page));
    },

    projectsList: async ({ page }, use) => {
        await use(new ProjectsListPage(page));
    },
});

// The Team Lead is an Employee account that leads projects, so it is not part of navigationdata.json
export const teamLead: RoleData = teamLeadData.teamLead;

export const superAdmin = navigationData.roles.find(role => role.role === 'Super Admin')!;
export const projectManager = navigationData.roles.find(role => role.role === 'Project Manager')!;
export const employee = navigationData.roles.find(role => role.role === 'Employee')!;

export { expect, navigationData, teamLeadData };
