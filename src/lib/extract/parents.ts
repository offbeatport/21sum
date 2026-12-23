import type { Comment } from "../types";

export type Unlinked = Omit<Comment, "parent">;

export function linkParents(items: Unlinked[]): Comment[] {
    const trail: (string | undefined)[] = [];
    return items
        .map((item) => {
            const depth = Math.max(0, item.depth);
            trail.length = depth;
            const parent = trail[depth - 1] ?? null;
            trail[depth] = item.id;
            return { ...item, depth, parent };
        })
        .filter(({ id, text }) => id && text);
}
