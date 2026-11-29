import SwiftUI
import UIKit
import WebKit

/// 加载 app bundle 内置的 site/index.html
struct MarketWebView: UIViewRepresentable {
    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let cfg = WKWebViewConfiguration()
        cfg.allowsInlineMediaPlayback = true
        cfg.preferences.javaScriptCanOpenWindowsAutomatically = false

        let web = WKWebView(frame: .zero, configuration: cfg)
        web.navigationDelegate = context.coordinator
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.isOpaque = false
        web.backgroundColor = .black
        web.scrollView.backgroundColor = .black

        if let url = Bundle.main.url(forResource: "index",
                                    withExtension: "html",
                                    subdirectory: "site") {
            web.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        }
        return web
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate {
        /// 站内相对链接交给 WebView，外部链接（GitHub / 镜像）交给系统 Safari 下载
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
            .statusBarHidden(false)
        }
    }
}
