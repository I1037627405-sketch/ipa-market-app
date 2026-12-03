import SwiftUI
import UIKit
import WebKit

/// 加载 app bundle 内置的 site/index.html，并把原生安全区数值注入成 CSS 变量
struct MarketWebView: UIViewRepresentable {
    private static let libraryChannel = "marketLibrary"
    private static let background = UIColor(red: 16 / 255, green: 20 / 255, blue: 27 / 255, alpha: 1)

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let coordinator = context.coordinator
        let cfg = WKWebViewConfiguration()
        cfg.allowsInlineMediaPlayback = true
        cfg.preferences.javaScriptCanOpenWindowsAutomatically = false
        cfg.userContentController.addScriptMessageHandler(
            coordinator, contentWorld: .page, name: Self.libraryChannel
        )

        let web = SafeAreaWebView(frame: .zero, configuration: cfg)
        web.navigationDelegate = coordinator
        // 保持全屏铺满，安全区靠注入的 CSS 变量处理
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.bounces = true
        web.allowsBackForwardNavigationGestures = false
        web.isOpaque = false
        web.backgroundColor = Self.background
        web.scrollView.backgroundColor = Self.background

        coordinator.webView = web
        web.onSafeAreaChange = { [weak coordinator] in
            coordinator?.injectSafeArea()
        }

        if let url = Bundle.main.url(forResource: "index",
                                    withExtension: "html",
                                    subdirectory: "site") {
            web.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        }
        return web
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    static func dismantleUIView(_ uiView: WKWebView, coordinator: Coordinator) {
        uiView.configuration.userContentController.removeScriptMessageHandler(
            forName: libraryChannel, contentWorld: .page
        )
        uiView.navigationDelegate = nil
    }

    private final class SafeAreaWebView: WKWebView {
        var onSafeAreaChange: (() -> Void)?

        override func didMoveToWindow() {
            super.didMoveToWindow()
            onSafeAreaChange?()
        }

        override func safeAreaInsetsDidChange() {
            super.safeAreaInsetsDidChange()
            onSafeAreaChange?()
        }
    }

    final class Coordinator: NSObject, WKNavigationDelegate, WKScriptMessageHandlerWithReply {
        private let savedKey = "market.library.saved"
        private let recentKey = "market.library.recent"
        weak var webView: WKWebView?

        func userContentController(_ userContentController: WKUserContentController,
                                   didReceive message: WKScriptMessage,
                                   replyHandler: @escaping (Any?, String?) -> Void) {
            guard message.frameInfo.isMainFrame,
                  message.frameInfo.request.url?.isFileURL == true,
                  let payload = message.body as? [String: String],
                  let action = payload["action"] else {
                replyHandler(nil, "Invalid library request.")
                return
            }

            let defaults = UserDefaults.standard
            var saved = defaults.stringArray(forKey: savedKey) ?? []
            var recent = defaults.stringArray(forKey: recentKey) ?? []
            switch action {
            case "read":
                break
            case "clearRecent":
                recent = []
                defaults.removeObject(forKey: recentKey)
            case "visit", "toggle":
                guard let id = payload["id"], id.count <= 160,
                      id.range(of: "^[a-z0-9-]+$", options: .regularExpression) != nil else {
                    replyHandler(nil, "Invalid app identifier.")
                    return
                }
                if action == "visit" {
                    recent = Array(([id] + recent.filter { $0 != id }).prefix(24))
                    defaults.set(recent, forKey: recentKey)
                } else {
                    if saved.contains(id) {
                        saved.removeAll { $0 == id }
                    } else {
                        saved.insert(id, at: 0)
                    }
                    defaults.set(saved, forKey: savedKey)
                }
            default:
                replyHandler(nil, "Unknown library action.")
                return
            }
            replyHandler(["saved": saved, "recent": recent], nil)
        }

        /// 将当前窗口的安全区写入网页的 CSS 变量。
        func injectSafeArea() {
            guard let webView, let window = webView.window else { return }
            let insets = window.safeAreaInsets
            let statusBarHeight = window.windowScene?.statusBarManager?.statusBarFrame.height ?? 0
            let top = max(insets.top, statusBarHeight)
            let js = """
            if (document.documentElement) {
                document.documentElement.style.setProperty('--safe-top', '\(top)px');
                document.documentElement.style.setProperty('--safe-bottom', '\(insets.bottom)px');
            }
            """
            webView.evaluateJavaScript(js, completionHandler: nil)
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) { [weak self] in
                self?.injectSafeArea()
            }
        }

        func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) { [weak self] in
                self?.injectSafeArea()
            }
        }

        /// 放行本地页面，将用户点击的外链交给系统打开。
        func webView(_ webView: WKWebView,
                     decidePolicyFor navigationAction: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = navigationAction.request.url else {
                decisionHandler(.allow); return
            }
            if url.scheme == "file" || url.scheme == "about" {
                decisionHandler(.allow); return
            }
            if let host = url.host, host == "localhost" || host == "127.0.0.1" {
                decisionHandler(.allow); return
            }
            if navigationAction.navigationType == .linkActivated {
                UIApplication.shared.open(url)
                decisionHandler(.cancel)
                return
            }
            decisionHandler(.allow)
        }
    }
}

@main
struct IPAMarketApp: App {
    var body: some Scene {
        WindowGroup {
            ZStack {
                Color.black.ignoresSafeArea()
                MarketWebView().ignoresSafeArea()
            }
            .preferredColorScheme(.dark)
        }
    }
}
