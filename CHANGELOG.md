## Unreleased

### Added

- `<HeraldAnchor id="log-workout">` registers its children as a tooltip anchor (on mount and layout, removed on unmount), through an invisible stand-in view over the window on iOS and Android. Before, tooltip campaigns never showed in React Native apps.

### Fixed

- Android: a value that isn't an object where one is expected (`identify(id, null)` from plain JavaScript) is ignored instead of crashing the app, as on iOS.

## 0.6.0

Released 2026-12-08. First public release: a TurboModule (New Architecture) over the Herald iOS and Android SDKs 0.7.0, with configure, identity, events, attributes, push permission and tokens, data control, content cards, an in-app message handler, banners and experiences. On npm since 2026-12-09: `npm install @runherald/react-native`.
