import { useEffect, useState } from "react";
import { browser } from "wxt/browser";
import { type Settings, getSettings, parseSettings, updateSettings } from "./settings";

export function useSettings(
    optimistic = true,
): [Settings | null, (patch: Partial<Settings>) => void] {
    const [settings, setSettings] = useState<Settings | null>(null);
    useEffect(() => {
        void getSettings().then(setSettings);
        const onChange = (changes: Record<string, { newValue?: unknown }>) => {
            if (changes.settings) setSettings(parseSettings(changes.settings.newValue));
        };
        browser.storage.local.onChanged.addListener(onChange);
        return () => browser.storage.local.onChanged.removeListener(onChange);
    }, []);
    const update = (patch: Partial<Settings>) => {
        if (optimistic) setSettings((current) => current && { ...current, ...patch });
        void updateSettings(patch);
    };
    return [settings, update];
}

function copySelection(text: string): boolean {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.cssText = "position:fixed;opacity:0";
    document.body.append(area);
    area.select();
    const copied = document.execCommand("copy");
    area.remove();
    return copied;
}

export function copyText(text: string): Promise<boolean> {
    return navigator.clipboard.writeText(text).then(
        () => true,
        () => copySelection(text),
    );
}

export function useStored<T>(area: "local" | "session", key: string): T | undefined {
    const [value, setValue] = useState<T>();
    useEffect(() => {
        const store = browser.storage[area];
        void store.get(key).then((stored) => setValue(stored[key] as T | undefined));
        const onChange = (changes: Record<string, { newValue?: unknown }>) => {
            if (key in changes) setValue(changes[key]?.newValue as T | undefined);
        };
        store.onChanged.addListener(onChange);
        return () => store.onChanged.removeListener(onChange);
    }, [area, key]);
    return value;
}

export function useTheme(theme: Settings["theme"] | undefined) {
    useEffect(() => {
        if (!theme) return;
        const system = matchMedia("(prefers-color-scheme: dark)");
        const apply = () => {
            const dark = theme === "dark" || (theme === "system" && system.matches);
            document.documentElement.classList.toggle("dark", dark);
            document.documentElement.style.colorScheme = dark ? "dark" : "light";
        };
        apply();
        system.addEventListener("change", apply);
        return () => system.removeEventListener("change", apply);
    }, [theme]);
}
