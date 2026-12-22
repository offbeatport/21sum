import {
    IconBell,
    IconBolt,
    IconFileText,
    IconLayoutSidebarRight,
    IconUserCircle,
} from "@tabler/icons-react";
import { cn } from "obp-ui";
import { useEffect, useState } from "react";
import { type Follows, unreadThreads } from "../../lib/tracking";
import { useSettings, useStored, useTheme } from "../../lib/ui";
import { Account } from "./Account";
import { Appearance } from "./Appearance";
import { Automatic } from "./Automatic";
import { Following } from "./Following";
import { Pane } from "./Section";
import { ShortcutKeys } from "./Shortcut";
import { Style } from "./Style";
import { Welcome } from "./Welcome";

const PAGES = [
    { id: "account", label: "Account", Icon: IconUserCircle },
    { id: "summary", label: "Summary", Icon: IconFileText },
    { id: "appearance", label: "Appearance", Icon: IconLayoutSidebarRight },
    { id: "automatic", label: "When to run", Icon: IconBolt },
    { id: "following", label: "Following", Icon: IconBell },
] as const;

type PageId = (typeof PAGES)[number]["id"];

const currentPage = (): PageId =>
    PAGES.find(({ id }) => id === location.hash.slice(1))?.id ?? "account";

function usePage(): PageId {
    const [page, setPage] = useState(currentPage);
    useEffect(() => {
        const onChange = () => {
            setPage(currentPage());
            scrollTo(0, 0);
        };
        addEventListener("hashchange", onChange);
        return () => removeEventListener("hashchange", onChange);
    }, []);
    return page;
}

function Menu({ page, unread }: { page: PageId; unread: number }) {
    return (
        <nav aria-label="Settings" className="flex gap-0.5 overflow-x-auto md:flex-col">
            {PAGES.map(({ id, label, Icon }) => (
                <a
                    key={id}
                    href={`#${id}`}
                    aria-current={page === id ? "page" : undefined}
                    className={cn(
                        "flex h-8 shrink-0 items-center gap-2.5 rounded-md px-2.5 font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        page === id
                            ? "bg-accent text-accent-foreground"
                            : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                    )}
                >
                    <Icon aria-hidden="true" className="size-4 shrink-0" />
                    {label}
                    {id === "following" && unread > 0 && (
                        <span className="ml-auto pl-2 text-sm text-primary tabular-nums">
                            {unread}
                        </span>
                    )}
                </a>
            ))}
        </nav>
    );
}

export function Options() {
    const [settings, update] = useSettings();
    const follows = useStored<Follows>("local", "follows") ?? {};
    const page = usePage();
    useTheme(settings?.theme);

    if (!settings) return null;
    const props = { settings, update };
    return (
        <div className="mx-auto flex max-w-4xl flex-col gap-6 px-6 pt-8 pb-20 md:flex-row md:gap-12 md:pt-14">
            <aside className="shrink-0 md:sticky md:top-14 md:w-44 md:self-start">
                <div className="mb-5 flex items-center gap-2.5 px-2.5">
                    <img src="/icon/48.png" alt="" className="size-6" />
                    <span className="text-lg font-semibold">21sum</span>
                </div>
                <Menu page={page} unread={unreadThreads(follows)} />
            </aside>
            <main className="min-w-0 flex-1">
                {page === "account" && (
                    <Pane
                        title="Account"
                        description={
                            settings.provider ? (
                                <>
                                    You're set. Click 21sum in the toolbar on any page, or press{" "}
                                    <ShortcutKeys fallback="a shortcut you choose" />
                                </>
                            ) : (
                                "Summaries run on your own AI account. Connect one to start."
                            )
                        }
                    >
                        <Account {...props} />
                    </Pane>
                )}
                {page === "summary" && (
                    <Pane title="Summary" description="What you get when a page is summarised.">
                        <Style {...props} />
                    </Pane>
                )}
                {page === "appearance" && (
                    <Pane title="Appearance" description="Where the summary sits and how it reads.">
                        <Appearance {...props} />
                    </Pane>
                )}
                {page === "automatic" && (
                    <Pane
                        title="When to run"
                        description="21sum opens when you ask. It can also open by itself on sites you pick."
                    >
                        <Automatic {...props} />
                    </Pane>
                )}
                {page === "following" && (
                    <Pane
                        title="Following"
                        description="The toolbar icon shows a badge when these threads get new replies. Checking uses no tokens."
                    >
                        <Following follows={follows} {...props} />
                    </Pane>
                )}
            </main>
            <Welcome {...props} />
        </div>
    );
}
