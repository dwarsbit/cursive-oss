// Quick note on the app's icon (touch and hold), a Home Screen quick action from Info.plist.
//
// tao, the window library under Tauri, has no code for quick actions, so this adds it to tao's
// delegates once they exist: it opens the app's own address, `com.dwarsbit.cursive:/quick-note`,
// which reaches src/shortcut.rs as any other address does. Android's shortcut opens the same one.

#import <UIKit/UIKit.h>
#import <objc/runtime.h>

static BOOL openQuickNote(UIApplicationShortcutItem *item) {
  if (![item.type isEqualToString:@"com.dwarsbit.cursive.quick-note"]) return NO;
  UIApplication *app = UIApplication.sharedApplication;
  NSURL *address = [NSURL URLWithString:@"com.dwarsbit.cursive:/quick-note"];
  return [app.delegate application:app openURL:address options:@{}];
}

/// Tapped while the app runs; without scenes, also when the tap starts the app.
static void performAction(id, SEL, id, UIApplicationShortcutItem *item, void (^done)(BOOL)) {
  BOOL opened = openQuickNote(item);
  if (done) done(opened);
}

/// With scenes, the tap that starts the app comes with the scene.
static void addToScenes(void) {
  Class scenes = objc_getClass("TaoSceneDelegate");
  if (!scenes) return;
  class_addMethod(scenes, @selector(windowScene:performActionForShortcutItem:completionHandler:),
                  (IMP)performAction, "v@:@@@?");

  SEL connect = @selector(scene:willConnectToSession:options:);
  Method method = class_getInstanceMethod(scenes, connect);
  if (!method) return;
  auto original = (void (*)(id, SEL, UIScene *, UISceneSession *, UISceneConnectionOptions *))
      method_getImplementation(method);
  method_setImplementation(
      method, imp_implementationWithBlock(^(id delegate, UIScene *scene, UISceneSession *session,
                                            UISceneConnectionOptions *options) {
        original(delegate, connect, scene, session, options);
        if (options.shortcutItem) openQuickNote(options.shortcutItem);
      }));
}

@interface QuickAction : NSObject
@end

@implementation QuickAction

+ (void)load {
  [NSNotificationCenter.defaultCenter
      addObserverForName:UIApplicationDidFinishLaunchingNotification
                  object:nil
                   queue:nil
              usingBlock:^(NSNotification *) {
                class_addMethod(
                    [UIApplication.sharedApplication.delegate class],
                    @selector(application:performActionForShortcutItem:completionHandler:),
                    (IMP)performAction, "v@:@@@?");
                addToScenes();
              }];
}

@end
