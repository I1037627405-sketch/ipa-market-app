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

        let web = WKWebView(frame: .zero, configuration: cfg)
        web.navigationDelegate = context.coordinator
        // 保持全屏铺满，安全区靠注入的 CSS 变量处理
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.isOpaque = false
        web.backgroundColor = .black
        web.scrollView.backgroundColor = .black
        web.scrollView.bounces = true

        context.coordinator.webView = web

        if let url = Bundle.main.url(forResource: "index",
                                    withExtension: "html",
                                    subdirectory: "site") {
            web.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        }
        return web
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate {
        weak var webView: WKWebView?

        /// 页面加载完成后把真实安全区高度写进 CSS 变量，
        /// 让顶栏的 env(safe-area-inset-top) 在 WKWebView 里也能正确避让刘海。
        func injectSafeArea() {
            guard let web = webView, let win = web.window else { return }
            let top = win.safeAreaInsets.top
            let bottom = win.safeAreaInsets.bottom
            let js = """
            document.documentElement.style.setProperty('--safe-top','\(top)px');
            document.documentElement.style.setProperty('--safe-bottom','\(bottom)px');
            """
            web.evaluateJavaScript(js, completionHandler: nil)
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

        /// 站内 file:// 放行；GitHub / 镜像等外链交给系统 Safari 下载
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
