export async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
    const reader = body
        .pipeThrough(new TextDecoderStream() as never)
        .getReader() as ReadableStreamDefaultReader<string>;
    let buffer = "";
    try {
        while (true) {
            const { value, done } = await reader.read();
            buffer += (value ?? "").replace(/\r/g, "");
            if (done) buffer += "\n\n";
            let end = buffer.indexOf("\n\n");
            while (end >= 0) {
                const data = buffer
                    .slice(0, end)
                    .split("\n")
                    .filter((line) => line.startsWith("data:"))
                    .map((line) => line.slice(5).trimStart())
                    .join("\n");
                buffer = buffer.slice(end + 2);
                if (data && data !== "[DONE]") yield data;
                end = buffer.indexOf("\n\n");
            }
            if (done) return;
        }
    } finally {
        await reader.cancel().catch(() => undefined);
    }
}
