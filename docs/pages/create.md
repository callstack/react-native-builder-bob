---
title: Scaffold a React Native library
---

If you want to create your own React Native library, scaffolding the project can be a daunting task. `create-react-native-library` can scaffold a new project for you with all the necessary tools configured.

## Features

- Minimal boilerplate for libraries on which you can build upon
- Example React Native app to test your library code
- [TypeScript](https://www.typescriptlang.org/) to ensure type-safe code and better DX
- Support for [Turbo Modules](https://reactnative.dev/docs/turbo-native-modules-introduction) & [Fabric](https://reactnative.dev/docs/fabric-native-components-introduction)
- Support for [Kotlin](https://kotlinlang.org/) on Android & [Swift](https://developer.apple.com/swift/) on iOS
- Example apps with [Community CLI](https://github.com/react-native-community/cli), [Expo](https://expo.dev/) or [React Native Test App](https://github.com/microsoft/react-native-test-app)
- Support for Web with [Expo Web](https://docs.expo.dev/workflow/web/) or [Vite](https://vitejs.dev/)
- [ESLint](https://eslint.org/), [Prettier](https://prettier.io/), [TypeScript](https://www.typescriptlang.org/), [Lefthook](https://github.com/evilmartians/lefthook) and [Release It](https://github.com/release-it/release-it) pre-configured
- [`react-native-builder-bob`](./build.md) pre-configured to compile your files
- [GitHub Actions](https://github.com/features/actions) pre-configured to run tests and lint on the CI

## Usage

To create new project, run the following:

```sh
npx create-react-native-library@latest awesome-library
```

This will ask you a few questions about your project and generate a new project in a folder named `awesome-library`.

![Demo](../assets/create-react-native-library.svg)

After the project is created, you can find the development workflow in the generated `CONTRIBUTING.md` file.

> Note: If you want to create a library using the legacy native modules and view APIs instead of the new architecture, you can use the `0.49.8` version of `create-react-native-library`: `npx create-react-native-library@0.49.8 awesome-library`.

## Local library

While the default templates are for libraries that are published to npm, you can also create a local library that is not published but used locally in your app.

You'd typically use a local library when:

- You're building a native library for your app and don't want to publish it to npm.
- You want to be able to easily copy the library to other projects.
- You're in a monorepo and want to keep the library code in the same repository as the app.
- You're using Expo, but want to use vanilla React Native API for native modules and components.

The structure of the app with a local library may look like this:

```sh
MyApp
├── node_modules
├── modules              <-- folder for your local libraries
│   └── awesome-library  <-- your local library
├── android
├── ios
├── src
├── index.js
└── package.json
```

If you run `create-react-native-library` in an existing project containing a `package.json`, it'll be automatically detected and you'll be asked if you want to create a local library. You can also pass the `--local` flag to the command to explicitly create a local library:

```sh
npx create-react-native-library@latest awesome-library --local
```

The local library is created outside of the `android` and `ios` folders and makes use of autolinking to integrate with your app. It also doesn't include a separate example app and additional dependencies that are configured in the default templates. This is an alternative approach to the setup mentioned in [React Native docs](https://reactnative.dev).

The advantages of this approach are:

- It's easier to upgrade React Native as you don't need to worry about custom code in `android` and `ios` folders.
- It can be used with [Expo](https://expo.io/) managed projects with custom development client.
- It's easier to copy the library to other projects or publish later if needed.
- The boilerplate for the library doesn't need to be written from scratch.
- It can be used with monorepos where the additional tooling in the default templates may not be needed.

By default, the generated library is automatically linked to the project using `link:` protocol when using [Yarn](https://yarnpkg.com/) and `file:` when using [npm](https://docs.npmjs.com/cli):

```json
"dependencies": {
  "react-native-awesome-library": "link:./modules/awesome-library"
}
```

This creates a symlink to the library under `node_modules` which makes autolinking work. But if you're using a monorepo or have non-standard setup, you'll need to manually set up the package to be linked to your app based on your project setup.

## Swift Package Manager

Generated Turbo Modules and Fabric views include a `Package.swift` for apps that use React Native's [Swift Package Manager (SwiftPM) support](https://reactnative.dev/blog/2026/12/09/react-native-0.89#swift-package-manager-default-for-new-projects). They include a podspec for apps that use CocoaPods.

For these libraries, the example app created with Community CLI is set up to use SwiftPM instead of CocoaPods when the project is created on macOS with CocoaPods (`pod`) on PATH. Otherwise, the example app keeps using CocoaPods. To set up SwiftPM later, install the dependencies, then run this command on macOS with `pod` on PATH:

```sh
yarn example react-native spm add --deintegrate
```

Commit the changes.

The repository omits the SwiftPM build files. After installing dependencies, such as when you create or clone the project, run this command before building the example app:

```sh
yarn example react-native spm
```

The Expo example app uses SwiftPM through `ios.useCocoaPods: false` in `example/app.json`, which needs Expo SDK 59 or newer. Expo prebuild sets up SwiftPM when it generates the `example/ios` folder. It needs `pod` on PATH:

```sh
yarn example expo prebuild --platform ios
```

Limitations:

- Nitro libraries use `react-native-nitro-modules` 0.37, which supports CocoaPods only. They omit `Package.swift` and use CocoaPods in the example app.
- react-native-test-app example apps use CocoaPods.
- SwiftPM support requires React Native 0.89 or newer.
- Apps that use React Native's remote package mode (`RN_SPM_REMOTE_URL`) can't resolve the library. This is a React Native limitation. React Native gives a `Package.swift` shipped in an npm package no way to reference React Native that works in both local and remote mode. The generated `Package.swift` uses the app's local `xcframeworks` package, which these apps don't have.
- SwiftPM requires separate targets for Swift and Objective-C sources. Adding Swift files to a generated Turbo Module or Fabric view breaks the SwiftPM build. To switch the library to CocoaPods, see [Swift with Turbo Modules and Fabric](./swift-new-architecture.md#using-cocoapods-instead-of-swift-package-manager).

## Writing native code

Once the project is created, you can follow the official React Native docs to learn the API for writing native modules and components:

- [Native Modules](https://reactnative.dev/docs/legacy/native-modules-intro)
- [Native UI Components for Android](https://reactnative.dev/docs/legacy/native-components-android)
- [Native UI Components for iOS](https://reactnative.dev/docs/legacy/native-components-ios)
- [Turbo Modules](https://reactnative.dev/docs/turbo-native-modules-introduction)
- [Fabric Components](https://reactnative.dev/docs/fabric-native-components-introduction)

Turbo Modules and Fabric components don't have native support for Swift. If you want to write the iOS implementation in Swift for a Turbo Module or Fabric View, see [Swift with Turbo Modules and Fabric](./swift-new-architecture.md).
