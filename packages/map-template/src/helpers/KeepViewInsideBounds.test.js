import { getCameraInside } from './KeepViewInsideBounds';

jest.mock('mapbox-gl', () => ({}));

// A fake area: the center must stay within ±1, and tilt + rotation must fit a budget that grows with zoom.
const isInside = camera => Math.abs(camera.center[0]) <= 1 && camera.pitch + Math.abs(camera.bearing) <= (camera.zoom - 16) * 30;
const camera = (zoom, bearing = 0, pitch = 0, center = [0, 0]) => ({ center, zoom, bearing, pitch });

describe('getCameraInside', () => {
    it('keeps a camera that is inside', () => {
        const requested = camera(17, 10, 10);
        expect(getCameraInside(requested, camera(17), isInside)).toBe(requested);
    });

    it('stops tilting, rotating and panning at the edge', () => {
        const tilted = getCameraInside(camera(17, 0, 60), camera(17), isInside);
        expect(tilted.pitch).toBeCloseTo(30, 1);
        expect(tilted.zoom).toBe(17);

        expect(getCameraInside(camera(17, 45), camera(17), isInside).bearing).toBeCloseTo(30, 1);
        expect(getCameraInside(camera(17, 0, 0, [2, 0]), camera(17, 0, 0, [0.5, 0]), isInside).center[0]).toBeCloseTo(1, 2);
    });

    it('keeps the new zoom when zooming out and gives up tilt before rotation', () => {
        const lessTilt = getCameraInside(camera(17, 20, 30), camera(18, 20, 30), isInside);
        expect(lessTilt).toMatchObject({ zoom: 17, bearing: 20 });
        expect(lessTilt.pitch).toBeCloseTo(10, 1);

        const lessRotation = getCameraInside(camera(16.5, 20, 30), camera(18, 20, 30), isInside);
        expect(lessRotation).toMatchObject({ zoom: 16.5, pitch: 0 });
        expect(lessRotation.bearing).toBeCloseTo(15, 1);
    });

    it('flattens the start view when there is no camera inside yet', () => {
        const start = getCameraInside(camera(17, 0, 45), undefined, isInside);
        expect(start.pitch).toBeCloseTo(30, 1);
    });

    it('fits the padded viewport when a flat north-up camera still leaves the bounds', () => {
        const requested = camera(17, 20, 30, [2, 0]);
        const fitted = camera(18, 0, 0, [1, 0]);
        const fitsPaddedView = candidate => candidate.zoom >= 18 && isInside(candidate);
        const result = getCameraInside(requested, undefined, fitsPaddedView, () => fitted);

        expect(result).toEqual(fitted);
        expect(fitsPaddedView(result)).toBe(true);
    });

    it('rotates the short way round, across 180°', () => {
        // Only bearings from 170° through 180° to -175° fit.
        const normalized = bearing => ((bearing + 540) % 360) - 180;
        const fitsBearing = ({ bearing }) => normalized(bearing) >= 170 || normalized(bearing) <= -175;
        const rotated = getCameraInside(camera(17, -170), camera(17, 170), fitsBearing);
        expect(normalized(rotated.bearing)).toBeCloseTo(-175, 1);
    });
});
