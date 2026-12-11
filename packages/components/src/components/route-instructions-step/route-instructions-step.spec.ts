import { newSpecPage } from '@stencil/core/testing';
import { RouteInstructionsStep } from './route-instructions-step';

describe('mi-route-instructions-step', () => {
    it('builds', () => {
        expect(new RouteInstructionsStep()).toBeTruthy();
    });

    it('renders the sub-step toggle as a labelled button that reports if it is open', async (): Promise<void> => {
        const page = await newSpecPage({
            components: [RouteInstructionsStep],
            html: '<mi-route-instructions-step></mi-route-instructions-step>'
        });
        page.root.step = JSON.stringify({
            travel_mode: 'WALKING',
            route_context: 'InsideBuilding',
            steps: [{ maneuver: 'straight' }, { maneuver: 'turn-right' }]
        });
        page.root.translations = JSON.stringify({ detailedSteps: 'Detaillierte Schritte' });
        await page.waitForChanges();

        const toggle = page.root.querySelector<HTMLButtonElement>('button.step__toggle');
        expect(toggle.getAttribute('type')).toBe('button');
        expect(toggle.getAttribute('aria-label')).toBe('Detaillierte Schritte');
        expect(toggle.getAttribute('aria-expanded')).toBe('false');

        toggle.click();
        await page.waitForChanges();

        expect(page.root.querySelector('button.step__toggle').getAttribute('aria-expanded')).toBe('true');
    });
});
