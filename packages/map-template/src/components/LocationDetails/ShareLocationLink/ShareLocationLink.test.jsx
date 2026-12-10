import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { createStore, Provider, useAtomValue } from 'jotai';
import ShareLocationLink from './ShareLocationLink';
import supportsUrlParametersState from '../../../atoms/supportsUrlParametersState';
import notificationMessageState from '../../../atoms/notificationMessageState';
import apiKeyState from '../../../atoms/apiKeyState';
import kioskLocationState from '../../../atoms/kioskLocationState';
import initI18n from '../../../i18n/initialize.js';

jest.mock('../../../assets/chain-link.svg?react', () => () => null, {
    virtual: true
});
jest.mock('../../../assets/qrcode.svg?react', () => () => null, {
    virtual: true
});
jest.mock('../../../assets/share.svg?react', () => () => null, {
    virtual: true
});
jest.mock('../../../hooks/useIsDesktop', () => ({ useIsDesktop: () => true }));

function NotificationProbe() {
    const notificationMessage = useAtomValue(notificationMessageState);
    return (
        <output data-testid="notification">
            {JSON.stringify(notificationMessage)}
        </output>
    );
}

const locationUrl = `${window.location.origin}?apiKey=test-key&primaryColor=005655&searchExternalLocations=true&locationId=location-1`;

function renderShareLocationLink({ supportsUrlParameters = true, kioskLocation = null } = {}) {
    const store = createStore();
    store.set(supportsUrlParametersState, supportsUrlParameters);
    store.set(kioskLocationState, kioskLocation);
    store.set(apiKeyState, 'test-key');

    return render(
        <Provider store={store}>
            <ShareLocationLink location={{ id: 'location-1' }} />
            <NotificationProbe />
        </Provider>
    );
}

function clickCopyLink() {
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }));
}

describe('ShareLocationLink', () => {
    const originalClipboard = navigator.clipboard;
    const writeText = jest.fn();

    beforeAll(() => {
        initI18n('en');
    });

    beforeEach(() => {
        Object.defineProperty(navigator, 'clipboard', {
            value: { writeText },
            configurable: true
        });
    });

    afterEach(() => {
        writeText.mockReset();
        Object.defineProperty(navigator, 'clipboard', {
            value: originalClipboard,
            configurable: true
        });
    });

    test('shows a success notification and closes the dropdown when the link is copied', async () => {
        writeText.mockResolvedValue();
        renderShareLocationLink();

        clickCopyLink();

        await waitFor(() =>
            expect(screen.getByTestId('notification')).toHaveTextContent(
                JSON.stringify({ text: 'Link copied', type: 'success', sticky: false })
            )
        );
        expect(writeText).toHaveBeenCalledWith(locationUrl);
        expect(
            screen.queryByRole('button', { name: 'Copy link' })
        ).not.toBeInTheDocument();
    });

    test('shows and selects the same location link when the iframe clipboard permission is denied', async () => {
        writeText.mockRejectedValue(new DOMException('Clipboard access is denied', 'NotAllowedError'));
        renderShareLocationLink();

        clickCopyLink();

        const field = await screen.findByRole('textbox', { name: 'Copy the link manually' });
        expect(field).toHaveValue(locationUrl);
        expect(field).toHaveAttribute('readonly');
        expect(field).toHaveFocus();
        expect(field.selectionStart).toBe(0);
        expect(field.selectionEnd).toBe(locationUrl.length);
        expect(screen.getByTestId('notification')).not.toHaveTextContent('Link copied');
        expect(screen.getByRole('button', { name: 'QR Code' })).toBeVisible();
    });

    test('offers manual copying when the Clipboard API is unavailable', () => {
        Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
        renderShareLocationLink();

        clickCopyLink();

        expect(screen.getByRole('textbox', { name: 'Copy the link manually' })).toHaveValue(locationUrl);
    });

    test('keeps the menu closed if a pending copy is denied after dismissal', async () => {
        let deny;
        writeText.mockImplementation(() => new Promise((resolve, reject) => {
            deny = reject;
        }));
        renderShareLocationLink();
        clickCopyLink();
        fireEvent.click(screen.getByRole('button', { name: 'Share' }));
        deny(new DOMException('Clipboard access is denied', 'NotAllowedError'));

        await waitFor(() => expect(screen.getByRole('button', { name: 'Share' })).toHaveAttribute('aria-expanded', 'false'));
        expect(screen.queryByRole('textbox', { name: 'Copy the link manually' })).not.toBeInTheDocument();
    });

    test.each([
        { supportsUrlParameters: false },
        { kioskLocation: { id: 'kiosk-1' } }
    ])('keeps sharing unavailable when location links are disabled (%o)', options => {
        renderShareLocationLink(options);

        expect(screen.queryByRole('button', { name: 'Share' })).not.toBeInTheDocument();
    });
});
