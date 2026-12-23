# @runherald/react-native

React Native wrapper for the [Herald](https://runherald.com) iOS ([herald-ios](https://github.com/Runherald/herald-ios)) and Android
([herald-android](https://github.com/Runherald/herald-android)) SDKs. It is a TurboModule (New Architecture) and a
thin layer: every call goes to the native SDK, and in-app messages are drawn by the native default views.

Guide: [Quickstart: React Native](https://heraldsdk.com/docs/overview/quickstart-react-native).

## Install

```sh
npm install @runherald/react-native
# or: yarn add / pnpm add @runherald/react-native
```

Requirements: React Native 0.88+ (the version built and tested) with the New Architecture; iOS 16 (`platform :ios, '16.0'` in the Podfile);
Android `minSdkVersion` 26. The podspec pulls `HeraldSDK` and `HeraldUI` 0.8.x (from 0.8.2) through React Native's
`spm_dependency`; the Android library depends on `herald-core` and `herald-ui` 0.8.2 from JitPack.

## What it wraps

`configure`, `identify`, `setUserToken`, `reset`, `heraldId`, `experience` (needs the native SDKs 0.7.0), `track`, `screen`, `trackPurchase`, `setAttribute(s)`,
`setEmail`, `setPhone`, `setSubscription`, `requestPushAuthorization`, `setPushToken`, `flush`, `setEnabled`,
`isEnabled`, `wipeData`, `refreshContentCards`, `getContentCards`, `addContentCardsListener`, `logImpression`,
`logClick`, `logDismissal` (cards), `setInAppMessageHandler` and `showNext`, and a `<HeraldAnchor id="...">` component
for tooltip anchors.

Push token registration (iOS) and push tap handling (both platforms) stay in native code, because they happen before
JavaScript loads; on Android, call `Herald.configure` natively in `MainApplication.onCreate`. Live Activities, push
stories, geofences, consent, location and the debug calls are native only for now. The quickstart has details.

Objects cross the bridge as JSON strings (`src/NativeHeraldReactNative.ts`), parsed by the native SDKs' own types.
The in-app handler works through the native delegate: it answers `later` at once, sends the message to JavaScript,
and applies the answer with `showNext()`.

`HeraldAnchor` measures its children in the window on mount and on layout; the bridge lays an invisible view that
never takes touches over the window at that rect and registers it with the native `registerAnchor`. A scroll doesn't
move it, so use it outside scroll views.

## Develop

Uses Yarn 4 through Corepack (`packageManager` in `package.json`; Corepack ships with Node 22 and is installed
separately on Node 25+, `npm install -g corepack`):

```sh
cd sdks/react-native
corepack yarn install
corepack yarn test        # Jest, native module mocked
corepack yarn typecheck   # tsc, package and sample app
swift test                # iOS bridge's in-app decision logic (Package.swift, macOS)
(cd example/android && ./gradlew :runherald_react-native:testDebugUnitTest)  # Android bridge: options, JSON, decisions
```

Sample app (`example/`, every call above):

```sh
# iOS (CocoaPods through the example's Gemfile; Ruby 3.x)
cd example && bundle install && cd ios && bundle exec pod install
xcodebuild -workspace ReactNativeExample.xcworkspace -scheme ReactNativeExample -sdk iphonesimulator \
  -destination 'generic/platform=iOS Simulator' build CODE_SIGNING_ALLOWED=NO

# Android (JDK 17)
cd example/android && ./gradlew -PreactNativeArchitectures=arm64-v8a assembleDebug
```

Put your app key and endpoint in `example/src/App.tsx` (iOS) and
`example/android/app/src/main/java/herald/reactnative/example/MainApplication.kt` (Android) to run it against
Herald. The repo root's checks (`bun run check`) skip this folder; run the commands above.

## Publishing

Published to npm as `@runherald/react-native`. For a new version, bump `version` and the CHANGELOG, then run
`npm publish --access public` from this folder (the `files` list ships `src`, `android`, `ios` and the
podspec). The package ships TypeScript source, which Metro compiles.

License: Apache 2.0.
