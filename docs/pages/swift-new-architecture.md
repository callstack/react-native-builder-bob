---
title: Swift with Turbo Modules and Fabric
---

For Turbo Modules and Fabric views, React Native expects the iOS entry point to stay in Objective-C. If you want to use Swift, you need to create a separate Swift class for the implementation and update our Objective-C code to act as a thin wrapper that forwards calls to the Swift implementation.

## Adding Swift files

To add Swift files:

- Put the Swift files in the `ios/swift` folder.
- Add an Objective-C header in the `ios/include` folder that declares a protocol for the API of the Swift class.

SwiftPM can't compile Swift and Objective-C files in the same target. So you also need to add a separate target for the Swift files in `Package.swift`:

- Add a target for `ios/swift` that depends on the existing target. Its name needs to be different from the existing target, such as the existing name with `Swift` at the end.
- Add `ios/swift` to the `exclude` list of the existing target.
- Add the new target to the `targets` of the product.

The `products` and `targets` in `Package.swift` then look like this (`<YourTargetName>` is the existing target name in `Package.swift`):

```swift
products: [
  .library(name: "<YourTargetName>", targets: ["<YourTargetName>", "<YourTargetName>Swift"]), // [!code highlight]
],
// ...
targets: [
  .target(
    name: "<YourTargetName>",
    // ...
    exclude: ["example", "node_modules", "ios/swift"].filter { // [!code highlight]
      FileManager.default.fileExists(atPath: "\(Context.packageDirectory)/\($0)")
    },
    // ...
  ),
  // [!code highlight:5]
  .target(
    name: "<YourTargetName>Swift",
    dependencies: ["<YourTargetName>"],
    path: "ios/swift"
  ),
],
```

To make it work with CocoaPods, replace the `private_header_files` line with `public_header_files` for the `ios/include` folder in the podspec:

```ruby
s.private_header_files = "ios/**/*.h" # [!code --]
s.public_header_files = "ios/include/*.h" # [!code ++]
```

## Calling Swift from Objective-C

Swift can be called from Objective-C as long as the API is Objective-C compatible:

- Mark the class or exposed methods with `@objc`
- Give the class an explicit Objective-C name, such as `@objc(<YourProjectName>Impl)`
- Mark the class and exposed methods as `public`
- Inherit from `NSObject` or `UIView`
- Use types that Objective-C can bridge, such as `String`, `NSNumber`, `NSArray`, `NSDictionary`, and `UIColor`

Note that with SwiftPM, Release builds will fail to link if the class isn't `public` even if Debug builds work.

The Objective-C++ wrapper can't import the generated Swift header (`<YourProjectName>-Swift.h`) with SwiftPM. So the API should be declared in the protocol in `ios/include` instead:

- The Swift class should import the protocol with `#if SWIFT_PACKAGE` and conform to it.
- The Objective-C++ wrapper should import the header and declare the Swift class with the protocol without any methods.

## Turbo Modules

To use Swift for a Turbo Module, you can create a Swift class (e.g. `<YourProjectName>Impl`) that contains the actual implementation of your module's methods. Then, update the Objective-C code (`<YourProjectName>.mm`) to use that Swift class.

First, declare the API of the Swift class in a protocol in `ios/include/<YourProjectName>Providing.h`:

```objc
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

@protocol <YourProjectName>Providing <NSObject>
- (NSNumber *)multiply:(double)a b:(double)b;
@end

NS_ASSUME_NONNULL_END
```

Example Swift implementation for a Turbo Module that multiplies two numbers:

```swift
import Foundation
#if SWIFT_PACKAGE
import <YourTargetName>
#endif

@objc(<YourProjectName>Impl)
public final class <YourProjectName>Impl: NSObject, <YourProjectName>Providing {
  @objc
  public func multiply(_ a: Double, b: Double) -> NSNumber {
    NSNumber(value: a * b)
  }
}
```

Then call this implementation from the Objective-C wrapper:

```objc
#import "<YourProjectName>.h"

// Import the protocol and declare the Swift class
// [!code highlight:4]
#import "<YourProjectName>Providing.h"

@interface <YourProjectName>Impl : NSObject <<YourProjectName>Providing>
@end

// Declare a private property for the Swift implementation
// [!code highlight:3]
@implementation <YourProjectName> {
  <YourProjectName>Impl *_impl;
}

// Initialize the Swift class on module creation
// [!code highlight:8]
- (instancetype)init
{
  if (self = [super init]) {
    _impl = [<YourProjectName>Impl new];
  }
  return self;
}

// Call the Swift implementation for the actual implementation
// [!code highlight:4]
- (NSNumber *)multiply:(double)a b:(double)b
{
  return [_impl multiply:a b:b];
}

// Keep rest of the boilerplate for module registration
- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::Native<YourProjectName>SpecJSI>(params);
}

+ (NSString *)moduleName
{
  return @"<YourProjectName>";
}

@end
```

## Fabric Views

To use Swift for a Fabric view, you can create a Swift `UIView` subclass (e.g. `<YourProjectName>ViewImpl`) that contains the actual implementation of your view. Then, update the generated Objective-C code (`<YourProjectName>View.mm`) to use that Swift view.

First, declare the API of the Swift view in a protocol in `ios/include/<YourProjectName>ViewProviding.h`:

```objc
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

NS_SWIFT_UI_ACTOR
@protocol <YourProjectName>ViewProviding <NSObject>
- (void)setColor:(nullable UIColor *)color;
@end

NS_ASSUME_NONNULL_END
```

Example Swift implementation for a Fabric view that applies a `color` prop:

```swift
import UIKit
#if SWIFT_PACKAGE
import <YourTargetName>
#endif

@objc(<YourProjectName>ViewImpl)
public final class <YourProjectName>ViewImpl: UIView, <YourProjectName>ViewProviding {
  @objc
  public func setColor(_ color: UIColor?) {
    backgroundColor = color
  }
}
```

Then call this implementation from the generated Objective-C++ wrapper:

```objc
#import "<YourProjectName>View.h"

// Import the protocol for the Swift view
#import "<YourProjectName>ViewProviding.h" // [!code highlight]

#import <React/RCTConversions.h>

#import <react/renderer/components/<YourProjectName>ViewSpec/ComponentDescriptors.h>
#import <react/renderer/components/<YourProjectName>ViewSpec/Props.h>
#import <react/renderer/components/<YourProjectName>ViewSpec/RCTComponentViewHelpers.h>

#import "RCTFabricComponentsPlugins.h"

using namespace facebook::react;

// Declare the Swift view with the protocol
// [!code highlight:2]
@interface <YourProjectName>ViewImpl : UIView <<YourProjectName>ViewProviding>
@end

// Declare a private property for the Swift view
// [!code highlight:3]
@implementation <YourProjectName>View {
  <YourProjectName>ViewImpl *_view;
}

// Keep the boilerplate for Fabric registration
// [!code highlight:4]
+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<<YourProjectName>ViewComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps =
        std::make_shared<const <YourProjectName>ViewProps>();
    _props = defaultProps;

    // Initialize the Swift view when the Fabric view is created
    _view = [<YourProjectName>ViewImpl new]; // [!code highlight]

    self.contentView = _view;
  }

  return self;
}

- (void)updateProps:(Props::Shared const &)props oldProps:(Props::Shared const &)oldProps
{
  const auto &oldViewProps =
      *std::static_pointer_cast<<YourProjectName>ViewProps const>(_props);
  const auto &newViewProps =
      *std::static_pointer_cast<<YourProjectName>ViewProps const>(props);

  if (oldViewProps.color != newViewProps.color) {
    // Call methods on the Swift view when props are updated
    // It may be necessary to convert some types before passing them to Swift
    [_view setColor:RCTUIColorFromSharedColor(newViewProps.color)]; // [!code highlight]
  }

  [super updateProps:props oldProps:oldProps];
}

@end
```
