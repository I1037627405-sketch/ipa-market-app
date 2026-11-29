import SwiftUI
import UIKit
import WebKit

/// 加载 app bundle 内置的 site/index.html，并把原生安全区数值注入成 CSS 变量
struct MarketWebView: UIViewRepresentable {
    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let cfg = WKWebViewConfiguration()
        cfg.allowsInlineMediaPlayback = true
        cfg.preferences.javaScriptCanOpenWindowsAutomatically = false

        let coordinator = context.coordinator
        let web = SafeAreaWebView(frame: .zero, configuration: cfg)
        web.navigationDelegate = coordinator
        // 保持全屏铺满，安全区靠注入的 CSS 变量处理
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.bounces = true
        web.allowsBackForwardNavigationGestures = false
        web.isOpaque = false
        web.backgroundColor = .black
        web.scrollView.backgroundColor = .black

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

    final class Coordinator: NSObject, WKNavigationDelegate {
        weak var webView: WKWebView?

        /// 将当前窗口的安全区写入网页的 CSS 变量。
        func injectSafeArea() {
            guard let webView, let window = webView.window else { return }
            let insets = window.safeAreaInsets
            let js = """
            if (document.documentElement) {
                document.documentElement.style.setProperty('--safe-top', '\(insets.top)px');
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
