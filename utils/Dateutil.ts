
// Date helpers that format dates the same way the app shows them

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const twoDigits = (number: number) => String(number).padStart(2, '0');

// December 2026
export const monthYear = (date: Date) => `${MONTHS[date.getMonth()]} ${date.getFullYear()}`;

// 06 Dec
export const dayMonth = (date: Date) => `${twoDigits(date.getDate())} ${SHORT_MONTHS[date.getMonth()]}`;

// 06 Dec 2026
export const dayMonthYear = (date: Date) => `${dayMonth(date)} ${date.getFullYear()}`;

// 06-12-2026
export const dateInputFormat = (date: Date) => `${twoDigits(date.getDate())}-${twoDigits(date.getMonth() + 1)}-${date.getFullYear()}`;

// Tue 8 Dec
export const dayLabel = (date: Date) => `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][date.getDay()]} ${date.getDate()} ${SHORT_MONTHS[date.getMonth()]}`;

export const addDays = (date: Date, days: number) => {

    const result = new Date(date);

    result.setDate(result.getDate() + days);

    return result;

};

export const firstDayOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1);

export const firstDayOfPreviousMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth() - 1, 1);

export const lastDayOfPreviousMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 0);

// Weeks start on Monday. The result is the start of that day: dates of the app have no time, so a range that starts with the time of day of `date`
// would leave out the entries of its own first day
export const mondayOfWeek = (date: Date) => {

    const monday = addDays(date, -((date.getDay() + 6) % 7));

    return new Date(monday.getFullYear(), monday.getMonth(), monday.getDate());

};

// "13-12-2026" -> Date
export const parseDateInput = (text: string) => {

    const [day, month, year] = text.split('-').map(Number);

    return new Date(year, month - 1, day);

};

// yyyy-mm-dd of the local day, the form the app uses in addresses and date fields
export const isoDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
