import { IconX } from "@tabler/icons-react";
import { Badge, Button, Tip } from "obp-ui";
import { type Follows, removeFollow, unreadOf } from "../../lib/tracking";

function status(follow: Follows[string]): string {
    if (follow.failed) return "Could not check";
    const count = follow.count ?? 0;
    return `${count.toLocaleString()} ${count === 1 ? "comment" : "comments"}`;
}

export function Following({ follows }: { follows: Follows }) {
    const items = Object.values(follows)
        .filter((follow) => !follow.muted)
        .sort((a, b) => unreadOf(b) - unreadOf(a));
    if (!items.length) {
        return (
            <p className="text-muted-foreground">
                Nothing yet. Press the bell on a Reddit or Hacker News thread to follow it.
            </p>
        );
    }
    return (
        <ul className="divide-y border-y">
            {items.map((follow) => {
                const unread = unreadOf(follow);
                return (
                    <li key={follow.key} className="flex min-h-14 items-center gap-3 py-2">
                        <div className="min-w-0 flex-1">
                            <a
                                href={follow.url}
                                target="_blank"
                                rel="noreferrer"
                                className="block truncate font-medium underline-offset-4 hover:underline"
                            >
                                {follow.title}
                            </a>
                            <p className="text-sm text-muted-foreground tabular-nums">
                                {follow.site === "hn" ? "Hacker News" : "Reddit"} · {status(follow)}
                                {follow.own && " · Your post"}
                            </p>
                        </div>
                        {unread > 0 && <Badge variant="info">{unread} new</Badge>}
                        <Tip tip="Stop following">
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={`Stop following ${follow.title}`}
                                onClick={() => removeFollow(follow.key)}
                            >
                                <IconX />
                            </Button>
                        </Tip>
                    </li>
                );
            })}
        </ul>
    );
}
