import SwiftUI

@main
struct ZaporizhzhiaApp: App {
    var body: some Scene {
        WindowGroup {
            GameView()
                .ignoresSafeArea()
                .statusBarHidden()
                .persistentSystemOverlays(.hidden)
                // The thumbs steer from the lower corners: the first swipe there belongs to the game.
                .defersSystemGestures(on: .all)
                .background(Color("Background").ignoresSafeArea())
        }
    }
}

struct GameView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> GameViewController { GameViewController() }
    func updateUIViewController(_ controller: GameViewController, context: Context) {}
}
