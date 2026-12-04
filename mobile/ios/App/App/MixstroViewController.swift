import UIKit
import WebKit
import Capacitor

/// The app's root screen: Capacitor's web view plus the native parts that make Mixstro feel
/// like an iPhone app (tab bar, swipe back, pull to refresh, menus). See MixstroNativePlugin.
class MixstroViewController: CAPBridgeViewController {
    /// The web view holds its navigation delegate weakly, so keep the guard alive here.
    private var loadGuard: LoadFailureGuard?

    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(MixstroNativePlugin())
        // Swipe back is Mixstro's own edge gesture (MixstroNativePlugin): WebKit's flashes white.
        webView?.allowsBackForwardNavigationGestures = false
        webView?.scrollView.contentInsetAdjustmentBehavior = .never
        // Capacitor turns the page's bounce off; pull to refresh (MixstroNativePlugin) needs it.
        webView?.scrollView.bounces = true
        webView?.scrollView.alwaysBounceVertical = true
        view.backgroundColor = UIColor(red: 15 / 255, green: 13 / 255, blue: 11 / 255, alpha: 1)
        if let web = webView, let capacitor = web.navigationDelegate as? WebViewDelegationHandler {
            let guardian = LoadFailureGuard(capacitor)
            loadGuard = guardian
            web.navigationDelegate = guardian
        }
    }
}

/// Capacitor shows the "This page missed its cue" screen (www/offline.html) for every failed
/// page load, including loads that were only cancelled because another one replaced them (a
/// reload while a page was still loading, a redirect, a quick second tap). Those aren't failures,
/// so this skips them; a real failure gets one quiet retry before the offline screen. Every
/// failure is reported to /api/client-error so it can be tracked down. Everything else goes
/// straight to Capacitor's own handler.
final class LoadFailureGuard: NSObject, WKNavigationDelegate {
    private weak var capacitor: WebViewDelegationHandler?
    private var retried = false
    private var reports = 0

    init(_ capacitor: WebViewDelegationHandler) {
        self.capacitor = capacitor
    }

    override func responds(to aSelector: Selector!) -> Bool {
        super.responds(to: aSelector) || (capacitor?.responds(to: aSelector) ?? false)
    }

    override func forwardingTarget(for aSelector: Selector!) -> Any? {
        capacitor?.responds(to: aSelector) == true ? capacitor : nil
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        retried = false
        capacitor?.webView(webView, didFinish: navigation)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        if shouldShowOffline(webView, error) { capacitor?.webView(webView, didFail: navigation, withError: error) }
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if shouldShowOffline(webView, error) { capacitor?.webView(webView, didFailProvisionalNavigation: navigation, withError: error) }
    }

    private func shouldShowOffline(_ webView: WKWebView, _ error: Error) -> Bool {
        let ns = error as NSError
        let failing = (ns.userInfo[NSURLErrorFailingURLErrorKey] as? URL) ?? webView.url
        report(ns, url: failing)
        // Replaced by another load, not a failure.
        if ns.domain == NSURLErrorDomain && ns.code == NSURLErrorCancelled { return false }
        // WebKit's "frame load interrupted" (also a replaced load, or a policy change).
        if ns.domain == "WebKitErrorDomain" && ns.code == 102 { return false }
        // One quiet retry for a Mixstro page before showing the offline screen.
        if !retried, let url = failing, url.scheme == "https", url.host?.hasSuffix("mixstro.com") == true {
            retried = true
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.8) { webView.load(URLRequest(url: url)) }
            return false
        }
        retried = false
        return true
    }

    private func report(_ error: NSError, url: URL?) {
        guard reports < 20, let endpoint = URL(string: "https://app.mixstro.com/api/client-error") else { return }
        reports += 1
        let body: [String: Any] = [
            "source": "app-load",
            "name": error.domain,
            "code": error.code,
            "message": error.localizedDescription,
            "url": url?.absoluteString ?? "",
            "path": url?.path ?? "",
            "retried": retried,
        ]
        var request = URLRequest(url: endpoint)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try? JSONSerialization.data(withJSONObject: body)
        URLSession.shared.dataTask(with: request).resume()
    }
}
