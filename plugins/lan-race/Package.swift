// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "CapacitorLanRace",
    platforms: [.iOS(.v16)],
    products: [
        .library(name: "CapacitorLanRace", targets: ["LanRacePlugin"])
    ],
    dependencies: [
        .package(url: "https://github.com/ionic-team/capacitor.git", from: "9.0.0")
    ],
    targets: [
        .target(
            name: "LanRacePlugin",
            dependencies: [.product(name: "Capacitor", package: "capacitor")],
            path: "ios/Sources/LanRacePlugin")
    ]
)
