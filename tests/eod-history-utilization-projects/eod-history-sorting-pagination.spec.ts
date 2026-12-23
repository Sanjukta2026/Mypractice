
import { test, expect, navigationData } from '../../fixtures/eod-history-fixtures';

const employee = navigationData.roles.find(role => role.role === 'Employee')!;

test('Sync-6 | Verify EOD history sorting and pagination', { tag: '@regression' }, async ({ sidebar, eodHistory, signInAs }) => {

    test.setTimeout(120000);

    await signInAs(employee);

    await sidebar.clickLink('/eod/history');
    await eodHistory.waitForLoaded();

    await test.step('Date sort switches between newest first and oldest first', async () => {

        await expect(eodHistory.sortButton).toHaveAttribute('aria-label', /newest first/);

        await eodHistory.sortButton.click();

        await expect(eodHistory.sortButton).toHaveAttribute('aria-label', /oldest first/);

        await expect.poll(async () => {

            const dates = await eodHistory.rowDates();

            return dates.every((date, index) => index === 0 || dates[index - 1].getTime() <= date.getTime());

        }).toBe(true);

        await eodHistory.sortButton.click();

        await expect(eodHistory.sortButton).toHaveAttribute('aria-label', /newest first/);

        await expect.poll(async () => {

            const dates = await eodHistory.rowDates();

            return dates.every((date, index) => index === 0 || dates[index - 1].getTime() >= date.getTime());

        }).toBe(true);

    });

    await test.step('Pagination moves through the pages', async () => {

        // The page size is what the first page shows. Without a second page there is nothing to move through
        const pageSize = await eodHistory.pageSize();

        test.skip(pageSize === null, 'Not enough entries for a second page');

        const { total } = await eodHistory.getPagination();

        const pages = Math.ceil(total / pageSize!);

        await expect(eodHistory.previousPage).toBeDisabled();
        await expect(eodHistory.nextPage).toBeEnabled();

        // Next page
        await eodHistory.nextPage.click();

        await expect.poll(async () => (await eodHistory.getPagination()).from).toBe(pageSize! + 1);
        await expect(eodHistory.previousPage).toBeEnabled();

        // Go to the last page
        for (let page = 2; page < pages; page++) {

            await eodHistory.nextPage.click();

        }

        await expect.poll(async () => (await eodHistory.getPagination()).to).toBe(total);
        await expect(eodHistory.nextPage).toBeDisabled();
        await expect(eodHistory.rows).toHaveCount(total - (pages - 1) * pageSize!);

        // Back to the first page
        for (let page = 1; page < pages; page++) {

            await eodHistory.previousPage.click();

        }

        await expect.poll(async () => (await eodHistory.getPagination()).from).toBe(1);
        await expect(eodHistory.previousPage).toBeDisabled();

    });

});
