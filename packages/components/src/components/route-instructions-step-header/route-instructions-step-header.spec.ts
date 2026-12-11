import { newSpecPage } from '@stencil/core/testing';
import { RouteInstructionsStepHeader } from './route-instructions-step-header';

describe('mi-route-instructions-step-header', () => {
    it('renders the sub-step toggle as a labelled button that reports if it is open', async (): Promise<void> => {
        const page = await newSpecPage({
            components: [RouteInstructionsStepHeader],
            html: '<mi-route-instructions-step-header></mi-route-instructions-step-header>'
        });
        page.root.step = JSON.stringify({
            travel_mode: 'WALKING',
            route_context: 'InsideBuilding',
            steps: [{ maneuver: 'straight' }, { maneuver: 'turn-right' }]
        });
        page.root.translations = JSON.stringify({});
        await page.waitForChanges();

        const toggle = page.root.querySelector<HTMLButtonElement>('button.step-header__toggle');
        expect(toggle.getAttribute('type')).toBe('button');
        expect(toggle.getAttribute('aria-label')).toBe('Detailed steps');
        expect(toggle.getAttribute('aria-expanded')).toBe('false');

        toggle.click();
        await page.waitForChanges();

        expect(page.root.querySelector('button.step-header__toggle').getAttribute('aria-expanded')).toBe('true');
    });
});
