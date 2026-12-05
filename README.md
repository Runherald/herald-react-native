# @herald/react-native

React Native wrapper for the Herald iOS ([herald-ios](https://github.com/ender1311/herald-ios)) and Android
([herald-android](https://github.com/ender1311/herald-android)) SDKs. It is a TurboModule (New Architecture) and a
thin layer: every call goes to the native SDK, and in-app messages are drawn by the native default views.

Guide: [Quickstart: React Native](https://heraldsdk.com/docs/overview/quickstart-react-native).

## Install (from git)

The package is not on npm yet (`"private": true` in `package.json` guards against an accidental publish).

```sh
# pnpm: a folder of a git repository
pnpm add "github:ender1311/herald#path:/sdks/react-native"

# npm or Yarn: pack a checkout, then install the tarball
(cd herald/sdks/react-native && npm pack)
npm install ./herald/sdks/react-native/herald-react-native-0.6.0.tgz
```

Requirements: React Native 0.88+ (the version built and tested) with the New Architecture; iOS 16 (`platform :ios, '16.0'` in the Podfile);
Android `minSdkVersion` 26. The podspec pulls `HeraldSDK` and `HeraldUI` 0.6.x through React Native's
`spm_dependency`; the Android library depends on `herald-core` and `herald-ui` 0.6.0 from JitPack.

## What it wraps

`configure`, `identify`, `setUserToken`, `reset`, `heraldId`, `experience` (needs the native SDKs 0.7.0), `track`, `screen`, `trackPurchase`, `setAttribute(s)`,
`setEmail`, `setPhone`, `setSubscription`, `requestPushAuthorization`, `setPushToken`, `flush`, `setEnabled`,
`isEnabled`, `wipeData`, `refreshContentCards`, `getContentCards`, `addContentCardsListener`, `logImpression`,
`logClick`, `logDismissal` (cards), `setInAppMessageHandler` and `showNext`.

Push token registration (iOS) and push tap handling (both platforms) stay in native code, because they happen before
JavaScript loads; on Android, call `Herald.configure` natively in `MainApplication.onCreate`. Live Activities, push
stories, geofences, consent, location and the debug calls are native only for now. The quickstart has details.

Objects cross the bridge as JSON strings (`src/NativeHeraldReactNative.ts`), parsed by the native SDKs' own types.
The in-app handler works through the native delegate: it answers `later` at once, sends the message to JavaScript,
and applies the answer with `showNext()`.

## Develop

Uses Yarn 4 through Corepack (`packageManager` in `package.json`; Corepack ships with Node 22 and is installed
separately on Node 25+, `npm install -g corepack`):

```sh
cd sdks/react-native
corepack yarn install
corepack yarn test        # Jest, native module mocked
corepack yarn typecheck   # tsc, package and sample app
swift test                # iOS bridge's in-app decision logic (Package.swift, macOS)
(cd example/android && ./gradlew :herald_react-native:testDebugUnitTest)  # Android bridge: options, JSON, decisions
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

Not done yet; Dan's step. To publish to npm: remove `"private": true`, set `version` to the native SDK version it
wraps, and run `npm publish --access public` from this folder (the `files` list ships `src`, `android`, `ios` and the
podspec). The package ships TypeScript source, which Metro compiles.

License: Apache 2.0.
