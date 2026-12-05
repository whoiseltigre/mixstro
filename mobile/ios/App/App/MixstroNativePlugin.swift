import UIKit
import WebKit
import Capacitor
import StoreKit

/// Native chrome around the web app, driven from src/lib/native.ts:
/// - A real iOS tab bar (Liquid Glass on iOS 26+) with four destinations. The site says which tab
///   is active and when the bar shows (`updateChrome`); taps come back as `tabSelect` events.
///   Create is an action, not a destination, so it isn't a tab (Apple's tab bar guidance): the
///   site draws its own + button above the bar when `updateChrome` reports chrome version 2+.
/// - Swipe back from the left edge, only where there's somewhere to go back to (off on each tab's
///   first screen). Mixstro's own gesture, not WebKit's: WebKit's shows a blank white page
///   whenever it has no picture of the screen behind, which is most screens in a web app.
/// - `openSettings`: Mixstro's page in the Settings app (turning notifications back on).
/// - Pull to refresh on the page (`refresh` event, the site calls `endRefresh` when done).
/// - Native action-sheet menus for long presses (`showMenu`).
/// - Apple's own "Rate Mixstro" popup (`requestReview`); the site decides when (src/lib/rating.ts).
@objc(MixstroNativePlugin)
public class MixstroNativePlugin: CAPPlugin, CAPBridgedPlugin, UITabBarDelegate {
    public let identifier = "MixstroNativePlugin"
    public let jsName = "MixstroNative"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "updateChrome", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "endRefresh", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "showMenu", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openSettings", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestReview", returnType: CAPPluginReturnPromise),
    ]
    /// What the site can count on from this build. 2: no Create tab, `back`, `openSettings`.
    private let chromeVersion = 2

    private struct Tab { let href: String; let title: String; let symbol: String; let selected: String }
    private let tabs: [Tab] = [
        Tab(href: "/discover", title: "Home", symbol: "house", selected: "house.fill"),
        Tab(href: "/board", title: "Board", symbol: "pin", selected: "pin.fill"),
        Tab(href: "/messages", title: "Messages", symbol: "bubble.left.and.bubble.right", selected: "bubble.left.and.bubble.right.fill"),
        Tab(href: "/me", title: "Profile", symbol: "person.crop.circle", selected: "person.crop.circle.fill"),
    ]
    private let tungsten = UIColor(red: 1, green: 178 / 255, blue: 69 / 255, alpha: 1)
    private let smoke = UIColor(red: 163 / 255, green: 156 / 255, blue: 147 / 255, alpha: 1)

    private var tabBar: UITabBar?
    private var wantsTabBar = false
    private var keyboardUp = false
    private var refresh: UIRefreshControl?
    private var backGesture: UIScreenEdgePanGestureRecognizer?
    /// The current screen's picture, slid off to the right during a swipe back.
    private var backSnapshot: UIView?
    private let selection = UISelectionFeedbackGenerator()

    public override func load() {
        DispatchQueue.main.async { self.setUp() }
    }

    private func setUp() {
        guard let vc = bridge?.viewController, let root = vc.view else { return }

        let bar = UITabBar()
        bar.translatesAutoresizingMaskIntoConstraints = false
        bar.delegate = self
        bar.tintColor = tungsten
        bar.unselectedItemTintColor = smoke
        bar.overrideUserInterfaceStyle = .dark
        bar.items = tabs.enumerated().map { index, tab in
            let item = UITabBarItem(title: tab.title, image: UIImage(systemName: tab.symbol), selectedImage: UIImage(systemName: tab.selected))
            item.tag = index
            return item
        }
        bar.isHidden = true
        root.addSubview(bar)
        NSLayoutConstraint.activate([
            bar.leadingAnchor.constraint(equalTo: root.leadingAnchor),
            bar.trailingAnchor.constraint(equalTo: root.trailingAnchor),
            bar.bottomAnchor.constraint(equalTo: root.bottomAnchor),
        ])
        tabBar = bar

        if let web = bridge?.webView {
            web.allowsBackForwardNavigationGestures = false
            let edge = UIScreenEdgePanGestureRecognizer(target: self, action: #selector(edgePan(_:)))
            edge.edges = .left
            root.addGestureRecognizer(edge)
            backGesture = edge
        }

        if let scroll = bridge?.webView?.scrollView {
            scroll.bounces = true
            scroll.alwaysBounceVertical = true
            let control = UIRefreshControl()
            control.tintColor = UIColor(red: 245 / 255, green: 241 / 255, blue: 236 / 255, alpha: 0.8)
            control.addTarget(self, action: #selector(pulled), for: .valueChanged)
            scroll.refreshControl = control
            control.layer.zPosition = 100
            refresh = control
            // The page runs under the status bar, so drop the spinner below the Dynamic Island.
            DispatchQueue.main.async {
                let top = root.window?.safeAreaInsets.top ?? root.safeAreaInsets.top
                control.bounds = CGRect(x: control.bounds.origin.x, y: -top, width: control.bounds.width, height: control.bounds.height)
            }
        }

        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(keyboardWillShow), name: UIResponder.keyboardWillShowNotification, object: nil)
        center.addObserver(self, selector: #selector(keyboardWillHide), name: UIResponder.keyboardWillHideNotification, object: nil)
    }

    // MARK: Tab bar

    @objc func updateChrome(_ call: CAPPluginCall) {
        let visible = call.getBool("visible") ?? false
        let active = call.getString("active")
        let badge = call.getInt("badge") ?? 0
        let canRefresh = call.getBool("refresh") ?? true
        let canGoBack = call.getBool("back") ?? true
        DispatchQueue.main.async {
            guard let bar = self.tabBar else { return call.resolve() }
            self.wantsTabBar = visible
            self.applyVisibility()
            if let active = active, let index = self.tabs.firstIndex(where: { $0.href == active }) {
                bar.selectedItem = bar.items?[index]
            } else {
                bar.selectedItem = nil
            }
            if let messages = self.tabs.firstIndex(where: { $0.href == "/messages" }) {
                bar.items?[messages].badgeValue = badge > 0 ? String(badge) : nil
            }
            self.bridge?.webView?.scrollView.refreshControl = canRefresh ? self.refresh : nil
            // A tab's first screen has nothing behind it: an edge swipe there would jump to
            // whatever tab you were on before, which no iPhone app does.
            self.bridge?.webView?.allowsBackForwardNavigationGestures = false
            self.backGesture?.isEnabled = canGoBack
            bar.layoutIfNeeded()
            call.resolve(["height": visible ? bar.frame.height : 0, "version": self.chromeVersion])
        }
    }

    private func applyVisibility() {
        guard let bar = tabBar else { return }
        let show = wantsTabBar && !keyboardUp
        if bar.isHidden == !show { return }
        if show {
            bar.alpha = 0
            bar.isHidden = false
            UIView.animate(withDuration: 0.2) { bar.alpha = 1 }
        } else {
            bar.isHidden = true
        }
    }

    public func tabBar(_ tabBar: UITabBar, didSelect item: UITabBarItem) {
        let tab = tabs[item.tag]
        selection.selectionChanged()
        notifyListeners("tabSelect", data: ["href": tab.href])
    }

    @objc private func keyboardWillShow() {
        keyboardUp = true
        DispatchQueue.main.async { self.applyVisibility() }
    }

    @objc private func keyboardWillHide() {
        keyboardUp = false
        DispatchQueue.main.async { self.applyVisibility() }
    }

    /// A full page load (sign-in returning, sign out, a cold link) starts with no tab bar; the
    /// site turns it back on for pages that have tabs. In-app navigation doesn't come through here.
    public override func shouldOverrideLoad(_ navigationAction: WKNavigationAction) -> NSNumber? {
        if navigationAction.targetFrame?.isMainFrame ?? false {
            DispatchQueue.main.async {
                self.wantsTabBar = false
                self.applyVisibility()
            }
        }
        return nil
    }

    // MARK: Swipe back

    /// Like a navigation controller: the current screen follows your finger off to the right and
    /// the previous one (already going back underneath) shows through. Let go early and it springs
    /// back, and the page steps forward again.
    @objc private func edgePan(_ gesture: UIScreenEdgePanGestureRecognizer) {
        guard let web = bridge?.webView, let root = bridge?.viewController?.view else { return }
        let width = max(root.bounds.width, 1)
        let x = max(0, gesture.translation(in: root).x)
        switch gesture.state {
        case .began:
            guard backSnapshot == nil, web.canGoBack, let snap = web.snapshotView(afterScreenUpdates: false) else {
                gesture.isEnabled = false
                gesture.isEnabled = true
                return
            }
            // Capacitor's root view is the web view itself, so the picture sits on top of the page
            // (outside its scrolling content) and under the tab bar.
            snap.frame = root.bounds
            snap.layer.shadowColor = UIColor.black.cgColor
            snap.layer.shadowOpacity = 0.45
            snap.layer.shadowRadius = 12
            snap.layer.shadowOffset = CGSize(width: -4, height: 0)
            if let bar = tabBar, bar.superview === root {
                root.insertSubview(snap, belowSubview: bar)
            } else {
                root.addSubview(snap)
            }
            backSnapshot = snap
            web.goBack()
        case .changed:
            backSnapshot?.transform = CGAffineTransform(translationX: x, y: 0)
        case .ended, .cancelled, .failed:
            guard let snap = backSnapshot else { return }
            let velocity = gesture.velocity(in: root).x
            let finish = gesture.state == .ended && (x > width * 0.33 || velocity > 600)
            UIView.animate(withDuration: 0.25, delay: 0, options: [.curveEaseOut], animations: {
                snap.transform = CGAffineTransform(translationX: finish ? width : 0, y: 0)
            }, completion: { _ in
                if finish {
                    snap.removeFromSuperview()
                    self.backSnapshot = nil
                } else {
                    // Changed their mind: forward again, and keep the picture up while it redraws.
                    web.goForward()
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) {
                        snap.removeFromSuperview()
                        self.backSnapshot = nil
                    }
                }
            })
        default:
            break
        }
    }

    // MARK: Pull to refresh

    @objc private func pulled() {
        UIImpactFeedbackGenerator(style: .light).impactOccurred()
        notifyListeners("refresh", data: [:])
        // In case the page never answers.
        DispatchQueue.main.asyncAfter(deadline: .now() + 6) { self.refresh?.endRefreshing() }
    }

    @objc func endRefresh(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.refresh?.endRefreshing()
            call.resolve()
        }
    }

    // MARK: Settings

    /// Opens Mixstro's notification settings (iOS 16+), or its page in Settings on older iOS.
    @objc func openSettings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            var link = UIApplication.openSettingsURLString
            if #available(iOS 16.0, *) { link = UIApplication.openNotificationSettingsURLString }
            guard let url = URL(string: link) else { return call.resolve(["opened": false]) }
            UIApplication.shared.open(url) { ok in call.resolve(["opened": ok]) }
        }
    }

    // MARK: Rating

    /// Apple's star-rating popup. Apple decides whether it really shows (at most 3 times a year,
    /// never in TestFlight builds), so this resolves either way.
    @objc func requestReview(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let scene = self.bridge?.viewController?.view.window?.windowScene else { return call.resolve(["asked": false]) }
            if #available(iOS 16.0, *) {
                AppStore.requestReview(in: scene)
            } else {
                SKStoreReviewController.requestReview(in: scene)
            }
            call.resolve(["asked": true])
        }
    }

    // MARK: Menus

    /// { title?, actions: [{ title, destructive? }] } -> { index } (-1 when cancelled)
    @objc func showMenu(_ call: CAPPluginCall) {
        let title = call.getString("title")
        let actions = call.getArray("actions", JSObject.self) ?? []
        DispatchQueue.main.async {
            guard let vc = self.bridge?.viewController else { return call.resolve(["index": -1]) }
            UIImpactFeedbackGenerator(style: .medium).impactOccurred()
            let sheet = UIAlertController(title: title, message: nil, preferredStyle: .actionSheet)
            sheet.overrideUserInterfaceStyle = .dark
            for (index, action) in actions.enumerated() {
                let label = action["title"] as? String ?? ""
                let destructive = action["destructive"] as? Bool ?? false
                sheet.addAction(UIAlertAction(title: label, style: destructive ? .destructive : .default) { _ in
                    call.resolve(["index": index])
                })
            }
            sheet.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in call.resolve(["index": -1]) })
            sheet.view.tintColor = self.tungsten
            if let pop = sheet.popoverPresentationController {
                pop.sourceView = vc.view
                pop.sourceRect = CGRect(x: vc.view.bounds.midX, y: vc.view.bounds.midY, width: 0, height: 0)
            }
            vc.present(sheet, animated: true)
        }
    }
}
