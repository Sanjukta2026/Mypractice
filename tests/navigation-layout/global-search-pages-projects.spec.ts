
import { test, expect, navigationData } from '../../fixtures/navigation-fixtures';

const superAdmin = navigationData.roles.find(role => role.role === 'Super Admin')!;
const { pageQuery, projectQuery, noResultQuery } = navigationData.search;

test('Sync-2 | Verify global search finds pages and projects', { tag: '@sanity' }, async ({ page, topBar, signInAs }) => {

    await signInAs(superAdmin);

    await test.step('Search for a page and open it', async () => {

        await topBar.search(pageQuery.text);

        await expect(topBar.searchResults).toContainText(pageQuery.expectedResult);

        await topBar.selectSearchResult(pageQuery.expectedResult);

        await expect(page).toHaveURL(new RegExp(`${pageQuery.expectedPath}$`));

    });

    await test.step('Search for a project', async () => {

        await topBar.search(projectQuery.text);

        await expect(topBar.searchResults).toContainText('Projects');
        await expect(topBar.searchResults).toContainText(projectQuery.expectedResult);

    });

    await test.step('Search with no match shows a message', async () => {

        await topBar.search(noResultQuery);

        await expect(topBar.searchResults).toContainText('No results for');

    });

});
