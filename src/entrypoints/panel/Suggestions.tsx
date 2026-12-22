import { IconArrowUpRight } from "@tabler/icons-react";

const THREAD = [
    "Where do people disagree?",
    "What is the most useful advice here?",
    "What did the best-informed people say?",
];
const PAGE = ["What is the main argument?", "What are its weak points?", "Explain it simply"];

type Props = { isThread: boolean; onAsk: (question: string) => void };

export function Suggestions({ isThread, onAsk }: Props) {
    return (
        <ul aria-label="Suggested questions" className="-mx-2 mt-auto flex flex-col pt-6">
            {(isThread ? THREAD : PAGE).map((question) => (
                <li key={question}>
                    <button
                        type="button"
                        onClick={() => onAsk(question)}
                        className="group flex h-8 w-full cursor-pointer items-center justify-between gap-3 rounded-md px-2 text-left text-base text-muted-foreground outline-none hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        {question}
                        <IconArrowUpRight
                            aria-hidden="true"
                            className="size-4 shrink-0 text-faint group-hover:text-foreground"
                        />
                    </button>
                </li>
            ))}
        </ul>
    );
}
