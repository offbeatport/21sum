import { IconArrowUp, IconPlayerStopFilled } from "@tabler/icons-react";
import { Button } from "obp-ui";
import { type KeyboardEvent, useLayoutEffect, useRef, useState } from "react";

type Props = {
    placeholder: string;
    ready: boolean;
    onSend: (question: string) => void;
    onStop?: () => void;
};

const MAX_HEIGHT = 160;

function fitTo(element: HTMLTextAreaElement, text: string) {
    element.style.height = "auto";
    if (text) element.style.height = `${Math.min(element.scrollHeight, MAX_HEIGHT)}px`;
}

export function Composer({ placeholder, ready, onSend, onStop }: Props) {
    const [text, setText] = useState("");
    const field = useRef<HTMLTextAreaElement>(null);
    const question = text.trim();

    useLayoutEffect(() => {
        if (field.current) fitTo(field.current, text);
    }, [text]);

    const send = () => {
        if (!question || !ready) return;
        onSend(question);
        setText("");
        field.current?.focus();
    };

    const onKeyDown = (event: KeyboardEvent) => {
        if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
        event.preventDefault();
        send();
    };

    return (
        <div className="shrink-0 px-4 pt-2 pb-4">
            <div className="flex items-end gap-2 rounded-lg border border-input bg-input-background p-1.5 focus-within:border-ring focus-within:ring-1 focus-within:ring-ring">
                <textarea
                    ref={field}
                    rows={1}
                    value={text}
                    aria-label="Ask about this page"
                    placeholder={placeholder}
                    onChange={(event) => setText(event.target.value)}
                    onKeyDown={onKeyDown}
                    className="min-w-0 flex-1 resize-none bg-transparent px-1.5 py-1 text-base leading-5 outline-none placeholder:text-faint"
                />
                {onStop ? (
                    <Button size="icon-sm" variant="secondary" aria-label="Stop" onClick={onStop}>
                        <IconPlayerStopFilled />
                    </Button>
                ) : (
                    <Button
                        size="icon-sm"
                        variant={question ? "default" : "ghost"}
                        aria-label="Send"
                        disabled={!question || !ready}
                        onClick={send}
                    >
                        <IconArrowUp />
                    </Button>
                )}
            </div>
        </div>
    );
}
