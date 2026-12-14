import { test as base, expect, navigationData } from './navigation-fixtures';
import { EmployeeDashboardPage } from '../pages/Employeedashboardpage';
import { AdminDashboardPage } from '../pages/Admindashboardpage';
import { ExecutiveDashboardPage } from '../pages/Executivedashboardpage';
import { ManagerDashboardPage } from '../pages/Managerdashboardpage';
import { UserManagementPage } from '../pages/Usermanagementpage';
import { ProjectsListPage } from '../pages/Projectslistpage';
import { UnallocatedResourcesPage } from '../pages/Unallocatedresourcespage';
import { BusinessRulesPage } from '../pages/Businessrulespage';
import { EmployeeEodHistoryPage } from '../pages/Employeeeodhistorypage';
import { EmployeeProjectsPage } from '../pages/Employeeprojectspage';

type DashboardFixtures = {
    employeeDashboard: EmployeeDashboardPage;
    adminDashboard: AdminDashboardPage;
    executiveDashboard: ExecutiveDashboardPage;
    managerDashboard: ManagerDashboardPage;
    userManagement: UserManagementPage;
    projectsList: ProjectsListPage;
    unallocatedResources: UnallocatedResourcesPage;
    businessRules: BusinessRulesPage;
    eodHistory: EmployeeEodHistoryPage;
    myProjects: EmployeeProjectsPage;
};

export const test = base.extend<DashboardFixtures>({

    employeeDashboard: async ({ page }, use) => {
        await use(new EmployeeDashboardPage(page));
    },

    adminDashboard: async ({ page }, use) => {
        await use(new AdminDashboardPage(page));
    },

    executiveDashboard: async ({ page }, use) => {
        await use(new ExecutiveDashboardPage(page));
    },

    managerDashboard: async ({ page }, use) => {
        await use(new ManagerDashboardPage(page));
    },

    userManagement: async ({ page }, use) => {
        await use(new UserManagementPage(page));
    },

    projectsList: async ({ page }, use) => {
        await use(new ProjectsListPage(page));
    },

    unallocatedResources: async ({ page }, use) => {
        await use(new UnallocatedResourcesPage(page));
    },

    businessRules: async ({ page }, use) => {
        await use(new BusinessRulesPage(page));
    },

    eodHistory: async ({ page }, use) => {
        await use(new EmployeeEodHistoryPage(page));
    },

    myProjects: async ({ page }, use) => {
        await use(new EmployeeProjectsPage(page));
    },
});

export { expect, navigationData };
