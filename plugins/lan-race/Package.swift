// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "CapacitorLanRace",
    platforms: [.iOS(.v16)],
    products: [
        .library(name: "CapacitorLanRace", targets: ["LanRacePlugin"])
    ],
    dependencies: [
        .package(name: "capacitor-ios", path: "../../node_modules/@capacitor/ios")
    ],
    targets: [
        .target(
            name: "LanRacePlugin",
            dependencies: [.product(name: "Capacitor", package: "capacitor-ios")],
            path: "ios/Sources/LanRacePlugin")
    ]
)
