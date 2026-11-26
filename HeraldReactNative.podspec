require "json"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))

Pod::Spec.new do |s|
  s.name         = "HeraldReactNative"
  s.version      = package["version"]
  s.summary      = package["description"]
  s.homepage     = package["homepage"]
  s.license      = package["license"]
  s.authors      = package["author"]

  # HeraldSDK needs iOS 16.
  s.platforms    = { :ios => "16.0" }
  s.source       = { :git => "https://github.com/ender1311/herald.git", :tag => "react-native-#{s.version}" }

  s.source_files = "ios/**/*.{h,m,mm,swift}"
  s.private_header_files = "ios/**/*.h"
  s.swift_version = "5.9"
  s.pod_target_xcconfig = { "DEFINES_MODULE" => "YES" }

  # herald-ios is a Swift package; React Native adds it to the Pods project (React Native 0.75 and later).
  spm_dependency(s,
    url: "https://github.com/ender1311/herald-ios.git",
    requirement: { kind: "upToNextMinorVersion", minimumVersion: "0.6.0" },
    products: ["HeraldSDK", "HeraldUI"]
  )

  install_modules_dependencies(s)
end
