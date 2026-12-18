# Contributing

Contributions are always welcome, no matter how large or small!

We want this community to be friendly and respectful to each other. Please follow it in all your interactions with the project. Before contributing, please read the [code of conduct](./CODE_OF_CONDUCT.md).

## Development workflow

This project is a monorepo managed using [Yarn workspaces](https://yarnpkg.com/features/workspaces). It contains the following packages:

- The library package in the root directory.
- An example app in the `example/` directory.

To get started with the project, make sure you have the correct version of [Node.js](https://nodejs.org/) installed. See the [`.nvmrc`](./.nvmrc) file for the version used in this project.

Run `yarn` in the root directory to install the required dependencies for each package:

```sh
yarn
```

> Since the project relies on Yarn workspaces, you cannot use [`npm`](https://github.com/npm/cli) for development without manually migrating.

<% if (project.moduleConfig === 'nitro-modules' || project.viewConfig === 'nitro-view') { -%>
This project uses Nitro Modules. If you're not familiar with how Nitro works, make sure to check the [Nitro Modules Docs](https://nitro.margelo.com/).

You need to run [Nitrogen](https://nitro.margelo.com/docs/nitrogen) to generate the boilerplate code required for this project. The example app will not build without this step.

Run **Nitrogen** in following cases:

- When you make changes to any `*.nitro.ts` files.
- When running the project for the first time (since the generated files are not committed to the repository).

To invoke **Nitrogen**, use the following command:

```sh
yarn nitrogen
```

<% } -%>
<% if ((example === 'vanilla' || example === 'expo') && (project.moduleConfig === 'turbo-modules' || project.viewConfig === 'fabric-view')) { -%>
<% if (example === 'vanilla') { -%>If `example/ios/<%- project.name -%>Example.xcodeproj/.spm-injected.json` exists, the<% } else { -%>The<% } -%> example app uses [Swift Package Manager (SwiftPM)](https://reactnative.dev/blog/2026/12/09/react-native-0.89#swift-package-manager-default-for-new-projects) for iOS. <% if (example === 'vanilla') { -%>The repository omits the SwiftPM build files. For SwiftPM builds, run<% } else { -%>Expo prebuild generates the `example/ios` folder and sets up SwiftPM. It needs CocoaPods (`pod`) on PATH. Run<% } -%> this command after cloning the project or changing native dependencies:

```sh
yarn example <%- example === 'vanilla' ? 'react-native spm' : 'expo prebuild --platform ios' %>
```

<% } -%>
The [example app](/example/) demonstrates usage of the library. You need to run it to test any changes you make.

It is configured to use the local version of the library, so any changes you make to the library's source code will be reflected in the example app. Changes to the library's JavaScript code will be reflected in the example app without a rebuild, but native code changes will require a rebuild of the example app.

<% if (project.native) { -%>
To edit native code, open `example/android` in Android Studio or `example/ios` in Xcode. <% if ((example === 'vanilla' || example === 'expo') && (project.moduleConfig === 'turbo-modules' || project.viewConfig === 'fabric-view')) { -%>
<% if (example === 'vanilla') { -%>If the example app uses SwiftPM, open<% } else { -%>Open<% } -%> `example/ios/<%- project.name -%>Example.xcodeproj` in Xcode and look under `Package Dependencies > <%- project.swiftpmName -%>` for the Objective-C<% if (project.cpp) { -%> and C++<% } -%> files.<% if (example === 'vanilla') { -%> If it uses CocoaPods, open `example/ios/<%- project.name -%>Example.xcworkspace` and look under `Pods > Development Pods > <%- project.slug -%>`.<% } %>
<% } else { -%>
To edit the Objective-C or Swift files, open `example/ios/<%- project.name -%>Example.xcworkspace` in Xcode and look under `Pods > Development Pods > <%- project.slug -%>`.
<% } -%>

To edit the Java or Kotlin files, open `example/android` in Android studio and find the source files at `<%- project.identifier -%>` under `Android`.

<% } -%>
You can use various commands from the root directory to work with the project.

To start the packager:

```sh
yarn example start
```

To run the example app on Android:

```sh
yarn example android
```

To run the example app on iOS:

```sh
yarn example ios
```

<% if (example === 'expo' || tools.includes('vite')) { -%>
To run the example app on Web:

```sh
yarn example web
```

<% } -%>
Make sure your code passes TypeScript:

```sh
yarn typecheck
```

<% if (tools.includes('eslint')) { -%>
To check for linting errors, run the following:

```sh
yarn lint
```

To fix formatting errors, run the following:

```sh
yarn lint --fix
```

<% } -%>
<% if (tools.includes('jest')) { -%>
Remember to add tests for your change if possible. Run the unit tests by:

```sh
yarn test
```

<% } -%>
<% if (tools.includes('lefthook')) { -%>

### Commit message convention

We follow the [conventional commits specification](https://www.conventionalcommits.org/en) for our commit messages:

- `fix`: bug fixes, e.g. fix crash due to deprecated method.
- `feat`: new features, e.g. add new method to the module.
- `refactor`: code refactor, e.g. migrate from class components to hooks.
- `docs`: changes into documentation, e.g. add usage example for the module.
- `test`: adding or updating tests, e.g. add integration tests using detox.
- `chore`: tooling changes, e.g. change CI config.

Our pre-commit hooks verify that your commit message matches this format when committing.
<% } -%>

<% if (tools.includes('release-it')) { -%>

### Publishing to npm

We use [release-it](https://github.com/release-it/release-it) to make it easier to publish new versions. It handles common tasks like bumping version based on semver, creating tags and releases etc.

To publish new versions, run the following:

```sh
yarn release
```

<% } -%>

### Scripts

The `package.json` file contains various scripts for common tasks:

- `yarn`: setup project by installing dependencies.
- `yarn typecheck`: type-check files with TypeScript.
  <%_ if (tools.includes('eslint')) { -%>
- `yarn lint`: lint files with [ESLint](https://eslint.org/).
  <%_ } -%>
  <%_ if (tools.includes('jest')) { -%>
- `yarn test`: run unit tests with [Jest](https://jestjs.io/).
  <%_ } -%>
- `yarn example start`: start the Metro server for the example app.
- `yarn example android`: run the example app on Android.
- `yarn example ios`: run the example app on iOS.
  <%_ if (example === 'expo' || tools.includes('vite')) { -%>
- `yarn example web`: run the example app on Web.
- `yarn example build:web`: build the example app for Web.
  <%_ } -%>

### Sending a pull request

> **Working on your first pull request?** You can learn how from this _free_ series: [How to Contribute to an Open Source Project on GitHub](https://app.egghead.io/playlists/how-to-contribute-to-an-open-source-project-on-github).

When you're sending a pull request:

- Prefer small pull requests focused on one change.
- Verify that linters and tests are passing.
- Review the documentation to make sure it looks good.
- Follow the pull request template when opening a pull request.
- For pull requests that change the API or implementation, discuss with maintainers first by opening an issue.
