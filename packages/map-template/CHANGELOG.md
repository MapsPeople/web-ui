# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.1.5] - 2026-12-17

### Fixed

- Chat routes, including routes opened from a chat distance result, now keep the exclusions sent by the chat server, so a step-free request excludes stairs, escalators and ladders instead of only avoiding them. This needs a chat server that sends the exclusions; with an older server, chat routes only avoid stairs, as before.
- A chat route that can't be found now shows "No route found" instead of failing silently.

## [2.1.4] - 2026-12-16

### Fixed

- Prevented delayed route updates from changing the map after leaving Directions or resetting a visit.
- Restored configured external-ID highlights when opening the list and returning from Directions.
- Interrupted responses now show an error without applying pending actions.
- When the server confirms expiry before processing a question, the client retries the current question once in a new conversation. Earlier messages remain visible above a divider. Deploy the server update described in the README first.
- Closing the panel or navigating away discards unfinished answers and preserves completed messages. Previous route and location buttons are disabled during a request.
- An explicit inactivity timeout resets the map and UI on all devices. Personal sessions retain their messages and consent. Shared displays clear the visit on timeout or page hide. Switching between shared and personal modes isolates visitor data.

## [2.1.3] - 2026-12-15

### Fixed

- Fixed GHSA-p4f5-76q4-ffq7 for developers running the Map Template dev server by upgrading Vite to 7.3.8.

## [2.1.2] - 2026-12-14

### Changed

- Limited chat messages to 1,000 characters, with a character count for the last 100 characters and an inline error in search when a question is too long to send.

## [2.1.1] - 2026-12-09

### Added

- When the MapsIndoors chat server says Ask with AI isn't available (the solution has reached its monthly limit), the chat answers "Ask isn't available right now." and the Ask with AI button is hidden until the page is reloaded or the API key changes.
- Added regression tests for location sharing in typed and prefilled chat requests.

### Changed

- Updated the MapsIndoors Web SDK to version 4.63.0.

### Fixed

- Declining the chat usage notice now clears the question carried over from search.
- Malformed chat stream events no longer include chat content in browser console warnings.

## [2.1.0] - 2026-12-02

### Added

- Added the `maxBounds` prop and URL parameter (`west,south,east,north`) to keep the Mapbox view, location search and directions within a rectangle.

## [2.0.7] - 2026-11-30

### Changed

- Updated Mapbox GL JS from v3.35.0 to v3.36.0.

## [2.0.6] - 2026-11-30

### Fixed

- Fixed the `locationId` and `kioskOriginLocationId` props and URL parameters sometimes opening the map on the default floor instead of the Location's floor when the Location is in another Venue than the one the map loads first.

## [2.0.4] - 2026-11-24

### Changed

- Made the `floor` prop and URL parameter ignored when `directionsFrom` is set, as they already are with `locationId` and `kioskOriginLocationId`.
- Updated the MapsIndoors Web SDK to version 4.62.4.

### Fixed

- Fixed the chat sending its requests to a local development address instead of the MapsIndoors chat server. The chat server URL is now set when the Map Template is built.
- Fixed the `floor`, `locationId` and `kioskOriginLocationId` props and URL parameters sometimes opening the map on the Venue's default floor instead of the requested floor on a first visit (empty browser cache).
- Fixed the floor selector having no active floor when the `floor` prop or URL parameter asks for a floor that the building in view doesn't have. That building's default floor is now shown, as documented.

## [2.0.2] - 2026-11-20

### Fixed

- The Map Template cleans up after itself when it unmounts, so it can be mounted again on the same page, for example when a single-page app shows it on more than one route. It deallocates its MapsIndoors instance, removes its Venue from the SDK's Venues to sync and releases its Live Data manager, also when the API key changes. With an SDK that has `LiveDataManager.deallocate()`, mounting it again no longer adds up `userroles_changed` listeners and the MaxListenersExceededWarning that follows; older SDKs only unsubscribe from Live Data.
- Mounting the Map Template again on the same page loads the map and switches Venue when the `venue` prop changes. Previously the Venue of an earlier Map Template stayed in the SDK's Venues to sync, so only that Venue could be loaded, and the map could stay empty.
- Fixed the Map Template leaving a MapsIndoors instance behind when it unmounts with a Google Maps map before the Google Maps API has finished loading.
- Fixed the Map Template still panning its removed map, or resetting the kiosk Location's Display Rule on it, when it unmounts while the Location to show is still loading.

### Changed

- Updated the MapsIndoors Web SDK to version 4.62.3.

## [2.0.1] - 2026-11-16

### Added

- Added the `floor` prop and URL parameter (for example `?floor=20`) to open the map on the given floor index. Floors that don't exist in the Venue are ignored with a console warning.

## [2.0.0] - 2026-11-16

### Changed

- The web component (`mapsindoors-webcomponent.es.js`) now runs on React 19. It bundles its own React, so it works the same on host pages using React 18, React 19 or no React.
- The React component (`mapsindoors-react.es.js`) declares `react` and `react-dom` `^18.0.0 || ^19.0.0` as peer dependencies and uses the host app's React, including `react/jsx-runtime`. The peer dependencies are optional, so projects that only use the web component don't need to install React.

### Removed

- **Breaking:** Removed the UMD build of the React component (`mapsindoors-react.umd.js`). Use the ES module build (`mapsindoors-react.es.js`) instead.

## [1.99.39] - 2026-11-13

### Added

- Added a button for switching App User Roles in the MapsIndoors CMS View tab, so the map shows what each role can see and access. When the Map Template runs in an iframe, it posts `{ type: 'mi-map-ready' }` to the parent page and shows the button only after a `{ type: 'mi-role-selector' }` reply from a page on mapsindoors.com, or from localhost/127.0.0.1 for local development. Public maps are unchanged, the button is hidden when the solution has no App User Roles, and its texts are translated.

### Changed

- Updated the MapsIndoors Web SDK to version 4.62.2.

## [1.99.38] - 2026-11-13

### Fixed

- Updated Mapbox GL JS to v3.35.0.

## [1.99.37] - 2026-11-05

### Added

- The chat shows a "Session limit almost reached" banner in orange once the AI service reports that the session has 10% of its token limit left (`SESSION_TOKEN_LIMIT_CRITICAL`). The "Session limit approaching" banner from 75% is unchanged.

## [1.99.36] - 2026-10-27

### Added

- Search results are shown in batches of 100. A "Show more results" button at the end of the list reveals the next 100 in the list and on the map. Previously, results beyond the first 100 were not shown.
- The MapsPeople logo on the map opens https://www.mapspeople.com/ in a new tab when clicked or activated with Enter. The link is disabled in Kiosk mode. On mobile, the logo and chat button are moved above the collapsed bottom sheet so the logo is visible.

### Changed

- Category search results are sorted alphabetically across the full result set, not only the first 100.
- When a category is selected, the map fits to the revealed results and re-fits each time more results are shown.

### Fixed

- The Kiosk reset button returns the map to the configured start view (kiosk floor, `startZoomLevel`, pitch and bearing) instead of zooming in close to the kiosk location and keeping the current rotation and tilt.
- Wayfinding external search (Mapbox and Google Places) is biased towards the map center when the device position is unknown, so results near the venue are shown. Mapbox search requests now send a valid session token.
- Locations with a Live Data badge show their badged icon in the search results list instead of an empty icon.

## [1.99.35] - 2026-10-16

### Fixed

- Updated Mapbox GL JS to v3.33.0.

## [1.99.34] - 2026-10-09

### Changed

- Updated the MapsIndoors Web SDK to version 4.62.0.

## [1.99.33] - 2026-10-02

### Fixed

- Updated Mapbox GL JS to v3.32.0.

## [1.99.32] - 2026-09-30

### Changed

- Updated the MapsIndoors Web SDK to version 4.61.3.

### Fixed

- Step arrows stay hidden when a route has only one step. They appear when there is more than one step.

## [1.99.31] - 2026-09-25

### Added

- Stairs and escalator icons beside the "Avoid stairs and escalators" toggle. A slash is drawn across the icons while the option is on.
- A loading spinner over the directions panel and the wayfinding details while a route is being calculated, including the first request and later changes such as the accessibility toggle.

### Changed

- When no route is found, the accessibility toggle stays available so a change can calculate a new route. "No route found" replaces the distance and Go button until a route exists.

## [1.99.30] - 2026-09-25

### Fixed

- Improved data rendering performance.

## [1.99.29] - 2026-09-25

### Fixed

- Pitch and bearing keep decimal values when applied to the map, instead of being truncated to whole numbers.

## [1.99.28] - 2026-09-24

### Changed

- Updated the MapsIndoors Web SDK to version 4.61.2.

## [1.99.27] - 2026-09-22

### Fixed

- Updated Mapbox GL JS to v3.31.0.

## [1.99.26] - 2026-09-22

### Changed

- Updated the MapsIndoors Web SDK to version 4.61.1.

## [1.99.25] - 2026-09-09

### Fixed

- Location selection pin no longer waits for Mapbox `idle`. That event is held until 3D models finish loading, which delayed the pin by several seconds and could leave two pins when clicking quickly.

## [1.99.24] - 2026-09-03

### Changed

- The splash screen shows only the current load stage under the progress bar, with shorter end-user wording.
- Hide the splash immediately when a map provider key is missing so the error banner is visible.
- Move splash loading state into `SplashScreenContainer` so MapTemplate does not rerender on every progress tick.

## [1.99.23] - 2026-09-02

### Changed

- The splash screen stays up until locations have been fetched and painted on the map, and shows which load stage is in progress.
- Updated the MapsIndoors Web SDK to version 4.61.0.

## [1.99.22] - 2026-09-02

### Changed

- Updated the MapsIndoors Web SDK to version 4.60.0.

## [1.99.21] - 2026-08-28

### Changed

- Updated the MapsIndoors Web SDK to version 4.59.4.

## [1.99.20] - 2026-08-26

### Changed

- Updated the MapsIndoors Web SDK to version 4.59.3.

### Fixed

- `Modal` no longer throws when its `MutationObserver` fires after unmount, which could happen when the desktop breakpoint caused `Sidebar` to unmount.

## [1.99.19] - 2026-08-11

### Added

- Language selector entries for `ja`, `ko`, `ru`, `tl`, `ht`, `ceb`, `pon`, `pt-PT` and `ase`, matching the content languages that can be enabled on solutions
- UI translation files for `ja`, `ko`, `ru`, `tl`, `ht`, `ceb` and `pt-PT`, so the interface chrome renders in those languages alongside the map content. A generic `pt` browser language falls back to `pt-PT` (mirroring the `zh` → `zh-Hans` fallback). `pon` (no reliable translation source — needs a human translator) and `ase` (ASL has no written form) intentionally fall back to English

## [1.99.16] - 2026-08-10

### Fixed

- Updated to Web SDK v4.59.1
- Updated Mapbox GL JS to v3.28.1

## [1.99.15] - 2026-08-06

### Changed

- Focus ring colour is centralised in a single `--mi-focus-ring-color` custom property on `.mapsindoors-map`, so it can be themed in one place. ChatButton no longer derives its focus ring from `--chat-button-primary-color`, making it consistent with the adjacent chat controls
- Sticky-header scroll padding is shared via a `$sticky-header-height` SCSS variable instead of being repeated as a literal in each scrollable panel
- `ChatWindow` is now code-split with `React.lazy` in both `Sidebar` and `BottomSheet`, keeping the chat bundle (and its Gemini dependencies) out of the initial load until the chat view is opened
- `Sidebar` only mounts `ChatWindow` while the chat view is active, instead of keeping it mounted inside a closed `Modal`

### Added

- `ChatLoadingFallback` — a spinner shown as the `Suspense` fallback while the chat bundle loads, positioned as an overlay on mobile and centred in the sidebar on desktop
- `ErrorBoundary` — wraps the lazily loaded chat window and the two lazily loaded map engines in `MIMap`, so a chunk that fails to load (typically a tab left open across a redeploy) no longer unmounts the whole Map Template
- `LoadErrorFallback` — the state shown when a lazily loaded bundle cannot be fetched, styled after `UsageConsentOverlay`. Chat offers Close (keeping the current map state) alongside Reload; a failed map engine offers Reload and covers the splash screen, which would otherwise wait for a map that never arrives
- `chat-fallback-panel` SCSS mixin in `variables.scss`, shared by the chat loading and chat error states
- i18n translations for `Loading chat`, `Chat load error title`, `Map load error title` and `Reload` across all 9 supported languages. `ChatLoadingFallback` announces the localised `Loading chat` label to screen readers instead of a hardcoded English `aria-label`
- `ErrorBoundary` logs a diagnostic alongside the error: whether the message looks like a failed bundle fetch (reloading helps) or a genuine render error (it will not), whether the browser was online, and the React component stack

### Fixed

- ChatInput and ChatButton focus rings use `:focus-visible`
- User chat bubble fallback background uses `#005655` so white text keeps sufficient contrast
- `prefers-reduced-motion` rule in `MapTemplate.scss` disables CSS animations and transitions (included in published bundles), scoped to `.mapsindoors-map` and its descendants so embedding host pages keep their own motion behaviour
- Fixed-width panels use `max-width: 100%` for reflow; scroll containers use `scroll-padding-top` so sticky headers do not obscure focused content
- A custom `mapboxMapStyle` is now applied at map initialization instead of being swapped in with `setStyle` afterwards, avoiding a brief flash of the default MapsIndoors style
- Spanish and Dutch translations of `Close` use the verb form (`Cerrar`, `Sluiten`) instead of `Cerca` and `Sluit`
- Sidebar modal width accounts for its horizontal inset (`max-width: calc(100% - 2 * var(--spacing-medium))`), so it no longer overflows the right edge when map-template is embedded in a container narrower than 584px

## [1.99.14] - 2026-07-30

### Fixed

- Updated to Web SDK v4.59.0

### Changed

- Major panels now expose semantic `h2` headings for screen reader navigation (Search results, Directions, Wayfinding, Location Details, Usage Consent)
- Screen-reader-only heading styles now use `clip-path` instead of deprecated `clip`, shared via an `sr-only` SCSS mixin
- Accessibility toggle text is associated via a `<label>`; Wayfinding departure/destination inputs are grouped in a `<fieldset>` with a screen-reader-only legend

## [1.99.12] - 2026-07-15

### Fixed

- Filter/highlight in `MapWrapper` no longer re-applies on every map `idle` event.

## [1.99.11] - 2026-07-15

### Added

- `aria-label` attributes on all interactive controls (chat open/close/send, 2D/3D view switch, view selector toggle, language selector close, QR code dialog, kiosk reset button) using i18n keys across all 9 supported languages
- `aria-live` and `role="status"` on dynamic regions (search/wayfinding error messages, route step counter, AI loading indicator)
- `aria-hidden="true"` on decorative SVG icons in ViewModeSwitch
- `aria-pressed` on 2D/3D toggle buttons to convey pressed state to screen readers
- `role="dialog"`, `aria-modal="true"`, and `aria-labelledby` on LegendDialog and QRCodeDialog
- `aria-controls` wired between the opening hours toggle button and its panel (`id="opening-hours-panel"`)
- i18n translations for all new aria-label keys across all 9 supported languages (da, de, es, fr, it, nl, zh-Hans, zh-Hant)

## [1.99.10] - 2026-07-08

### Added

- Chat-triggered directions honor a per-request `avoidStairs` override from the backend, without affecting the persistent accessibility toggle

### Changed

- Extracted `processFunctionData` out of `GeminiProvider` into its own testable module

## [1.99.9] - 2026-07-03

### Added

- Per-session token limit: `sessionStatus` enum (`'active' | 'warning' | 'exhausted'`) in `GeminiProvider` with a `resetSession` callback
- Warning banner in `ChatWindow` when the session is approaching or at its limit, with a "Start new session" button
- `inputDisabled` prop on `ChatInput` — locks textarea and send button independently from the close button
- i18n translations for all session limit strings (`Session limit approaching`, `Session limit reached`, `Session limit message`, `Start new session`) across all 9 supported languages

## [1.99.8] - 2026-07-03

### Fixed

- Updated to Web SDK v4.58.6

## [1.99.7] - 2026-06-24

### Fixed

- Analytics `viewVariant` is now set on the Web SDK Logger as soon as the SDK loads, using `kioskOriginLocationId` instead of the async kiosk location fetch, so bootstrap events (`SDK_LOADED`, `MAPSINDOORS_INSTANTIATED`, `MAP_INSTANTIATED`) are tagged as `kiosk` on kiosk hosts rather than `desktop`.

## [1.99.6] - 2026-06-18

### Fixed

- `directionsFrom` now selects the origin Location's venue and building before setting its floor, so the map and the floor selector reliably land on the origin's floor.

## [1.99.5] - 2026-06-16

### Fixed

- Categories are now fetched using the venue id instead of the venue name, preventing requests with an incorrect venue identifier when names differ in casing.

## [1.99.4] - 2026-06-16

### Fixed

- Updated to Web SDK v4.58.5
- Set up `setAnalyticsContext` for collecting viewVariant property.

## [1.99.3] - 2026-06-09

### Fixed

- Runtime language switch now refreshes categories, venue list, and the currently-selected location so their display text matches the newly selected language.

## [1.99.2] - 2026-06-01

### Added

- When `directionsFrom=<locationId>` is set in the URL (and `directionsTo` is not), the map now centres on the origin POI and highlights it with the standard `selectLocation()` red pin. The pin persists while a route is displayed and is cleared when the user changes the FROM field.
## [1.99.1] - 2026-06-01

### Fixed

- Removed min-height: 435px from `wayfinding.css` on desktop views

## [1.99.0] - 2026-05-29

### Added

- `src/atoms/venueListState.js` — new Recoil atom holding `{ id, name, displayName, image }` per venue, populated at startup.

### Changed

- Debug `console.log` calls in `GeminiProvider` and `ChatWindow` are now gated behind the `VITE_GEMINI_DEBUG` environment variable.

- Bumped MapsIndoors JS SDK from 4.58.0 to 4.58.3.
- Venues are now loaded on demand: only identifiers and display names are fetched at startup, with full venue data fetched when a venue is selected.
- Venue Selector visibility is now determined at startup without waiting for full venue data.
- `venuesToSync` is updated to the active venue on switch, avoiding unnecessary location and floor syncing for unvisited venues.

### Fixed

- Clicking a search result from a different venue now correctly switches venue, pans to the location, and opens location details.

### Files changed

- `src/components/MapTemplate/MapTemplate.jsx` — populates `venueListState` at startup; gates Venue Selector on `venueList.length` instead of `venuesInSolution.length`.
- `src/hooks/useCurrentVenue.js` — fetches full venue objects on demand; manages `venuesToSync` when switching venues.
- `src/components/VenueSelector/Venue/Venue.jsx` — renders `displayName` with fallback to `name`.
- `src/components/Search/Search.jsx` — fixes cross-venue location click: resolves venue from `properties.venue` or `properties.venueId`, awaits full venue load before navigation, defers `goTo` until `locations_changed` + map idle/stationary.
- `src/hooks/useMapBoundsDeterminer.js` — removes unused `categories` dep that caused a spurious re-pan after venue switch.

## [1.98.6] - 2026-05-28

### Fixed

- Fixed the shared route URL not including a `venue` parameter when the user navigated to a venue different from the default one.

## [1.98.5] - 2026-05-22

### Fixed

- Fixed an empty location details panel appearing instead of the wayfinding view when cancelling a route in kiosk mode with `directionsFrom`/`directionsTo` URL parameters.

## [1.98.4] - 2026-05-19

### Fixed

- **`externalIDs` highlight on initial load**: Fixed a bug where locations matched by the `externalIDs` URL parameter / prop were not highlighted with dot badges on the map on first load. The highlight effect was running while the underlying map was still mid-transition (the initial `fitBounds` to the matched locations), and the SDK's `highlight()` badges were wiped by the subsequent map render. The effect is now gated on `isMapReady` and re-applies highlights on the underlying map's `idle` event — matching the same idle-wait pattern already used by the `selectLocation` flow.

## [1.98.3] - 2026-05-19

### Changed

- Migrated Jest configuration to `.cjs` format with Babel transforms to resolve CommonJS/ESM compatibility issues. Removed legacy `Sheet.test.js` and extracted `bottomSheetSnapPoints` into a dedicated testable helper.

## [1.98.2] - 2026-05-18

### Added

- Added a Share Route button to the Wayfinding panel. Configurable via app settings, hidden when iframed, and falls back to copying the link when the native share sheet is unavailable.

## [1.98.1] - 2026-05-13

### Added

- Update to Web SDK 4.58.0.

## [1.98.0] - 2026-05-13

### Added

- Simplified Chinese (`zh-Hans`) and Traditional Chinese (`zh-Hant`) translations, replacing the previous generic `zh` locale. Fallback routing maps `zh` and `zh-CN` to Simplified and `zh-TW` to Traditional.
- Set Mapbox `localIdeographFontFamily` to `sans-serif` so CJK glyphs render without requiring custom font sprites.
- Pass the full IETF language tag (e.g. `zh-Hans`) to the MapsIndoors SDK instead of stripping to the primary subtag.

## [1.97.13] - 2026-05-12

### Fixed

- Fixed a bug where portal-based controls (e.g. chat resume button) would not reappear after switching between mobile and desktop layouts, caused by `usePortalTarget` holding a stale reference to a detached DOM node.

### Changed

- The chat button now appears after typing 2 characters instead of 5, and slides in with an entrance animation.

## [1.97.12] - 2026-05-12

### Security

- Resolved npm audit vulnerabilities via `npm audit fix` (axios, brace-expansion, follow-redirects, picomatch, tar, uuid).

## [1.97.11] - 2026-05-01

### Fixed

- Fixed `enableKioskFullReload` from App Config being ignored when the prop was not explicitly set.

### Changed

- Removed unused `uuid` dev dependency.

## [1.97.10] - 2026-05-01

### Added

- **Kiosk full-page reload**: Added support for triggering a full-page reload (`window.location.reload()`) after a period of inactivity in kiosk mode via the `enableKioskFullReload` prop or `appSettings.enableKioskFullReload` in the App Config.
- **Kiosk reload timer**: The inactivity duration before a full reload is configurable via the `kioskReloadTime` prop or `appSettings.kioskReloadTime` (in seconds, default 600).
- **Kiosk reload precedence**: URL parameter takes precedence over prop, which takes precedence over App Config.
- **Kiosk reload independence**: This timer runs independently from the existing UI state reset timeout.

### Fixed

- **Kiosk map bounds race condition**: Stale `getLocation` promise callbacks no longer call `setFloor` after a newer `determineMapBounds` invocation has started, preventing a Mapbox terrain crash (`s2 is undefined`) that occurred intermittently after full-page reloads.
- **Kiosk floor initialization**: `setFloor` calls that fail due to Mapbox terrain not being ready during early map load are now caught and skipped gracefully, allowing the next `determineMapBounds` call to retry once the map has stabilised.
- **Mobile padding stale callbacks**: All `getMobilePaddingBottom` promise callbacks in `useMapBoundsDeterminer` now check the run key before calling `setMapPositionKnown` or `goTo`, preventing stale callbacks from a superseded run mutating map state on mobile.
- **Kiosk reload config parsing**: `enableKioskFullReload` and `kioskReloadTime` from `appSettings` are now safely normalised — boolean and string values are both handled for the enabled flag, and non-finite or non-numeric reload times fall back to `undefined` instead of passing `NaN` to the timer.
- **Kiosk reload timer safety**: `useKioskReload` now validates `timerSeconds` is a finite positive number before use, falling back to `DEFAULT_RELOAD_TIME` when the value is `NaN`, zero, or negative, preventing `setTimeout` from firing immediately.

## [1.97.9] - 2026-05-01

### Added

- Added a new `directions-arrow` SVG asset.
- **`ChatListItemLocation` component**: Ported the `mi-list-item-location` web component to a React component so it can be customized for the chat context, adding a per-item route button and a walking-distance label.
- **Distance results support**: `ChatSearchResults` now consumes `get_distances` function data. Combined with the new `ChatListItemLocation`, this lets users trigger a route directly from a distance-annotated result returned by that tool.

### Changed

- **Gemini provider**: Refactored to process function data on `onComplete` rather than through three separate pieces of state (`searchResults`, `directionsLocationIds`, `distanceResults`). Consumers now receive all per-response results in a single payload.
- **Chat location fetch**: `ChatWindow` fetches locations once per response and forwards the hydrated `Location[]` directly to `onSearchResults`. `useChat` now accepts the pre-fetched list instead of re-fetching by ID, removing a redundant round-trip to `LocationsService.getLocation` per result.
- **Chat history updates**: Location, directions, and distance data are now applied to messages by `messageId` instead of always targeting the latest server message, preventing incorrect updates when multiple messages are in flight.
- **Chat state consolidation**: Directions and distance result updates are merged into a single `setChatHistory` call, reducing unnecessary re-renders.
- **`ListItemLocation` styling**: Minor layout and styling adjustments to keep the standard list item aligned with the new chat card.
- **`useChatDirections`**: Destination location fetch is now initiated before awaiting the origin result, allowing the two lookups to overlap.
- **`useChatDirections`**: After a route is calculated and the directions view is pushed, the map is now panned and zoomed to fit the full route geometry via the new `useDirectionsRouteViewportFit` hook (using desktop/kiosk/mobile-aware padding), so triggering a route from the chat automatically frames it on the map.

### Fixed

- **`ChatWindow` animation state**: Replaced `useState`/`useLayoutEffect` for `isAnimated` with a simple derived expression (`!isDesktop && isVisible`), removing an extra render cycle.

### Removed

- **CI**: Removed the `Release Components Docs` job from the release workflow as the GCS bucket it targeted no longer exists.

## [1.97.8] - 2026-04-30

### Fixed

- **Locations list scroll**: Restored scrolling in the locations list and made the list header sticky at the top while scrolling. Removed the unused `__scrollable` modifier and the redundant `overflow: auto` on `__list`.

## [1.97.7] - 2026-04-30

### Changed

- Added possibility to enable Directions steps movement via App Config object.
- Fixed an issue when highlight badge would not disappear after the floor change.

## [1.97.6] - 2026-04-23

### Changed

- Upgraded to latest Mapbox GL JS and to Web SDK 4.57.2.

## [1.97.5] - 2026-04-14

### Added

- **Kiosk right-click protection**: Added support for disabling right-click in kiosk mode via the App Config object using `appSettings.disableRightClick`. When enabled, the template prevents the browser context menu at runtime and disables text selection/touch callouts in the kiosk wrapper.

### Fixed

- **Kiosk right-click handling**: Added kiosk-level runtime event listeners for `contextmenu`, `mousedown`, `pointerdown`, and `auxclick` when `disableRightClick` is enabled, making right-click prevention more consistent across interactive elements and browsers.

## [1.97.4] - 2026-04-13

### Fixed

- **Mobile padding**: `getMobilePaddingBottom` now resolves to `0` after 1500 ms if `.react-modal-sheet-container` never appears, preventing the Promise from hanging indefinitely. Observer and timeout are cleaned up exactly once via a shared `finalize` helper.
- **Mobile padding**: `getReactModalSheetVisibleHeight` now returns `0` immediately when `.mapsindoors-map` is not present in the DOM, preventing a crash from calling `getBoundingClientRect()` on a null element.

## [1.97.3] - 2026-04-10

### Fixed

- **Kiosk QR dialog (desktop)**: Clear `qrCodeLink` when directions closes or route data is cleared in kiosk mode, so the overlay does not remain visible after reset.

## [1.97.2] - 2026-04-09

### Fixed

- **QR code dialog**: The kiosk route QR overlay no longer stays open after the inactivity timeout resets the template. `qrCodeLink` is cleared in the shared `useReset` path and in a layout effect when inactive so the dialog unmounts reliably (including without a visible flash before the reset effect runs).

## [1.97.1] - 2026-04-09

### Fixed

- Removed setting min zoom to 10 when Directions are finished.

## [1.97.0] - 2026-04-08

### Added

- Kiosk QR Code visibility is now configurable via App Config object.

## [1.96.24] - 2026-04-07

### Fixed

- **Search**: Reduced bottom padding to match the top, fixing unequal vertical spacing around the search bar.
- **Directions**: Scroll-fade gradients and the separator border above the action buttons now only appear when step details are expanded.

## [1.96.23] - 2026-04-07

### Added

- Refactored `BottomSheetNew` to use `react-modal-sheet`, replacing the custom `Sheet` component.
- Added `useSnapState` hook to manage bottom sheet snap index, resetting automatically on view change.
- Extracted the active step heading out of the scrollable steps list in `Directions` into a dedicated sticky `RouteInstructionsStepHeader` — the heading now stays fixed above the list as the user scrolls through steps, rather than scrolling away with them. The built-in header on `mi-route-instructions-step` is disabled accordingly.
- Moved direction navigation buttons from `RouteInstructions` into the `Directions` component.

### Changed

- Centralized all view transitions through a `navigateToView` function in `BottomSheetNew`, co-locating per-view teardown and setup logic.
- Added named snap point arrays for following views (`SNAP_POINTS_SEARCH`, `SNAP_POINTS_LOCATION_DETAILS`, `SNAP_POINTS_LOCATIONS_LIST`) with fixed collapsed heights.
- `LanguageSelector` will now not render in Directions, similar to `VenueSelector`.
- Increased drag handle size in the bottom sheet (width 28px → 32px, height `--spacing-xx-small` → `--spacing-x-small`).

## [1.96.22] - 2026-04-01

### Fixed

- Made Mapbox and OpenStreetMap attributions not clickable in kiosk view.

## [1.96.21] - 2026-03-31

### Fixed

- `searchExternalLocations` can be now also set via App Config.

## [1.96.20] - 2026-03-27

### Fixed

- An issue when expanded Floor Selector would overlap Zoom Controls and Full Screen button.
- Added a new custom hook `useFloorSelectorToggleObserver.js`.
- Added newly created observer to MapControls.jsx
- `minZoom` can be now configurable via App Config object, otherwise it defaults to 10.
- Upgraded to Web SDK 4.57.0.

## [1.96.19] - 2026-03-26

### Fixed

- Added flag for chat window

## [1.96.18] - 2026-03-26

### Added

- Add send button to ChatInput with new SVG icon and styles

### Fixed

- Change expandedMessages state from Map to Set
- Update viewBox attribute in send.svg for proper alignment
- Refactor padding calculations for map bounds into separate functions
- Add primaryColor prop to ChatInput and pass it from ChatWindow

### Changed

- Rename handleChatSearchResults to handleChatLocations

## [1.96.17] - 2026-03-26

### Fixed

- Upgraded to Web SDK 4.56.2.
- Location selection will await if the map is in the idle state.

## [1.96.16] - 2026-03-25

### Fixed

- Upgraded to Web SDK 4.56.0.

## [1.96.15] - 2026-03-24

### Fixed

- Replaced `useRecoilState` with `useSetRecoilState` across 17 files where only the setter was used, eliminating unnecessary re-render subscriptions.

## [1.96.14] - 2026-03-23

### Added

- Upgraded to Web SDK 4.55.0.

### Fixed

- An issue with deselection of locations (edge-case scenario).

## [1.96.13] - 2026-03-19

### Changed

- Bumped `@mapsindoors/components` to pick up `mi-floor-selector` height clamping, layout shift fix, and building-change animation glitch fix.

## [1.96.12] - 2026-03-19

### Added

- Added venue ID to chat message context to provide venue-specific information during queries

## [1.96.11] - 2026-03-18

### Fixed

- Added comprehensive null checks in FloorSelector component to improve stability when floor elements or data are missing.
- Improved element selection logic with optional chaining (?.) operators for safer property access.
- Added fallback mechanism to select the first floor element when active floor is unavailable.
- Fixed scrolling behavior to gracefully handle missing currentFloorElement.

### Added

- Upgraded to Web SDK 4.54.0.

## [1.96.10] - 2026-03-18

### Added

- Upgraded to latest mapbox-gl-js version.

## [1.96.9] - 2026-03-18

### Fixed

- Fixed SearchField display text not being applied by ensuring component readiness before setting display text

## [1.96.8] - 2026-03-17

### Fixed

- Adjusted footer positioning and removed height from route instructions

## [1.96.7] - 2026-03-13

### Added

- Upgraded to Web SDK 4.53.0

## [1.96.6] - 2026-03-09

### Added

- Added global function `getMapTemplateVersion()` that returns current version of the `map-template` package

## [1.96.5] - 2026-03-09

### Changed

- Disabled sourcemaps creation.

## [1.96.4] - 2026-03-09

### Changed
- Include source maps to the built web components in `map-template`

## [1.96.3] - 2026-03-09

### Changed
- Changed script fetching from preload to script defer

## [1.96.2] - 2026-03-06

### Changed

- Migrated Sass `@import` to `@use` module system across all stylesheets to resolve Dart Sass deprecation warnings
- Fixed ESLint quote-style warnings in several files
- Upgraded `sass` to `^1.97.3`

## [1.96.1] - 2026-03-06

### Added
- Full screen button (desktop only). Configurable via App Config `enableFullScreenButton` under `appSettings`. Can also be excluded via `excludeFromUI`.

## [1.96.0] - 2026-03-05

### Fixed
- Chat window AI usage consent overlay reappearing when navigating to the route view and back

## [1.95.10] - 2026-03-05

### Changed
- Reduced minimum splash screen wait time from 3 seconds to 1 second during map initialization
- Added `<link rel="preload">` for the MapsIndoors SDK script in `index.html` so the browser begins fetching it during HTML parsing, before JavaScript executes
- Fixed removing locations highlight when clicking outside the MapsIndoors data.


## [1.95.9] - 2026-03-05

### Changed

- Updated component imports from lazy-loaded `@mapsindoors/components/dist/esm/loader.js` to fully-bundled `@mapsindoors/components/dist/components/index.js` in `MapTemplate.jsx` and `MIMap.jsx`
- Simplified `buildForNpm.mjs` to remove component file copying logic (no longer needed with static bundling)
- Removed `createRequire`, `cpSync`, and related configuration from npm build script

## [1.95.8] - 2026-03-04

### Added

- Remove dynamic imports for build-for-npm.

## [1.95.7] - 2026-03-04

### Added

- Add files paths to package.json in the Map Template project.

## [1.95.6] - 2026-03-04

### Added

- Add better docs to MapControls

## [1.95.5] - 2026-03-04

### Added

- Add built web components to map-template dist

## [1.95.4] - 2026-03-04

### Added

- Upgraded to Web SDK 4.52.2

## [1.95.3] - 2026-03-04

### Changed

- Bump components to use the new null guards

## [1.95.2] - 2026-03-04

### Changed

- Bump to use components v4

## [1.95.1] - 2026-03-03

### Changed

- Updated @mapsindoors/components dependency to version 14.0.0 (upgraded Stencil from v2 to v4)

## [1.95.0] - 2026-03-03

### Changed

- Updated @mapsindoors/components dependency to version 14.0.0 (upgraded Stencil from v2 to v4)
- Upgraded MapsIndoors Web SDK to version 4.52.1
- Improved null checks in MapboxMap and MapTemplate components

## [1.94.4] - 2026-03-03

### Added

- Upgraded to Web SDK 4.52.1

## [1.94.3] - 2026-03-02

### Added

- Streaming response handling with current thought tracking in ChatWindow

## [1.94.2] - 2026-02-27

### Changed

- Upgraded to Web SDK 4.52.0

## [1.94.0] - 2026-02-26

### Changed

- Upgraded Lerna from 6.4.0 to 9.0.4
- Upgraded Vite from 4.3.4 to 7.3.1
- Upgraded @vitejs/plugin-react to 5.1.4
- Upgraded vite-plugin-svgr to 4.5.0
- Replaced vite-plugin-favicon2 with vite-plugin-favicons-inject
- Enhanced buildForNpm script to handle Stencil shared runtime chunks
- Removed UMD format from MapTemplate library build configuration
- Updated SVG imports to use new syntax with updated plugins

### Added

- Added Node.js engine requirement (>=22.0.0) to package.json

### Fixed

- Set skipLibCheck to true in tsconfig.json for better build performance

## [1.93.2] - 2026-02-26

### Fixed

- Upgraded to Web SDK 4.51.0

## [1.93.1] - 2026-02-25

### Fixed

- Improved styling when text size is 200% in Directions, LocationDetails, RouteInstructions, Search, Categories, and Modal components.

## [1.93.0] - 2026-02-23

### Added

- Steps rendering is now configurable through the App Config.

## [1.92.4] - 2026-02-23

### Fixed

- Upgraded to Web SDK 4.50.0

## [1.92.3] - 2026-02-20

### Fixed

- Removed unecessary `update()` method called when panning around the map.

## [1.92.2] - 2026-02-20

### Added

- Usage consent overlay with translations for multiple languages to inform users about data usage in chat.
- Location consent messages and translations displayed when users interact with chat features.
- Enhanced accessibility for chat input and usage consent overlay components.

### Fixed

- Prevented accidental closes by removing close button from tab order when usage consent overlay is visible.

## [1.92.1] - 2026-02-20

### Fixed

- Made `mapType` prop required in `MIMap` component to match actual behavior and prevent silent failures.
- Updated `MapWrapper` to conditionally render `MIMap` only when both `apiKey` and `mapType` are defined.
- Updated JSDoc documentation for `mapType` prop to correctly reflect it as required.
- Implemented `usePortalTarget` hook for improved portal management across components.
- Removed duplicate map type set logic.

## [1.92.0] - 2026-02-16

### Changed

- Merged `@mapsindoors/react-components` package into `@mapsindoors/map-template`.

## [1.91.5] - 2026-02-13

### Fixed

- Update Web-SDK version.

## [1.91.4] - 2026-02-11

### Fixed

- Removed demo-office monorepo package and dependencies

## [1.91.3] - 2026-02-11

### Added

- Client-generated session ID to session creation in `GeminiProvider`.

## [1.91.2] - 2026-02-04

### Fixed

- Incorrect changelog.

## [1.91.1] - 2026-02-04

### Fixed

- Update Web SDK version.

## [1.91.0] - 2026-01-26

### Added

- Chat functionality with Gemini integration for natural language search and wayfinding.
- Location sharing consent popup for enhanced privacy control in chat interactions.
- "Ask with AI" button in search component and automatic map bounds fitting based on chat results.

### Fixed

- Improved null checks in setMinZoom, handleLocationClick, and other functions for better stability.
- Prevented message sending on Enter key during IME composition for better international keyboard support.
- Enhanced accessibility with aria-labels and improved cleanup for scroll behavior.

## [1.90.2] - 2026-01-20

### Fixed

- Update Web SDK version.

## [1.90.1] - 2026-01-15

### Fixed

- Fixed residual user position state not being cleared when location becomes unavailable or on inactivity reset.

## [1.90.0] - 2026-01-15

### Added

- Possibility to remove Mapbox Extruded buildings via App Config.

## [1.89.10] - 2026-01-14

### Fixed

- Updated @mapsindoors/components dependency to include blue dot fixes: floor change handling, opacity management, and refresh logic improvements.

## [1.89.9] - 2026-01-12

### Fixed

- Upgraded to Web SDK version 4.47.1.

## [1.89.8] - 2026-01-09

### Fixed

- Upgraded to Web SDK version 4.47.0.

## [1.89.7] - 2026-01-07

### Fixed

- An issue when floor level was not respected when setting locationId prop.

## [1.89.6] - 2026-01-06

### Fixed

- Updated @mapsindoors/components dependency to include fix for `TypeError` in `mi-my-position` component when accessing compass button style before the element is rendered.

## [1.89.5] - 2025-12-16

### Fixed

- Fix route rendering incorrectly in kiosk.

## [1.89.4] - 2025-12-16

### Fixed

- Fix search results being cleared accidentally.

## [1.89.3] - 2025-12-16

### Fixed

- Upgraded to Web SDK version 4.46.1.

## [1.89.2] - 2025-12-15

### Fixed

- Fixed Search component not resetting to default state when returning from directions/wayfinding.

## [1.89.1] - 2025-12-11

### Fixed

- Update packages.

## [1.89.0] - 2025-12-11

### Added

- Possibility to remove Wayfinding button via App Config.

## [1.88.1] - 2025-12-11

### Fixed

- Fixed search results sorting to be numeric instead of lexicographic

## [1.88.0] - 2025-12-11

### Added

- Do not show floor in location info when venue has only one floor.

## [1.87.15] - 2025-12-09

### Added

- Added translations for map controls 'Zoom in' and 'Zoom out'
- Added translations for 'Expand opening hours' and 'Collapse opening hours'
- Added accessibility translations for text size button
- Added translation for 'Include bus transportation'
- Added 'Show legend' translation in i18n files

### Fixed

- Enhanced accessibility by adding aria-labels to buttons in Directions, LocationDetails, OpeningHours, Search, and ShuttleBus components

### Changed

- Removed searchDisabled state and updated disabled logic in Search component for improved accessibility

## [1.87.14] - 2025-12-04

### Fixed

- Fixed center prop taking priority over kioskOriginLocationId.
- Fixed floor not changing when returning to original kiosk location in ResetKioskView

## [1.87.13] - 2025-12-03

### Fixed

- Upgraded to Web SDK version 4.45.0.

## [1.87.12] - 2025-11-27

### Fixed

- Fix opening hours not showing correct open/closed status based on hours

## [1.87.11] - 2025-11-17

### Fixed

- Fix map not fitting to bounds outside kiosk context
- An issue when it was necessary to hold command/ctrl when zooming in/out on Google Maps.

## [1.87.10] - 2025-11-17

### Fixed

- Added 'Ride the bus' step instruction.

## [1.87.9] - 2025-11-17

### Fixed

- Errors in the build pipeline.

## [1.87.8] - 2025-11-17

### Fixed

- Added small improvements.

## [1.87.7] - 2025-11-14

### Fixed

- Bumped components map-template version to 1.87.6.

## [1.87.6] - 2025-11-14

### Fixed

- Upgraded to Web SDK version 4.44.3.

## [1.87.5] - 2025-11-14

### Fixed

- Disable fitting route in the view port for the kiosk mode.

## [1.87.4] - 2025-11-07

### Fixed

- Search results displayed after selecting a category are now shown alphabetically.

## [1.87.3] - 2025-10-31

### Fixed

- Fixed an issue when kiosk icon would disappear when colliding with other icons.

## [1.87.2] - 2025-10-30

### Fixed

- Bump to map-template for follow mode in the web component package

## [1.87.1] - 2025-10-21

### Fixed

- Resolved a rare issue in kiosk mode (horizontal layout) where the right chevron could be hidden behind the categories.

## [1.87.0] - 2025-10-16

### Added

- Added support for alphabetical sorting of search results, configurable via App Config.
- Travel Mode selection is now hidden when explicitly set to false.

## [1.86.0] - 2025-10-16

### Added

- Support for busway transportation mode within venue bounds.

## [1.85.3] - 2025-10-14

### Fixed

- Fix search results overlapping with categories

## [1.85.2] - 2025-10-14

### Fixed

- Increased the default `maxAccuracy` in `CustomPositionProvider` to 100

## [1.85.1] - 2025-10-09

### Fixed

- Added support for `floorIndex` in the `CustomPositionProvider`
- Fixed logic to change map floor based on incoming `floorIndex`
- Fixed positions dropping if incoming accuracy was too high

## [1.85.0] - 2025-10-07

### Added

- Added a new reset view button for kiosk modes. It will reset the map view to the initial view.

## [1.84.4] - 2025-10-01

### Fixed

- Fixed missing device position in web component build.

## [1.84.3] - 2025-09-29

### Fixed

- Fixed changelog version.

## [1.84.2] - 2025-09-24

### Fixed

- Fixed horizontal category style for kiosk
- Added functionality to switch between horizontal and vertical style categories for kiosks

## [1.84.1] - 2025-09-16

### Fixed

- Upgraded to Mapbox GL JS version 3.15.0.
- Upgraded to Web SDK version 4.42.2.

## [1.84.0] - 2025-09-16

### Added

- New `devicePosition` prop to `MapTemplate`, `MapWrapper`, and `MapsIndoorsMap` components. This allows passing a custom device position object (with coordinates and timestamp) for custom positioning logic.

## [1.83.0] - 2025-09-02

### Added

- New `mapboxMapStyle` prop that specifies Mapbox base map style.

## [1.82.1] - 2025-08-20

### Fixed

- Fixed scrollability on smaller screens by increasing the bottom sheet grab area

## [1.82.0] - 2025-08-19

### Added

- Added lazy loading for Mapbox and Google Maps providers to improve initial page load performance

## [1.81.6] - 2025-08-18

### Fixed

- Fixed extra media query in the `MapTemplate` component by using the useIsDesktop Hook instead

## [1.81.5] - 2025-08-13

### Changed

- Removed Sentry from the map-template package

## [1.81.4] - 2025-08-13

### Fixed

- Fixed a rare crash in the `OpeningHours` component when `startHours` was null by adding an additional null check

## [1.81.3] - 2025-08-12

### Fixed

- Upgraded non-breaking depdenencies for the components package

## [1.81.2] - 2025-08-05

### Fixed

- `showRoadNames` is configurable through the App Config object.
- `showMapMarkers` is configurable through the App Config object.

## [1.81.1] - 2025-08-05

### Fixed

- Fix removing `kioskOriginlocationId` display rule not reverting at runtime

## [1.81.0] - 2025-08-04

### Added

- New `showMapMarkers` prop that specifies if the Google Maps/Mapbox specific map markers are shown or not.

## [1.80.4] - 2025-07-31

### Fixed

- Fix gradients not showin in location details component

## [1.80.3] - 2025-07-30

### Fixed

- Fix linting issues caused by the new lint rules

## [1.80.2] - 2025-07-30

### Fixed

- Upgraded to SDK v4.41.2.

## [1.80.1] - 2025-07-03

### Fixed

- An issue where `miTransitionLevel` and `showRoadNames` values were not respected.

## [1.80.0] - 2025-06-30

### Added

- Implemented a Language Selector. 
- Language Selector visibility is configurable through the App Config object.

## [1.79.6] - 2025-06-26

### Fixed

- Timing issue in Splash Screen component that could result in a brief appearance of a broken image placeholder.

## [1.79.5] - 2025-06-25

### Fixed

- Fixed packages issues after upgrading to mapbox-gl v3.8.0.

## [1.79.4] - 2025-06-25

### Fixed

- Upgraded to SDK v4.41.0.
- Upgraded to mapbox-gl v3.8.0.

## [1.79.3] - 2025-06-23

### Fixed

- Fix modal height while in wayfinding and directions mode

## [1.79.2] - 2025-06-19

### Fixed

- Show error message when `mapboxAccessToken` and `gmApiKey` are not present in the App Config object and in query parameter.

## [1.79.1] - 2025-06-19

### Fixed

- Improved the view selector component with minor enhancements and added a disabled state when in Wayfinding and Directions modes.

## [1.79.0] - 2025-06-18

### Added

- If `language`, `primaryColor`, `mapboxAccessToken`, `gmApiKey`, `logo`, `venue`, `startZoomLevel`, `pitch`, `bearing` and `center` props are not explicitly provided, their value will be determined by the App Config object.
- View Selector visibility is now configurable through the App Config object.

## [1.78.4] - 2025-06-16

### Fixed

- Fixed an issue where the categories list would close when clicking on other UI elements, such as the zoom controls or floor selector.

## [1.78.3] - 2025-06-12

### Fixed

- Fixed an issue where a slow route request would risk override a later, faster one, resulting in the shown route suddenly shifting to an unexpected one.

## [1.78.2] - 2025-06-12

### Fixed

- Made the header in location details view sticky to improve navigation experience while scrolling

## [1.78.1] - 2025-06-11

### Fixed

- Various layout issues with the Bottom Sheet and Sheet components by cleaning up the internal interface.

## [1.78.0] - 2025-06-05

### Added

- Add support for Chinese language.

## [1.77.0] - 2025-06-04

### Added

- Added view selector component

## [1.76.8] - 2025-06-02

### Fixed

- Upgraded to SDK v4.41.0.

## [1.76.7] - 2025-05-27

### Fixed

- Modal styling issue causing unnecessary scrollbar to appear

## [1.76.6] - 2025-05-27

### Fixed

- Fixed an issue where clicking 'Finish Route' would unexpectedly switch the venue.

## [1.76.5] - 2025-05-22

### Fixed

- Fixed sidebar position when in kiosk mode

### [1.76.4] - 2025-05-15

### Fixed

- Fix bottom sheet not behaving correctly when exiting categories

## [1.76.3] - 2025-05-15

### Fixed

- Upgraded to SDK v4.40.2.

## [1.76.2] - 2025-05-15

### Fixed

- Fix missing gmMapId prop

## [1.76.1] - 2025-05-14

### Fixed

- Improved German translations.

## [1.76.0] - 2025-05-13

### Added

- Add support for displaying Nested Categories.

## [1.75.1] - 2025-05-08

### Fixed

- Downgraded SDK to version 4.39.1

## [1.75.0] - 2025-05-08

### Added

- Rearranged user interface elements and made categories expandable

## [1.74.9] - 2025-05-06

### Fixed

- Fixed sentry version identifiers. Added mapsindoors sdk to sentry ignore list

## [1.74.8] - 2025-05-01

### Fixed

- Upgraded SDK version v4.40.1.

## [1.74.7] - 2025-04-30

### Fixed

- Fixed Sentry error boundaries for MapsIndoorsMap.

## [1.74.6] - 2025-03-31

### Fixed

- Upgraded to SDK v4.39.2.

## [1.74.5] - 2025-03-26

### Fixed

- Disable sentry logging when running locally.

## [1.74.4] - 2025-03-26

### Fixed

- An issue when `pitch` and `bearing` props would not be respected when `startZoomLevel` prop is present.

## [1.74.3] - 2025-03-26

### Fixed

- An issue when `startZoomLevel` prop would not be respected when using `kioskOriginLocationId` or `locationId` props.

## [1.74.2] - 2025-03-25

### Fixed

- Order of longitude and latitude for the center prop was wrongly documented.

## [1.74.1] - 2025-03-19

### Fixed

- Fixed query parameter console error.

## [1.74.0] - 2025-03-18

### Added

- New `useAppTitle` prop that specifies if the Map Template should set the document title as defined in the App Config.

## [1.73.0] - 2025-03-17

### Added

- New minZoom value which is 10.
- Fixed an issue when wayfinding would not show the whole route.

## [1.72.3] - 2025-03-13

### Fixed

- Don't snap bottom sheet on small screens to full height when entering Wayfinding in order to make space for selecting Locations on the map.

## [1.72.2] - 2025-03-13

### Fixed

- Fix focus state colors and text.

## [1.72.1] - 2025-03-12

### Fixed

- An issue when `startZoomLevel` prop would not work on zoom level 18.

## [1.72.0] - 2025-03-11

### Added

- Add support for additional location details that can be configured in the CMS

## [1.71.2] - 2025-03-10

### Fixed

- Upgraded to SDK v4.39.0.

## [1.71.1] - 2025-03-04

### Fixed

- An issue when `showRoadNames` prop would not work in some cases.

## [1.71.0] - 2025-02-26

### Added

- In Wayfinding view, is is now possible to click on a MapsIndoors Location on the map to set it as either origin or destination, depending on which field is active (note: to set destination, the destination field must be empty)

## [1.70.0] - 2025-02-20

### Changed

- Removed last step `You have arrived.` from the wayfinding.

## [1.69.2] - 2025-02-19

### Fixed

- When route is Finished, category selected before is now unselected.

## [1.69.1] - 2025-02-18

### Fixed

- The map now correctly zoom to a Location as expected when using the `locationId` or `kioskOriginLocationId` prop.

## [1.69.0] - 2025-02-17

### Added

- Share functionality: From the Location details view the user can now copy a URL or scan a QR code that links to the Location (requires the `supportsUrlParameters` prop to be true).

## [1.68.3] - 2025-02-13

### Fixed

- Fix 2D/3D selector not respecting the primaryColor query parameter

## [1.68.2] - 2025-02-11

### Fixed

- Aligned map-template version in package-lock.

## [1.68.1] - 2025-02-11

### Fixed

- An issue when on initial load map would stop in a random position.

## [1.68.0] - 2025-02-03

### Added

- Added display of 2D models in 3D mode based on app config property

## [1.67.0] - 2025-01-30

### Added

- Added support for `center` property.

## [1.66.7] - 2025-01-29

### Fixed

- Enabled and fixed eslint rules

## [1.66.6] - 2025-01-27

### Fixed

- Upgraded to SDK v4.38.6.

## [1.66.5] - 2025-01-27

### Fixed

- Fixed an issue with `startZoomLevel` prop causing the map starting in a random position.

## [1.66.4] - 2025-01-23

### Fixed

- Fix `miTransitionLevel` prop breaking the React Component package.

## [1.66.3] - 2025-01-23

### Fixed

- Fix package-lock issues.

## [1.66.2] - 2025-01-21

### Fixed

- Upgrade to SDK v.4.38.5.

## [1.66.1] - 2025-01-16

### Fixed

- Removed Create React App dependencies and replaced with standard ESLint rules

## [1.66.0] - 2025-01-16

### Added

- The map now fits to matching Locations when the user clicks/taps on a Category.

## [1.65.3] - 2025-01-15

### Fixed

- Fixed issue of clicking outside of MapsIndoors data to close the Categories tab

## [1.65.2] - 2025-01-13

### Fixed

- An issue where miTransitionLevel is not respected for Mapbox map.

## [1.65.1] - 2025-01-08

### Fixed

- Upgrade to SDK v4.38.3.

## [1.65.0] - 2025-01-08

### Added

- Added functionality to exit location details by clicking outside MapsIndoors data on the map for both Google Maps and Mapbox.

## [1.64.0] - 2025-01-02

### Added

- When panning/zooming to a Location, it will no longer zoom further in than zoom level 22.

## [1.63.0] - 2024-12-12

### Added

- Update "Accessibility" toggle text to "Avoid stairs and escalators"

## [1.62.1] - 2024-12-10

### Fixed

- Fixed bug that would cause a Google Maps map to never show.

## [1.62.0] - 2024-12-10

### Added

- Upgrade SDK version to v4.38.0.

## [1.61.1] - 2024-12-10

### Fixed

- Internal code refactor: The Map Template now uses the MIMap component from the `react-components` package, and the internal map components were removed.

## [1.61.0] - 2024-12-10

### Added

- Limit the maximum number of search results to 100 to improve render performance.

### Fixed

- Fixed a bug where the selected venue (in case no venue was set otherwise) was picked alphabetically by Administrative ID rather than the displayed Venue name.

## [1.60.0] - 2024-12-10

### Added

- Upgrade UI on the Wayfinding page.

## [1.59.0] - 2024-11-26

### Added

- Upgrade SDK version to v4.37.1.

## [1.58.0] - 2024-10-28

### Added

- Added new boolean prop `searchExternalLocations` for searches performed in the Wayfinding mode. If set to true, Mapbox/Google places will be displayed depending on the Map Provider you are using. If set to false, the results returned will only be MapsIndoors results. The default is false.

## [1.57.0] - 2024-10-22

### Added

- Upgrade SDK version to v4.36.3.

## [1.56.0] - 2024-10-21

### Added

- Added new boolean prop `searchExternalLocations` for searches performed in the Wayfinding mode. If set to true, Mapbox/Google places will be displayed depending on the Map Provider you are using. If set to false, the results returned will only be MapsIndoors results. The default is true.

## [1.55.2] - 2024-10-18

### Fixed

- Simplify documentation on the README files.

## [1.55.1] - 2024-10-17

### Fixed

- Mitigate memory leaks by cleaning up component state when unmounting.

## [1.55.0] - 2024-09-19

### Added

- Added support for dutch language.

## [1.54.7] - 2024-09-12

### Fixed

- Fix bug where wayfinding steps were misaligned.

## [1.54.6] - 2024-09-03

### Fixed

- Resolved an issue where kiosk scroll buttons were sometimes disabled, preventing users from clicking them.

## [1.54.5] - 2024-08-29

### Fixed

- Fix bug where 2D geometry was not always shown.

## [1.54.4] - 2024-08-14

### Fixed

- Fixed bug where pitch property was not respected in case 2D/3D switch was not shown.

## [1.54.3] - 2024-08-06

### Added

- Upgraded to MapsIndoors SDK v4.36.1.
- Upgraded to mapbox-gl v3.5.2.

## [1.54.2] - 2024-07-31

### Fixed

- Fixed various bugs related to the venues and 2D geometry.

## [1.54.1] - 2024-07-30

### Fixed

- Horizontal scroll buttons are not being properly disabled/enabled when necessary.

## [1.54.0] - 2024-07-04

### Added

- Expose the MapsIndoors instance so it can be used from outside.

## [1.53.1] - 2024-07-02

### Fixed

- Wayfinding 'Go' button is now disabled until route is fetched and ready to be displayed.

## [1.53.0] - 2024-07-01

### Added

- Add support for new parameter `showExternalIDs` which determines if the Location details should show the External ID or not.

## [1.52.0] - 2024-06-19

### Added

- Changed the order of how categories are displayed. Now their order is dictated by AppConfig.

## [1.51.1] - 2024-06-18

### Fixed

- Fixed issue where MapsIndoors data could be wrongly shown in the default language in case the given IETF language string consisted of more than a primary language subtag.

## [1.51.0] - 2024-06-17

### Added

- Added new property `showRoadNames`: A boolean parameter that dictates whether Mapbox road names should be shown. By default, Mapbox road names are hidden when MapsIndoors data is shown. It is dictated by `mi-transition-level` which default value is 17.

## [1.50.0] - 2024-06-17

### Added

- Added missing props `searchAllVenues` and `language` when creating the QR code URL.

## [1.49.0] - 2024-06-17

### Added

- Add support for Italian and Spanish languages.

## [1.48.2] - 2024-06-14

### Fixed

- Fixed an issue where the text in the Legend Information Modal in the Kiosk mode did not follow the expected formatting.

## [1.48.1] - 2024-06-14

### Fixed

- Fixed an issue with clearing search input causing console errors.

## [1.48.0] - 2024-06-13

### Added

- Add 2D/3D visibility switch component which can only be visible if the `mapbox`, `3dwalls` and `floorplan` modules are enabled in the CMS.

## [1.47.0] - 2024-06-12

### Added

- Upgraded to MapsIndoors SDK v4.35.0

## [1.46.0] - 2024-05-23

### Added

- Added new property `hideNonMatches` which determines whether the locations on the map should be filtered (only show the matched locations and hide the rest) or highlighted (show all locations and highlight the matched ones with a red dot by default). If set to true, the locations will be filtered.

## [1.45.0] - 2024-05-15

### Added

- Update the default behaviour to hide the External IDs when searching for locations.

## [1.44.3] - 2024-05-15

### Fixed

- Fixed QR code not working on GCS hosted solutions.

## [1.44.2] - 2024-04-25

### Fixed

- Fixed bottom sheet jumping outside the viewport when selecting a category.

## [1.44.1] - 2024-04-23

### Fixed

- Add missing `useKeyboard` prop from the `webcomponent.js` file

## [1.44.0] - 2024-04-16

### Added

- Update SDK and Mapbox version.

## [1.43.1] - 2024-04-08

### Fixed

- Fix the venue not updating correctly on the map.

## [1.43.0] - 2024-03-26

### Added

- Add support for new parameter `searchAllVenues` which searches across all venues in one solution.
- Change the default behaviour to search in one venue.

## [1.42.0] - 2024-03-26

### Added

- Enhance the visual representation of `non-selectable` locations in the search results list.

## [1.41.0] - 2024-03-19

### Added

- Added Custom Element definition to Web Component generation file. This means you can avoid inline scripting, and only load a single JS-file from a CDN to get up and running with the Map Template Web Component

## [1.40.0] - 2024-03-06

### Added

- Added Sentry for Error Logging and Performance Metrics

## [1.39.1] - 2024-03-04

### Added

- Added docs for `category` prop.

## [1.39.0] - 2024-02-29

### Added

- Added legend modal to the kiosk.

## [1.38.1] - 2024-02-28

### Fixed

- Added missing `language` prop to web component.

## [1.38.0] - 2024-02-28

### Added

- Added support for `category` property.

## [1.37.1] - 2024-02-26

### Fixed

- Fix size of the images on the Location Details page.

## [1.37.0] - 2024-02-22

### Added

- Remove hover from non-selectable locations.

## [1.36.4] - 2024-02-20

### Fixed

- Fixed Map Template height issue when running on WebView on iOS.

## [1.36.3] - 2024-02-19

### Added

- Added integrity hash to SDK script tag.

## [1.36.2] - 2024-02-15

### Added

- Upgraded to MapsIndoors SDK v4.30.0

## [1.36.1] - 2024-02-15

### Added

- Updated to MapsIndoors SDK v4.29.3

## [1.36.0] - 2024-02-13

### Added

- Added support for `miTransitionLevel` property.

## [1.35.1] - 2024-02-12

### Fixed

- Fixed QR code URL to work with different paths.

## [1.35.0] - 2024-02-08

### Added

- Hide zoom controls from mobile view.

## [1.34.1] - 2024-02-07

### Fixed

- Fixed QR code error.

## [1.34.0] - 2024-02-07

### Added

- Added support for searching for locations within the same venue when in kiosk mode.

## [1.33.4] - 2024-02-07

### Fixed

- Fixed accessibility state not resetting when using the timeout property.

## [1.33.3] - 2024-02-07

### Fixed

- Fixed search results state not resetting when using the timeout property.

## [1.33.2] - 2024-02-07

### Fixed

- Fixed error when scanning the QR code.

## [1.33.1] - 2024-02-02

### Added

- Added documentation for the kiosk properties.

## [1.33.0] - 2024-01-30

### Added

- Added vertical scroll buttons to the search results list
- Added horizontal scroll buttons to the categories list

## [1.32.0] - 2024-01-24

### Added

- Updated to MapsIndoors SDK v4.29.0

## [1.31.3] - 2024-01-24

### Fixed

- Fixed a bug where map would not always pan to a Location when clicked on it in a list of search results.

## [1.31.2] - 2024-01-23

### Fixed

- Fixed the directions not working on a mobile device.

## [1.31.1] - 2024-01-22

### Fixed

- Updated default values for `apiKey` and `venue` in the Map Template.

## [1.31.0] - 2024-01-22

### Added

- Map Template is using Mapbox GL JS 3.

## [1.30.0] - 2024-01-22

### Added

- Added support for a `timeout` property that can be used to reset the map and the UI to initial state after some seconds of inactivity.
- Updated directions design.

## [1.29.1] - 2024-01-22

### Fixed

- Fixed resetting the origin location when exiting the Wayfinding page.

## [1.29.0] - 2024-01-11

### Added

- Added support for loading Wayfinding view when having `directionsFrom` prop.

## [1.28.1] - 2024-01-10

### Fixed

- Fixed hosting of default logo to be on Amazon S3 bucket instead of assets folder.

## [1.28.0] - 2024-01-10

### Added

- Add support for using virtual keyboard by having `useKeyboard` property in Kiosk mode.

## [1.27.0] - 2024-01-08

### Added

- Add zoom control buttons for Mapbox and Google Maps.

## [1.26.0] - 2023-12-20

### Added

- Add support for French, German and Danish languages. The browser language is used to pick one of those, and it can also be forced with a new `language` property.

## [1.25.0] - 2023-12-18

### Added

- Added support for having QR code button when getting directions in Kiosk mode.

## [1.24.1] - 2023-12-14

### Fixed

- Fixed `startZoomLevel`, `pitch` and `bearing` properties not working together with other parameters.

## [1.24.0] - 2023-12-11

### Added

- New prop, `useMapProviderModule`: When set to true, the modules in the MapsIndoors Solution will be used to determine which map type to use.

## [1.23.0] - 2023-12-06

### Added

- Add support showing directions immediately after selecting a location in a Kiosk mode.

## [1.22.0] - 2023-12-06

### Added

- Add support for having one external ID.

## [1.21.0] - 2023-11-30

### Added

- It is now possible to set and use a Mapbox Access Token or Google Maps API key from the MapsIndoors App Config.

## [1.20.2] - 2023-11-29

### Added

- Upgrade to MapsIndoors JavaScript SDK v4.26.3.

## [1.20.1] - 2023-11-28

### Added

- Upgrade to MapsIndoors JavaScript SDK v4.26.2.

## [1.20.0] - 2023-11-27

### Added

- Add functionality for hiding venue selector and my position elements in a kiosk context.

## [1.19.0] - 2023-11-27

### Added

- Upgrade to MapsIndoors JavaScript SDK v4.26.1.

## [1.18.0] - 2023-11-17

### Added

- Added support for having `kioskOriginLocationId` property.
- Adjust UI to center the sidebar based on the `kioskOriginLocationId` property.

## [1.17.1] - 2023-11-15

### Fixed

- Bundling the exported Web Component into one file instead of several chunks to mitigate slow loading times when using the Web Component.

## [1.17.0] - 2023-11-06

### Added

- Added support for filter, search and highlight features from the SDK.
- Implemented functionality for selecting a location and centering it on the map.

### Fixed

- Fixed floor selector not updating when exiting directions.
- Fixed floor selector not updating when selecting a location on a different floor.

## [1.16.0] - 2023-10-09

### Added

- Added support for searching for Mapbox places in the Wayfinding.

## [1.15.1] - 2023-10-06

### Fixed

- Added latest version of the MI Components.

## [1.15.0] - 2023-10-06

### Added

- Added support for tilt and rotation properties.

## [1.14.2] - 2023-10-05

### Fixed

- Fixed bottom sheet not being fully visible on mobile devices.

## [1.14.1] - 2023-09-28

### Fixed

- Fixed outdated version of the SDK.

## [1.14.0] - 2023-09-27

### Added

- Upgrade to MapsIndoors JavaScript SDK v4.24.7 which enables the possibility of zooming to level 25 on Mapbox where applicable.

## [1.13.0] - 2023-09-19

### Added

- Make a `Use My Position` option in the Wayfinding.

## [1.12.3] - 2023-09-11

### Fixed

- Fixed wrong usage of clear function on localStorage.

## [1.12.2] - 2023-09-04

### Fixed

- Fixed documentation for the My Position component.

## [1.12.1] - 2023-09-04

### Fixed

- Fixed My Position URL parameter not working.

## [1.12.0] - 2023-08-24

### Added

- Added support for Google Maps Map ID prop.

## [1.11.2] - 2023-08-23

### Fixed

- Upgrade to MapsIndoors JavaScript SDK v4.24.6.

## [1.11.1] - 2023-08-17

### Fixed

- Fixed documentation formatting on npm.

## [1.11.0] - 2023-08-16

### Added

- Add support for having URL parameters on the Web Component and the React Component.

## [1.10.0] - 2023-08-16

### Added

- Add support for hiding the visibility of External IDs by default on the Location Details and Directions page.

## [1.9.4] - 2023-08-07

### Fixed

- Refactored inefficient use of private variable.

## [1.9.3] - 2023-08-03

### Fixed

- Upgraded to MapsIndoors JavaScript SDK v4.24.4 and remove behavior that is now default in the SDK regarding labels for Buildings and Venues.

## [1.9.2] - 2023-08-03

### Fixed

- Fixed `startZoomLevel` query parameter not working on Google Maps.

## [1.9.1] - 2023-08-03

### Fixed

- Fixed error message appearing in weird states on Google Maps.

## [1.9.0] - 2023-08-01

### Added

- Added turn-by-turn directions in folded-out view.

## [1.8.3] - 2023-08-01

### Fixed

- Fixed Floor Selector visibility on the Directions mode.

## [1.8.2] - 2023-08-01

### Fixed

- Fixed search results not being scrollable on Safari.

## [1.8.1] - 2023-08-01

### Fixed

- Fixed My Position button not working on the Wayfinding.

## [1.8.0] - 2023-07-12

### Added

- Upgrade SDK version.

## [1.7.2] - 2023-07-11

### Fixed

- Fix category icons not being shown on the first load.

## [1.7.1] - 2023-07-11

### Fixed

- Replace mapsindoors global variable.

## [1.7.0] - 2023-07-11

### Added

- Implemented the new mi-floor-selector and mi-my-position Web Components for Google Maps.
- New layout for the mi-floor-selector and mi-my-position Web Components for Mapbox and Google Maps.

## [1.6.0] - 2023-07-10

### Added

- Added support for loading MapsIndoors JavaScript SDK if not already available.

## [1.5.1] - 2023-07-10

### Fixed

- Fixed multiple routes shown simultaneously.

## [1.5.0] - 2023-07-07

### Added

- Implemented the new mi-floor-selector and mi-my-position Web Components for Mapbox.

## [1.4.3] - 2023-07-04

### Fixed

- Changed error message on the Wayfinding page.

## [1.4.2] - 2023-07-03

### Fixed

- Fixed visibility of multiple modals.

## [1.4.1] - 2023-07-03

### Fixed

- Upgraded to the latest SDK version.
- Fix typo in the README file.

## [1.4.0] - 2023-07-03

### Added

- Added destination step to the directions.

## [1.3.4] - 2023-06-27

### Fixed

- Fixed "janky" animation on the splash screen.

## [1.3.3] - 2023-06-26

### Fixed

- Removed unwanted visibility of venue and building labels.

## [1.3.2] - 2023-06-26

### Added

- Added support for changing the primary color property throughout the whole app.

## [1.3.1] - 2023-06-14

### Fixed

- Fixed showing error message when no results are found.

## [1.3.0] - 2023-06-12

### Added

- Update UI design throughout the app.

## [1.2.0] - 2023-06-12

### Added

- The Map Template now uses [Recoil](https://recoiljs.org/) to manage state.

### Fixed

- Fix crash in the Wayfinding component when having `My Position` enabled.

## [1.1.1] - 2023-06-08

### Fixed

- Fix missing prop for `startZoomLevel`.

## [1.1.0] - 2023-06-08

### Added

- Support for driving and biking transportation modes.
- Support for having startZoomLevel override locationId property.

### Fixed

- Closing button not being clickable on the Directions page.
- Resizing of the sheet/modal when no categories are set.

