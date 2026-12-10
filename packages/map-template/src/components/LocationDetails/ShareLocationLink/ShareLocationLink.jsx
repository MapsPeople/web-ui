import { useEffect, useRef, useState } from 'react';
import { useAtomValue, useSetAtom } from 'jotai';
import ClickAwayListener from 'react-click-away-listener';
import PropTypes from 'prop-types';
import { useTranslation } from 'react-i18next';
import shareLinkSelector from '../../../selectors/baseLink';
import './ShareLocationLink.scss';
import { useIsDesktop } from '../../../hooks/useIsDesktop';
import ChainLinkIcon from '../../../assets/chain-link.svg?react';
import QRCodeIcon from '../../../assets/qrcode.svg?react';
import ShareIcon from '../../../assets/share.svg?react';
import qrCodeLinkState from '../../../atoms/qrCodeLinkState';
import kioskLocationState from '../../../atoms/kioskLocationState';
import supportsUrlParametersState from '../../../atoms/supportsUrlParametersState';
import notificationMessageState from '../../../atoms/notificationMessageState';

ShareLocationLink.propTypes = {
    location: PropTypes.object.isRequired,
    buttonClassName: PropTypes.string
};

/**
 * A button to share a link to the location, either by copying a link or showing a QR code with the link.
 *
 * @param {object} props
 * @param {object} props.location - The location to share a link to.
 * @param {string} [props.buttonClassName] - The class name to apply to the share button.
 */
function ShareLocationLink({ location, buttonClassName }) {

    const { t } = useTranslation();
    const [shareMenu, setShareMenu] = useState(null);
    const manualCopyInput = useRef(null);
    const shareLink = useAtomValue(shareLinkSelector);
    const supportsUrlParameters = useAtomValue(supportsUrlParametersState);
    const kioskLocation = useAtomValue(kioskLocationState);

    const setQrCodeLink = useSetAtom(qrCodeLinkState);
    const setNotificationMessage = useSetAtom(notificationMessageState);

    const isDesktop = useIsDesktop();

    const locationShareLink = !kioskLocation && supportsUrlParameters && shareLink && location?.id
        ? shareLink + '&locationId=' + location.id
        : null;
    const shareDialogueIsOpen = Boolean(locationShareLink && shareMenu?.link === locationShareLink);
    const showManualCopy = shareDialogueIsOpen && shareMenu.manualCopy;

    useEffect(() => {
        if (showManualCopy) {
            manualCopyInput.current?.focus();
            manualCopyInput.current?.select();
        }
    }, [showManualCopy]);

    /**
     * Copy the link to the clipboard.
     */
    const copyLink = async () => {
        const menu = shareMenu;
        try {
            if (typeof navigator.clipboard?.writeText === 'function') {
                await navigator.clipboard.writeText(menu.link);
                setShareMenu(current => current === menu ? null : current);
                setNotificationMessage({ text: t('Link copied'), type: 'success', sticky: false });
                return;
            }
        } catch {
            // Embedded maps can expose the Clipboard API even when the host does not delegate clipboard-write.
        }
        setShareMenu(current => current === menu ? { ...menu, manualCopy: true } : current);
    };

    /**
     * Set the QR code link state for the QR code dialog to show up.
     */
    const showQRCode = () => {
        setQrCodeLink(locationShareLink);
        setShareMenu(null);
    };

    return locationShareLink && <div className="share-location-link">
        <button className={buttonClassName} onClick={() => setShareMenu(shareDialogueIsOpen ? null : { link: locationShareLink, manualCopy: false })}
            title={t('Share')} aria-label={t('Share')} aria-expanded={shareDialogueIsOpen}>
            <ShareIcon />
        </button>

        { /* We use the ClickAwayListener to make sure that the dialogue closes when the user clicks outside/away from it. */ }
        {shareDialogueIsOpen && <ClickAwayListener onClickAway={() => setShareMenu(null)}>
            <ul>
                <li>
                    {showManualCopy ? (
                        <label className="share-location-link__manual-copy">
                            {t('Copy the link manually')}
                            <input type="text" readOnly ref={manualCopyInput} value={locationShareLink} />
                        </label>
                    ) : (
                        <button className={buttonClassName} onClick={copyLink}>
                            <ChainLinkIcon />
                            {t('Copy link')}
                        </button>
                    )}
                </li>

                {/* Make a button to show a QR code */}
                {isDesktop && <li>
                    <button className={buttonClassName} onClick={() => showQRCode()}>
                        <QRCodeIcon />
                        {t('QR Code')}
                    </button>
                </li>}

            </ul>
        </ClickAwayListener>}
    </div>
}

export default ShareLocationLink;
