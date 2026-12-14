
// Small helpers for reading text from the page

export function escapeRegExp(text: string): string {

    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

}

export function normalizeText(text: string): string {

    return text.replace(/\s+/g, ' ').trim();

}

export function sumOf(numbers: number[]): number {

    return numbers.reduce((total, number) => total + number, 0);

}

// The dashboards greet by time of day: Morning, Afternoon, Evening or Night
export function greetingPattern(displayName: string): RegExp {

    return new RegExp(`^Good (Morning|Afternoon|Evening|Night), ${escapeRegExp(displayName)}!`);

}

// "Quality Assurance 7 Engineering 5" -> { 'Quality Assurance': 7, Engineering: 5 }
export function countsByName(text: string): Record<string, number> {

    const counts: Record<string, number> = {};

    for (const match of normalizeText(text).matchAll(/([A-Za-z][A-Za-z ,\-]*?) (\d+)(?= |$)/g)) {
        counts[match[1].trim()] = Number(match[2]);
    }

    return counts;

}
