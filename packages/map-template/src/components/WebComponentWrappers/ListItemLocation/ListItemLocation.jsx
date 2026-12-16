import { useEffect, useLayoutEffect, useRef } from 'react';
import { useAtomValue } from 'jotai';
import mapsIndoorsInstanceState from '../../../atoms/mapsIndoorsInstanceState';
import { useTranslation } from 'react-i18next';
import './ListItemLocation.scss';
import showExternalIDsState from '../../../atoms/showExternalIDsState';
import DirectionsArrowIcon from '../../../assets/directions-arrow.svg?react';
import PropTypes from 'prop-types';
ListItemLocation.propTypes = {
    location: PropTypes.object,
    locationClicked: PropTypes.func,
    icon: PropTypes.string,
    isHovered: PropTypes.bool,
    disableHover: PropTypes.bool,
    onRouteClick: PropTypes.func
};

/**
 * React wrapper around the custom element <mi-list-item-location>.
 *
 * @param {object} props
 * @param {object} location - MapsIndoors Location
 * @param {function} locationClicked - Function that is called when Location is clicked.
 * @param {string} icon - The icon to be shown in the list item location component.
 * @param {boolean} isHovered - Check if the location is hovered.
 * @param {boolean} disableHover - Disable hover functionality to prevent dual pins during routing.
 * @param {function} [onRouteClick] - When provided, renders a compact route button beside the
 *   list item. Invoked on click; click event is stopped from propagating so the underlying
 *   `locationClicked` handler does not also fire. Leave undefined to hide the button.
 */
function ListItemLocation({ location, locationClicked, icon, isHovered, disableHover, onRouteClick }) {
    const { t } = useTranslation();
    const elementRef = useRef();
    const hovered = useRef(false);

    const mapsIndoorsInstance = useAtomValue(mapsIndoorsInstanceState);

    const showExternalIDs = useAtomValue(showExternalIDsState);

    useLayoutEffect(() => {
        if (disableHover || location.properties.locationSettings?.selectable === false) return;
        const element = elementRef.current;
        const hover = () => {
            hovered.current = true;
            mapsIndoorsInstance.hoverLocation(location);
        };
        const unhover = () => {
            if (!hovered.current) return;
            hovered.current = false;
            mapsIndoorsInstance.unhoverLocation(location);
        };
        element.addEventListener('mouseover', hover);
        element.addEventListener('mouseout', unhover);
        return () => {
            element.removeEventListener('mouseover', hover);
            element.removeEventListener('mouseout', unhover);
            unhover();
        };
    }, [disableHover, location, mapsIndoorsInstance]);

    useEffect(() => {
        const clickHandler = customEvent => {
            hovered.current = false;
            mapsIndoorsInstance.unhoverLocation();
            locationClicked(customEvent.detail);
        };

        // Add a "non-selectable" class to the non-selectable locations.
        if (location.properties.locationSettings?.selectable === false) {
            elementRef.current.classList.add('non-selectable');
        }

        const { current } = elementRef;

        current.location = location;

        current.icon = icon ? icon : mapsIndoorsInstance.getDisplayRule(location).icon;

        current.addEventListener('locationClicked', clickHandler);

        if (isHovered) {
            elementRef.current.classList.add('hovered')
        } else {
            elementRef.current.classList.remove('hovered')
        }

        return () => {
            current.removeEventListener('locationClicked', clickHandler);
        };
    }, [location, locationClicked, isHovered, mapsIndoorsInstance, icon]);

    const handleRouteClick = (event) => {
        event.stopPropagation();
        onRouteClick?.();
    };

    return (
        <div className="list-item-location">
            <mi-list-item-location level={t('Level')} ref={elementRef} show-external-id={String(showExternalIDs)} />
            {onRouteClick && (
                <button
                    type="button"
                    className="list-item-location__route-button"
                    onClick={handleRouteClick}
                    aria-label={t('Get directions')}
                    title={t('Get directions')}
                >
                    <DirectionsArrowIcon aria-hidden="true" />
                </button>
            )}
        </div>
    );
}

export default ListItemLocation;
