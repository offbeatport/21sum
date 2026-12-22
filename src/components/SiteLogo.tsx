import {
    siArstechnica,
    siDevdotto,
    siLobsters,
    siMedium,
    siReddit,
    siStackexchange,
    siStackoverflow,
    siSubstack,
    siTechcrunch,
    siWikipedia,
    siYcombinator,
} from "simple-icons";

const LOGOS: Record<string, string> = {
    "reddit.com": siReddit.path,
    "news.ycombinator.com": siYcombinator.path,
    "lobste.rs": siLobsters.path,
    "stackoverflow.com": siStackoverflow.path,
    "stackexchange.com": siStackexchange.path,
    "dev.to": siDevdotto.path,
    "substack.com": siSubstack.path,
    "medium.com": siMedium.path,
    "wikipedia.org": siWikipedia.path,
    "arstechnica.com": siArstechnica.path,
    "techcrunch.com": siTechcrunch.path,
};

const LETTERS: Record<string, string> = {
    "tildes.net": "T",
    "lesswrong.com": "LW",
    "theguardian.com": "G",
    "bbc.com": "B",
};

export function SiteLogo({ host }: { host: string }) {
    const path = LOGOS[host];
    return (
        <span aria-hidden="true" className="grid w-7 shrink-0 place-items-center">
            {path ? (
                <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 fill-current">
                    <path d={path} />
                </svg>
            ) : (
                <span className="grid h-5 min-w-5 place-items-center rounded-sm bg-current px-0.5 text-sm leading-none font-bold">
                    <span className="text-card">{LETTERS[host]}</span>
                </span>
            )}
        </span>
    );
}
