import { newSpecPage, SpecPage } from '@stencil/core/testing';
import { ListItemLocation } from './list-item-location';
import { h } from '@stencil/core';
import { UnitSystem } from '../../enums/unit-system.enum';

describe('mi-list-item-location', () => {
    const locationItem = {
        properties: {
            name: 'Cabinet Room',
            categories: ['West Wing', 'East Wing'],
            floorName: 'G',
            building: 'The White House',
            type: 'Meetingroom',
            imageURL: 'https://cms.mapsindoors.com/icons/universities/meeting-room.png',
            geodesicDistance: 0
        }
    };

    it('builds', () => {
        expect(new ListItemLocation()).toBeTruthy();
    });

    it('should render distance JSX template', async (): Promise<void> => {
        locationItem.properties.geodesicDistance = 100;
        const page = await newSpecPage({
            components: [ListItemLocation],
            template: () => (
                <mi-list-item-location unit={UnitSystem.Imperial} location={locationItem}></mi-list-item-location>
            ),
            supportsShadowDom: false
        });
        expect(page.body.getElementsByClassName('distance')[0]).toBeTruthy();
    });


    describe('Converting distance to readable imperial units', () => {
        const unit = UnitSystem.Imperial;

        it('should return 0 meters as a string in feet', async (): Promise<void> => {
            locationItem.properties.geodesicDistance = 0;
            const page = await newSpecPage({
                components: [ListItemLocation],
                template: () => (
                    <mi-list-item-location unit={unit} location={locationItem}></mi-list-item-location>
                ),
                supportsShadowDom: false
            });

            const distanceDivElement = page.body.getElementsByClassName('distance')[0];
            expect(distanceDivElement).toBeTruthy();
            const distanceElement = distanceDivElement.querySelector('mi-distance') as HTMLElement;
            expect(distanceElement).toBeTruthy();
            expect(distanceElement.getAttribute('meters')).toBe('0');
            expect(distanceElement.getAttribute('unit')).toBe(UnitSystem.Imperial);
        });

        it('should calculate and return 1609.344 meters as a string in miles', async (): Promise<void> => {
            locationItem.properties.geodesicDistance = 1609.344;
            const page = await newSpecPage({
                components: [ListItemLocation],
                template: () => (
                    <mi-list-item-location unit={unit} location={locationItem}></mi-list-item-location>
                ),
                supportsShadowDom: false
            });

            const distanceDivElement = page.body.getElementsByClassName('distance')[0];
            expect(distanceDivElement).toBeTruthy();
            const distanceElement = distanceDivElement.querySelector('mi-distance') as HTMLElement;
            expect(distanceElement).toBeTruthy();
            expect(distanceElement.getAttribute('meters')).toBe('1609.344');
            expect(distanceElement.getAttribute('unit')).toBe(UnitSystem.Imperial);
        });
    });


    describe('Converting distance to readable metric units', () => {
        const unit = UnitSystem.Metric;

        it('should return 0 meters as a string in meters', async (): Promise<void> => {
            locationItem.properties.geodesicDistance = 0;
            const page = await newSpecPage({
                components: [ListItemLocation],
                template: () => (
                    <mi-list-item-location unit={unit} location={locationItem}></mi-list-item-location>
                ),
                supportsShadowDom: false
            });

            const distanceDivElement = page.body.getElementsByClassName('distance')[0];
            expect(distanceDivElement).toBeTruthy();
            const distanceElement = distanceDivElement.querySelector('mi-distance') as HTMLElement;
            expect(distanceElement).toBeTruthy();
            expect(distanceElement.getAttribute('meters')).toBe('0');
            expect(distanceElement.getAttribute('unit')).toBe(UnitSystem.Metric);
        });

        it('should return 1200 meters as a string in kilometers', async (): Promise<void> => {
            locationItem.properties.geodesicDistance = 1200;
            const page = await newSpecPage({
                components: [ListItemLocation],
                template: () => (
                    <mi-list-item-location unit={unit} location={locationItem}></mi-list-item-location>
                ),
                supportsShadowDom: false
            });

            const distanceDivElement = page.body.getElementsByClassName('distance')[0];
            expect(distanceDivElement).toBeTruthy();
            const distanceElement = distanceDivElement.querySelector('mi-distance') as HTMLElement;
            expect(distanceElement).toBeTruthy();
            expect(distanceElement.getAttribute('meters')).toBe('1200');
            expect(distanceElement.getAttribute('unit')).toBe(UnitSystem.Metric);
        });
    });

    describe('icon prop', () => {
        const dataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
        const mapsIndoorsUrl = 'https://image.mapsindoors.com/icon.png';

        const renderedSrc = (page): string => page.body.querySelector('img').getAttribute('src');

        const renderWithObjectFitSupport = async (props: Partial<HTMLMiListItemLocationElement>) => {
            const page = await newSpecPage({
                components: [ListItemLocation],
                html: '',
                supportsShadowDom: false
            });
            Object.defineProperty(page.doc.documentElement.style, 'objectFit', { value: '', configurable: true });
            const element = page.doc.createElement('mi-list-item-location');
            Object.assign(element, props);
            page.body.appendChild(element);
            await page.waitForChanges();
            return { page, element };
        };

        it('renders a string URL with MapsIndoors image query parameters', async (): Promise<void> => {
            const { page } = await renderWithObjectFitSupport({ location: locationItem, icon: mapsIndoorsUrl });

            expect(renderedSrc(page)).toBe(`${mapsIndoorsUrl}?width=48&height=48&fitMode=cover`);
        });

        it('renders the src of an image element icon unchanged', async (): Promise<void> => {
            const iconImage = document.createElement('img');
            iconImage.src = dataUrl;
            const { page } = await renderWithObjectFitSupport({ location: locationItem, icon: iconImage });

            expect(renderedSrc(page)).toBe(dataUrl);
        });

        it('re-renders when icon changes from a string URL to an image element', async (): Promise<void> => {
            const iconImage = document.createElement('img');
            iconImage.src = dataUrl;
            const { page, element } = await renderWithObjectFitSupport({ location: locationItem, icon: mapsIndoorsUrl });
            expect(renderedSrc(page)).toBe(`${mapsIndoorsUrl}?width=48&height=48&fitMode=cover`);

            element.icon = iconImage;
            await page.waitForChanges();

            expect(renderedSrc(page)).toBe(dataUrl);
        });

        it('marks the icon as decorative', async (): Promise<void> => {
            const { page } = await renderWithObjectFitSupport({ location: locationItem, icon: mapsIndoorsUrl });

            expect(page.body.querySelector('img').getAttribute('alt')).toBe('');
        });
    });

    describe('keyboard access', () => {
        const render = (disabled = false): Promise<SpecPage> => newSpecPage({
            components: [ListItemLocation],
            template: () => (
                <mi-list-item-location location={locationItem} disabled={disabled}></mi-list-item-location>
            ),
            supportsShadowDom: false
        });

        it('renders the content inside a button that emits locationClicked', async (): Promise<void> => {
            const page = await render();
            const button = page.root.querySelector('button');
            const clicked = jest.fn();
            page.root.addEventListener('locationClicked', clicked);

            button.click();

            expect(page.root.getAttribute('role')).toBe('listitem');
            expect(button.getAttribute('type')).toBe('button');
            expect(button.querySelector('.details-title').textContent).toBe('Cabinet Room');
            expect(clicked).toHaveBeenCalledTimes(1);
            expect(clicked.mock.calls[0][0].detail).toBe(locationItem);
        });

        it('disables the button and stops locationClicked when disabled is set', async (): Promise<void> => {
            const page = await render(true);
            const clicked = jest.fn();
            page.root.addEventListener('locationClicked', clicked);

            page.root.click();

            expect(page.root.querySelector('button').hasAttribute('disabled')).toBe(true);
            expect(clicked).not.toHaveBeenCalled();
        });
    });

});
