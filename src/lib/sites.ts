export type Site = {
    host: string;
    name: string;
    kind: "discussion" | "article";
    page: RegExp;
};

export const REDDIT = "reddit.com";
export const HACKER_NEWS = "news.ycombinator.com";

export const SITES: Site[] = [
    {
        host: REDDIT,
        name: "Reddit",
        kind: "discussion",
        page: /^\/(?:r|user|u)\/[^/]+\/comments\/\w+/i,
    },
    { host: HACKER_NEWS, name: "Hacker News", kind: "discussion", page: /^\/item$/ },
    { host: "lobste.rs", name: "Lobsters", kind: "discussion", page: /^\/s\/\w+/ },
    {
        host: "stackoverflow.com",
        name: "Stack Overflow",
        kind: "discussion",
        page: /^\/questions\/\d+/,
    },
    {
        host: "stackexchange.com",
        name: "Stack Exchange",
        kind: "discussion",
        page: /^\/questions\/\d+/,
    },
    { host: "tildes.net", name: "Tildes", kind: "discussion", page: /^\/~[\w.]+\/[a-z0-9]+\/\w/ },
    { host: "lesswrong.com", name: "LessWrong", kind: "discussion", page: /^\/posts\/\w+/ },
    { host: "dev.to", name: "DEV", kind: "discussion", page: /^\/[\w-]+\/[\w-]+-[a-z0-9]{3,5}$/ },
    { host: "substack.com", name: "Substack", kind: "article", page: /^\/(?:home\/post\/)?p[/-]/ },
    { host: "medium.com", name: "Medium", kind: "article", page: /-[0-9a-f]{8,12}$/ },
    {
        host: "wikipedia.org",
        name: "Wikipedia",
        kind: "article",
        page: /^\/wiki\/(?!Main_Page)[^:]+$/,
    },
    {
        host: "arstechnica.com",
        name: "Ars Technica",
        kind: "article",
        page: /\/\d{4}\/\d{2}\/[\w-]+/,
    },
    {
        host: "techcrunch.com",
        name: "TechCrunch",
        kind: "article",
        page: /^\/\d{4}\/\d{2}\/\d{2}\/./,
    },
    {
        host: "theguardian.com",
        name: "The Guardian",
        kind: "article",
        page: /\/\d{4}\/[a-z]{3}\/\d{2}\/[\w-]+/,
    },
    { host: "bbc.com", name: "BBC", kind: "article", page: /\/articles?\/\w+/ },
];

const SUGGESTED = [
    REDDIT,
    HACKER_NEWS,
    "stackoverflow.com",
    "lobste.rs",
    "substack.com",
    "wikipedia.org",
];

export const SUGGESTED_SITES = SITES.filter(({ host }) => SUGGESTED.includes(host));

export const onHost = (hostname: string, host: string) =>
    hostname === host || hostname.endsWith(`.${host}`);

export function siteOf(hostname: string): Site | undefined {
    return SITES.find(({ host }) => onHost(hostname, host));
}

export function nameSites(hosts: string[]): string {
    const names = hosts.map((host) => SITES.find((site) => site.host === host)?.name ?? host);
    if (names.length > 3) return `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
    return new Intl.ListFormat("en-GB").format(names);
}
