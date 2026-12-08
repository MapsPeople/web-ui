/** Parse complete SSE lines from the chat server, skipping malformed events. */
export function* parseChatStreamEvents(lines) {
    for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const data = line.slice(6);
        if (data === '[DONE]') continue;

        try {
            yield JSON.parse(data);
        } catch {
            // Parser errors can include the original chat content.
            console.warn('Invalid chat stream event.');
        }
    }
}
