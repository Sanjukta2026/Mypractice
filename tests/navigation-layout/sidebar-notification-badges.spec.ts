
import { test, expect, navigationData } from '../../fixtures/navigation-fixtures';

// Counts come from live data, so we only check that a number is shown, not which number.
test('Sync-2 | Verify sidebar notification badges', async ({ sidebar, topBar, signInAs }) => {

    // Signs in as 4 roles, so it needs more than the default 30s
    test.setTimeout(120000);

    for (const role of navigationData.roles) {

        await test.step(`${role.role}: bell and sidebar badges`, async () => {

            await signInAs(role);

            // Bell shows the unread count, for example "Notifications, 6 unread"
            await expect.soft(topBar.notificationsButton).toHaveAccessibleName(/^Notifications, \d+ unread$/);

            // Menu items that carry a count badge for this role
            for (const path of role.sidebarBadgePaths) {

                await expect.soft(sidebar.linkByPath(path)).toContainText(/\d+/);

            }

        });

    }

});
