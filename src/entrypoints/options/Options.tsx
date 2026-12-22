import { useEffect } from "react";
import { type Follows, unreadThreads } from "../../lib/tracking";
import { useSettings, useStored, useTheme } from "../../lib/ui";
import { Account } from "./Account";
import { Appearance } from "./Appearance";
import { Automatic } from "./Automatic";
import { Following } from "./Following";
import { Section } from "./Section";
import { Style } from "./Style";

export function Options() {
    const [settings, update] = useSettings();
    const follows = useStored<Follows>("local", "follows") ?? {};
    useTheme(settings?.theme);
    const ready = settings !== null;

    useEffect(() => {
        const id = location.hash.slice(1);
        if (ready && id) document.getElementById(id)?.scrollIntoView();
    }, [ready]);

    if (!settings) return null;
    const unread = unreadThreads(follows);
    return (
        <div className="mx-auto max-w-2xl px-6 pt-10 pb-20">
            <header className="flex items-center gap-3 pb-2">
                <img src="/icon/48.png" alt="" className="size-8" />
                <div>
                    <h1 className="text-xl font-semibold">21sum</h1>
                    <p className="text-muted-foreground">
                        {settings.provider
                            ? "Open a Reddit or Hacker News thread and the summary appears."
                            : "Connect an account, then open any Reddit or Hacker News thread."}
                    </p>
                </div>
            </header>
            <Section id="account" title="Account">
                <Account settings={settings} update={update} />
            </Section>
            <Section
                id="following"
                title="Following"
                description={
                    unread
                        ? `${unread} ${unread === 1 ? "thread has" : "threads have"} new replies.`
                        : undefined
                }
            >
                <Following follows={follows} />
            </Section>
            <Section id="summary" title="Summary">
                <Style settings={settings} update={update} />
            </Section>
            <Section id="appearance" title="Appearance">
                <Appearance settings={settings} update={update} />
            </Section>
            <Section id="automatic" title="Summarise automatically">
                <Automatic settings={settings} update={update} />
            </Section>
        </div>
    );
}
