import { ReadableStream } from 'node:stream/web';
import { TextDecoder, TextEncoder } from 'node:util';
import { parseChatStreamEvents, readChatStreamEvents } from './parseChatStreamEvents';

test('skips malformed chat events without logging their content', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
        const events = [...parseChatStreamEvents([
            'data: private-marker', '', ': heartbeat', 'data: {"text":"Next answer"}', '', 'data: [DONE]', ''
        ])];
        expect(events).toEqual([{ text: 'Next answer' }]);
        expect(warn.mock.calls).toEqual([['Invalid chat stream event.']]);
    } finally {
        warn.mockRestore();
    }
});

test.each([
    ['data: [DONE]', false],
    ['event: error', true]
])('cancels the open stream and releases its reader on %s', async (frame, failed) => {
    global.TextDecoder = TextDecoder;
    const cancel = jest.fn();
    const stream = new ReadableStream({
        start(controller) {
            controller.enqueue(new TextEncoder().encode(frame + '\n\n'));
        },
        cancel
    });
    const events = readChatStreamEvents(stream.getReader());
    if (failed) await expect(events.next()).rejects.toThrow('Response failed');
    else await expect(events.next()).resolves.toMatchObject({ done: true });
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(stream.locked).toBe(false);
});
