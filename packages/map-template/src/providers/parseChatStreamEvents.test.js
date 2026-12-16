import { parseChatStreamEvents } from './parseChatStreamEvents';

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
