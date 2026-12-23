import { test, expect, admin, projectsData } from '../../fixtures/projects-fixtures';

const poc = projectsData.poc;

test('Sync-14 | Verify Remind PMs reports the reminders', { tag: '@regression' }, async ({ sidebar, pocPage, signInAs }) => {

    await signInAs(admin);

    await sidebar.clickLink(projectsData.pocPath);
    await pocPage.waitForLoaded();

    const listed = (await pocPage.coverage()).length;

    await pocPage.remindButton.click();

    // "Reminders sent: 0. Skipped: 1 (1 already reminded, 0 PM inactive)."
    const result = pocPage.page.getByText(new RegExp(poc.remindResult));

    await expect(result).toBeVisible();

    const text = await result.innerText();

    const sent = Number(text.match(/sent: (\d+)/)![1]);
    const skipped = Number(text.match(/Skipped: (\d+)/)![1]);

    // Every listed project is either reminded or skipped
    expect(sent + skipped).toBe(listed);

    // A second click does not remind the same PMs again
    await pocPage.remindButton.click();

    await expect(pocPage.page.getByText(/Reminders sent: 0\./)).toBeVisible();

});
