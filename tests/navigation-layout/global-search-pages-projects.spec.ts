
import { test, expect, navigationData } from '../../fixtures/navigation-fixtures';
import { ProjectsAllocationPage } from '../../pages/Projectsallocationpage';
import projectsData from '../../test-data/projectsdata.json';

const superAdmin = navigationData.roles.find(role => role.role === 'Super Admin')!;
const { pageQuery, noResultQuery } = navigationData.search;

test('Sync-2 | Verify global search finds pages and projects', { tag: ['@sanity', '@regression'] }, async ({ page, sidebar, topBar, signInAs }) => {

    // The project searched for exists now: it is read from Projects & Allocation, which the Admin manages
    await signInAs(navigationData.roles.find(role => role.role === 'Admin')!);
    await sidebar.clickLink(projectsData.path);

    const projects = new ProjectsAllocationPage(page);

    await projects.waitForLoaded();

    const [project] = await projects.projects();

    expect(project, 'A project to search for').toBeDefined();

    await signInAs(superAdmin);

    await test.step('Search for a page and open it', async () => {

        await topBar.search(pageQuery.text);

        await expect(topBar.searchResults).toContainText(pageQuery.expectedResult);

        await topBar.selectSearchResult(pageQuery.expectedResult);

        await expect(page).toHaveURL(new RegExp(`${pageQuery.expectedPath}$`));

    });

    await test.step('Search for a project', async () => {

        await topBar.search(project.name);

        await expect(topBar.searchResults).toContainText('Projects');
        await expect(topBar.searchResults).toContainText(project.name);

    });

    await test.step('Search with no match shows a message', async () => {

        await topBar.search(noResultQuery);

        await expect(topBar.searchResults).toContainText('No results for');

    });

});
