import UIKit
import WebKit

/// Shows the live game without browser bars. The game itself is not inside the app,
/// so players get site updates without a new version in the App Store.
final class GameViewController: UIViewController {
    private static let site = "www.vltansky.com"
    private static var start: URL {
        #if DEBUG
        // Test runs add ?telemetry=automation here, so that they do not count as players.
        if let text = UserDefaults.standard.string(forKey: "ZPStartURL"), let url = URL(string: text) { return url }
        #endif
        return URL(string: "https://www.vltansky.com/zp/")!
    }

    private let offline = UIStackView()
    private var downloads: [ObjectIdentifier: URL] = [:]

    private lazy var web: WKWebView = {
        let settings = WKWebViewConfiguration()
        settings.allowsInlineMediaPlayback = true
        settings.mediaTypesRequiringUserActionForPlayback = []
        // The site reads this name in src/appShell.ts: no sign-in and no install offer inside the app.
        let version = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "0"
        settings.applicationNameForUserAgent = "ZaporizhzhiaApp/\(version)"
        let web = WKWebView(frame: .zero, configuration: settings)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.isOpaque = false
        web.backgroundColor = .clear
        web.allowsLinkPreview = false
        web.scrollView.bounces = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        #if DEBUG
        web.isInspectable = true
        #endif
        return web
    }()

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(named: "Background")
        web.frame = view.bounds
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(web)
        addOfflineScreen()
        load()
    }

    private func load() {
        offline.isHidden = true
        web.load(URLRequest(url: Self.start))
    }

    private func addOfflineScreen() {
        let text = UILabel()
        text.text = NSLocalizedString("offline", comment: "")
        text.textColor = .white
        text.font = .preferredFont(forTextStyle: .body)
        text.adjustsFontForContentSizeCategory = true
        text.numberOfLines = 0
        text.textAlignment = .center
        let retry = UIButton(configuration: .filled(), primaryAction: UIAction(title: NSLocalizedString("retry", comment: "")) { [weak self] _ in self?.load() })
        offline.axis = .vertical
        offline.alignment = .center
        offline.spacing = 20
        offline.isHidden = true
        offline.addArrangedSubview(text)
        offline.addArrangedSubview(retry)
        offline.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(offline)
        NSLayoutConstraint.activate([
            offline.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            offline.centerYAnchor.constraint(equalTo: view.centerYAnchor),
            offline.widthAnchor.constraint(lessThanOrEqualTo: view.safeAreaLayoutGuide.widthAnchor, constant: -48)
        ])
    }

    /// Only the game's own pages stay inside. Everything else belongs to Safari or its own app.
    private static func inside(_ url: URL) -> Bool {
        switch url.scheme {
        case "about", "blob", "data": return true
        case "https": return url.host == site && (url.path == "/zp" || url.path.hasPrefix("/zp/"))
        default: return false
        }
    }

    private func failed(_ error: Error) {
        let code = (error as NSError).code
        // A replaced navigation and a link that became a download are not failures.
        if code == NSURLErrorCancelled || (error as NSError).domain == "WebKitErrorDomain" { return }
        offline.isHidden = false
    }

    private func ask(_ message: String, cancel: Bool, done: @escaping (Bool) -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        if cancel { alert.addAction(UIAlertAction(title: NSLocalizedString("cancel", comment: ""), style: .cancel) { _ in done(false) }) }
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in done(true) })
        // WebKit requires an answer even when another sheet is already open.
        if presentedViewController == nil { present(alert, animated: true) } else { done(false) }
    }
}

extension GameViewController: WKNavigationDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        if action.shouldPerformDownload { return decisionHandler(.download) }
        guard let url = action.request.url, action.targetFrame?.isMainFrame ?? true, !Self.inside(url) else { return decisionHandler(.allow) }
        decisionHandler(.cancel)
        // A page may not open other apps by itself, only after a tap.
        if action.navigationType == .linkActivated { UIApplication.shared.open(url) }
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { failed(error) }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { failed(error) }
    // iOS stops the page when memory runs out. The game continues from its last saved place.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }
}

extension GameViewController: WKUIDelegate {
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        // Links for a new tab, the changelog too: loading them here would throw the player out of the city.
        if let url = action.request.url, url.scheme == "https" || url.scheme == "mailto" { UIApplication.shared.open(url) }
        return nil
    }

    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping @MainActor (WKPermissionDecision) -> Void) {
        // iOS still asks the player once, with the text from InfoPlist.strings.
        decisionHandler(origin.host == Self.site && type == .microphone ? .grant : .deny)
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor () -> Void) {
        ask(message, cancel: false) { _ in completionHandler() }
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor (Bool) -> Void) {
        ask(message, cancel: true, done: completionHandler)
    }
}

/// Photos from the game's album: saved to a temporary file, then offered in the share sheet.
extension GameViewController: WKDownloadDelegate {
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping @MainActor (URL?) -> Void) {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let file = folder.appendingPathComponent(suggestedFilename)
        downloads[ObjectIdentifier(download)] = file
        completionHandler(file)
    }

    func downloadDidFinish(_ download: WKDownload) {
        guard let file = downloads.removeValue(forKey: ObjectIdentifier(download)), presentedViewController == nil else { return }
        let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        // iPad shows it as a bubble and crashes without an anchor.
        sheet.popoverPresentationController?.sourceView = view
        sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
        present(sheet, animated: true)
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) { downloads[ObjectIdentifier(download)] = nil }
}
