/** Parse blank-line-delimited events, returning true at the completion marker. */
export function* parseChatStreamEvents(lines) {
    let data = [];
    for (const line of lines) {
        if (line.startsWith('event:') && line.slice(6).trim() === 'error') {
            throw new Error('Response failed');
        }
        if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''));
        if (line !== '' || !data.length) continue;

        const payload = data.join('\n');
        data = [];
        if (payload.trim() === '[DONE]') return true;

        try {
            yield JSON.parse(payload);
        } catch {
            // Parser errors can include the original chat content.
            console.warn('Invalid chat stream event.');
        }
    }
}

export async function* readChatStreamEvents(reader) {
    const decoder = new TextDecoder();
    let buffer = '';
    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) throw new Error('Incomplete response');

            buffer += decoder.decode(value, { stream: true });
            const frames = buffer.split(/\r?\n\r?\n/);
            buffer = frames.pop();

            for (const frame of frames) {
                const lines = frame.split(/\r?\n/);
                lines.push('');
                if (yield* parseChatStreamEvents(lines)) return;
            }
        }
    } finally {
        // A terminal frame can arrive before the server closes the response.
        // Cleanup must not delay or replace the result of parsing that frame.
        reader.cancel().catch(() => {});
        reader.releaseLock();
    }
}
