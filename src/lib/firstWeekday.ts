// The first day of the week where the user is (0 is Sunday), or Sunday if the browser can't tell
export function getFirstWeekday(): number {
    try {
        const locale = new Intl.Locale(navigator.language) as Intl.Locale & {
            getWeekInfo?: () => { firstDay: number };
            weekInfo?: { firstDay: number };
        };
        return ((locale.getWeekInfo?.() ?? locale.weekInfo)?.firstDay ?? 0) % 7; // 7 is Sunday
    } catch {
        return 0;
    }
}
