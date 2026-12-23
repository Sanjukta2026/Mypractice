import fs from 'node:fs';
import { execSync } from 'node:child_process';

// Run through npm (the installed allure-commandline is found there)
// npm run report:allure           builds the Allure report and opens it
// npm run report:allure:generate  builds it only
// The history of the report before (its trend and the tests that came and went) is moved into the new results, so the report keeps growing from run to run

const results = 'allure-results';
const report = 'allure-report';

if (!fs.existsSync(results)) {
    console.log(`No ${results} yet: run the tests first.`);
    process.exit(1);
}

if (fs.existsSync(`${report}/history`)) {

    fs.rmSync(`${results}/history`, { recursive: true, force: true });
    fs.cpSync(`${report}/history`, `${results}/history`, { recursive: true });

}

execSync(`allure generate ${results} --clean -o ${report}`, { stdio: 'inherit' });

if (process.argv.includes('--open')) {
    execSync(`allure open ${report}`, { stdio: 'inherit' });
}
