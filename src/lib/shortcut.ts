const MAC_KEYS: Record<string, string> = {
    "⌘": "Command",
    "⌥": "Option",
    "⇧": "Shift",
    "⌃": "Control",
    Alt: "Option",
    Ctrl: "Command",
    MacCtrl: "Control",
};

export function shortcutKeys(shortcut: string, mac: boolean): string[] {
    const keys = shortcut
        .replace(/[⌘⌥⇧⌃]/g, "$&+")
        .split("+")
        .filter(Boolean);
    return mac ? keys.map((key) => MAC_KEYS[key] ?? key) : keys;
}
