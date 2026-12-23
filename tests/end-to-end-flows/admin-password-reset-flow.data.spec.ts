import { test, expect, admin, flowsData } from '../../fixtures/flows-fixtures';

test('Sync-20 | Verify Admin Password Reset Flow', { tag: '@regression' }, async ({ page, sidebar, signInAs, signInWith, newEmployee, onboard, changePassword, userManagement }) => {

    test.setTimeout(420000);

    const employee = await newEmployee();

    // The password the employee chooses after the reset: another one than the first
    const afterReset = `${employee.password}9`;

    await test.step('The employee has an account that works', async () => {

        await onboard(employee);

    });

    let temporaryPassword = '';

    await test.step('The Admin resets the password and gets a new temporary one', async () => {

        await signInAs(admin);
        await sidebar.clickLink('/admin/users');
        await userManagement.waitForLoaded();
        await userManagement.findUser(employee.name);

        ({ temporaryPassword } = await userManagement.resetPassword(employee.name));

        expect(temporaryPassword.length, 'a temporary password is shown').toBeGreaterThanOrEqual(8);
        expect(temporaryPassword, 'it is a new password').not.toBe(employee.password);
        expect(temporaryPassword, 'it is not the first temporary password').not.toBe(employee.temporaryPassword);

        // The account is untouched otherwise
        await expect(userManagement.row(employee.name)).toContainText('Active');

    });

    await test.step('The password the employee had does not work any more', async () => {

        await signInWith(employee.email, employee.password);

        await expect(page.getByText(flowsData.login.invalid)).toBeVisible();
        await expect(page).toHaveURL(/\/login$/);

    });

    await test.step('The temporary password leads to the page that asks for a new password, not into the app', async () => {

        await signInWith(employee.email, temporaryPassword);

        await changePassword.waitForLoaded();

        await page.goto('/dashboard');

        await expect(page).toHaveURL(new RegExp(`${flowsData.changePassword.path}$`));

    });

    await test.step('The employee chooses a new password and is back in the app', async () => {

        await changePassword.set(afterReset);

        await expect(page).toHaveURL(/\/dashboard$/);

    });

    await test.step('Only the new password works', async () => {

        await signInWith(employee.email, temporaryPassword);

        await expect(page.getByText(flowsData.login.invalid)).toBeVisible();

        await signInWith(employee.email, afterReset);

        await expect(page).toHaveURL(/\/dashboard$/);

    });

});
