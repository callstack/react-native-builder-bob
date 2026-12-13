// swift-tools-version: 6.0
import Foundation
import PackageDescription

let package = Package(
    name: "<%- project.name -%>",
    platforms: [.iOS("15.1")],
    products: [
        .library(name: "<%- project.name -%>", targets: ["<%- project.name -%>"]),
    ],
    dependencies: [
        .package(name: "ReactNative", path: "../../../../xcframeworks"),
        .package(name: "React-GeneratedCode", path: "../../../ios"),
    ],
    targets: [
        .target(
            name: "<%- project.name -%>",
            dependencies: [
                .product(name: "ReactHeaders", package: "ReactNative"),
                .product(name: "ReactNativeHeaders", package: "ReactNative"),
                .product(name: "ReactNativeDependenciesHeaders", package: "ReactNative"),
                .product(name: "ReactAppHeaders", package: "React-GeneratedCode"),
            ],
            path: ".",
            // FIXME: SwiftPM scans for resources outside `sources` too.
            // Exclude these folders to prevent "multiple resources named ..." in the example app.
            // Skip missing folders to avoid warnings. The published package omits both folders.
            exclude: ["example", "node_modules"].filter {
                FileManager.default.fileExists(atPath: "\(Context.packageDirectory)/\($0)")
            },
<% if (project.cpp) { -%>
            sources: ["ios", "cpp"],
<% } else { -%>
            sources: ["ios"],
<% } -%>
            // FIXME: Use an existing folder in place of SwiftPM's default `include` folder.
            // With `ios`, SwiftPM picks the header named after the target as the umbrella header.
            // SwiftPM rejects subfolders next to that header.
            // Only the library's sources use these headers, as with `private_header_files` in the podspec.
            publicHeadersPath: ".",
            cxxSettings: [
<% if (project.cpp) { -%>
                .headerSearchPath("cpp"),
<% } -%>
                // Match the prebuilt React framework's defines so Release builds link.
                .define("DEBUG", .when(configuration: .debug)),
                .define("NDEBUG", .when(configuration: .release)),
            ]
        ),
    ],
    cxxLanguageStandard: .cxx20
)
