// swift-tools-version: 5.9
// Only for `swift test` of the bridge's pure logic. Apps get the bridge through HeraldReactNative.podspec.
import PackageDescription

let package = Package(
  name: "HeraldReactNativeLogic",
  platforms: [.macOS(.v13)],
  targets: [
    .target(name: "HeraldReactNativeLogic", path: "ios", sources: ["InAppDecisions.swift"]),
    .testTarget(name: "HeraldReactNativeLogicTests", dependencies: ["HeraldReactNativeLogic"], path: "ios-tests"),
  ]
)
