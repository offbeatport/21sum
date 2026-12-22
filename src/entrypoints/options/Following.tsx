import { IconX } from "@tabler/icons-react";
import { Badge, Button, SettingsGroup, SettingsRow, Switch, Tip } from "obp-ui";
import type { Settings } from "../../lib/settings";
import { type Follows, removeFollow, unreadOf } from "../../lib/tracking";
import { Block, Box } from "./Section";

function status(follow: Follows[string]): string {
    if (follow.failed) return "Could not check";
    const count = follow.count ?? 0;
    return `${count.toLocaleString()} ${count === 1 ? "comment" : "comments"}`;
}

function Threads({ follows }: { follows: Follows }) {
    const items = Object.values(follows)
        .filter((follow) => !follow.muted)
        .sort((a, b) => unreadOf(b) - unreadOf(a));
    if (!items.length) {
        return (
            <Box>
                <p className="text-muted-foreground">
                    No threads yet. Open one and press <strong>Follow</strong> in the summary.
                </p>
            </Box>
        );
    }
    return (
        <ul className="divide-y rounded-lg border bg-card">
            {items.map((follow) => {
                const unread = unreadOf(follow);
                return (
                    <li
                        key={follow.key}
                        className="flex min-h-15 items-center gap-3 py-2.5 pr-3 pl-5"
                    >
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

type Props = {
    follows: Follows;
    settings: Settings;
    update: (patch: Partial<Settings>) => void;
};

export function Following({ follows, settings, update }: Props) {
    return (
        <>
            <Block>
                <Threads follows={follows} />
            </Block>
            <Box>
                <SettingsGroup>
                    <SettingsRow
                        id="followOwn"
                        toggle
                        label="Follow my own posts"
                        description="Open your post once and it is followed from then on."
                        control={
                            <Switch
                                id="followOwn"
                                checked={settings.followOwn}
                                onCheckedChange={(followOwn) => update({ followOwn })}
                            />
                        }
                    />
                </SettingsGroup>
            </Box>
        </>
    );
}
