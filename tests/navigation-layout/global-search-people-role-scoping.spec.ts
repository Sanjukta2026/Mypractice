
import { test, expect, navigationData } from '../../fixtures/navigation-fixtures';

const { peopleQuery } = navigationData.search;

// NOTE: Today only the Admin role gets a People section in the search.
// Waiting for the developer to confirm this is intended (mainly for Super Admin).
// If it changes, update "canSearchPeople" in test-data/navigationdata.json.
test('Sync-2 | Verify global search shows people only to the allowed roles', async ({ topBar, signInAs }) => {

    // Signs in as 4 roles, so it needs more than the default 30s
    test.setTimeout(120000);

    for (const role of navigationData.roles) {

        await test.step(`${role.role}: ${role.canSearchPeople ? 'can' : 'cannot'} see people`, async () => {

            await signInAs(role);

            await topBar.search(peopleQuery.text);

            if (role.canSearchPeople) {

                await expect.soft(topBar.searchResults).toContainText('People');
                await expect.soft(topBar.searchResults).toContainText(peopleQuery.expectedEmail);

            } else {

                await expect.soft(topBar.searchResults).toContainText('No results for');
                await expect.soft(topBar.searchResults).not.toContainText(peopleQuery.expectedEmail);

            }

        });

    }

});
