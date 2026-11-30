import UIKit
import Firebase

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
  // 창은 SceneDelegate가 만든다. RNFirebase 메시징(26.4)이 실행 직후 delegate.window를 읽는데,
  // 이 프로퍼티가 없으면 unrecognized selector로 죽으므로 남겨 두고 SceneDelegate가 채운다.
  var window: UIWindow?

  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    if Bundle.main.path(forResource: "GoogleService-Info", ofType: "plist") != nil {
      // https://rnfirebase.io/#configure-firebase-with-ios-credentials-react-native-077
      FirebaseApp.configure()
    } else {
      print("[FIREBASE] Warning: GoogleService-Info.plist not found!")
    }

    return true
  }
}
