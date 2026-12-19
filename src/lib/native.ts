"use client";

/**
 * The iPhone app (mobile/) is a Capacitor shell that loads app.mixstro.com. Inside it, the
 * native bridge is injected as window.Capacitor, and every plugin the shell ships is reachable
 * at window.Capacitor.Plugins.<Name>, so the website needs no extra npm packages. In a normal
 * browser none of this exists and every helper here quietly does nothing.
 */

type Listener = { remove: () => Promise<void> };
/**
 * What a plugin's addListener hands back. Plugins reached through window.Capacitor.Plugins
 * (as this site does) can return the handle itself, not a promise of it, depending on the app
 * build and platform. So never call .then or .catch on it directly: use listen() below.
 */
export type ListenerSub = Promise<Listener> | Listener | undefined | null;
type Plugin = Record<string, (...args: never[]) => Promise<unknown>> & {
  addListener?: (event: string, cb: (data: never) => void) => ListenerSub;
};
type Bridge = {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: Record<string, Plugin | undefined>;
  /** Every native plugin in this app build and its methods. */
  PluginHeaders?: { name: string; methods?: { name: string }[] }[];
};

/** True when this app build's native plugin has that method (older builds may not). */
export function hasNativeMethod(pluginName: string, method: string) {
  return Boolean(bridge()?.PluginHeaders?.find((h) => h.name === pluginName)?.methods?.some((m) => m.name === method));
}

function bridge(): Bridge | null {
  if (typeof window === "undefined") return null;
  return (window as unknown as { Capacitor?: Bridge }).Capacitor ?? null;
}

/** True only inside the Mixstro iPhone/Android app. */
export function isNativeApp() {
  return bridge()?.isNativePlatform?.() === true;
}

export function nativePlatform(): "ios" | "android" | "web" {
  const p = bridge()?.getPlatform?.();
  return p === "ios" || p === "android" ? p : "web";
}

/** A plugin the shell ships, or null in the browser (or an older app build without it). */
/**
 * Subscribe to a native plugin event and get back a function that unsubscribes. Never throws,
 * whatever shape the plugin returns: a throw here (or in a screen's cleanup) used to knock the
 * whole page over to the Oops screen for a moment while tapping between pages in the apps.
 */
export function listen<T>(
  target: { addListener?: (event: never, cb: (data: T) => void) => ListenerSub } | null | undefined,
  event: string,
  cb: (data: T) => void,
): () => void {
  let sub: unknown = null;
  try {
    sub = target?.addListener?.(event as never, cb);
    // A rejected promise would otherwise surface as an unhandled error.
    if (sub && typeof (sub as Promise<unknown>).then === "function") (sub as Promise<unknown>).then(undefined, () => {});
  } catch {
    return () => {};
  }
  return () => {
    try {
      if (!sub) return;
      const removeHandle = (h: unknown) => {
        const r = (h as Partial<Listener> | null)?.remove?.();
        if (r && typeof (r as Promise<void>).then === "function") (r as Promise<void>).then(undefined, () => {});
      };
      if (typeof (sub as Promise<unknown>).then === "function") (sub as Promise<unknown>).then(removeHandle, () => {});
      else removeHandle(sub);
    } catch {}
  };
}

export function plugin<T>(name: string): T | null {
  if (!isNativeApp()) return null;
  return (bridge()?.Plugins?.[name] as T | undefined) ?? null;
}

// ---- Haptics -----------------------------------------------------------------------------

type HapticsPlugin = {
  impact: (o: { style: "LIGHT" | "MEDIUM" | "HEAVY" }) => Promise<void>;
  notification: (o: { type: "SUCCESS" | "WARNING" | "ERROR" }) => Promise<void>;
};

/** A light tap on iPhone (sends, likes, saves). Does nothing on the web. */
export function tapHaptic(style: "LIGHT" | "MEDIUM" | "HEAVY" = "LIGHT") {
  plugin<HapticsPlugin>("Haptics")?.impact({ style }).catch(() => {});
}

export function successHaptic() {
  plugin<HapticsPlugin>("Haptics")?.notification({ type: "SUCCESS" }).catch(() => {});
}

// ---- Share sheet -------------------------------------------------------------------------

type SharePlugin = { share: (o: { title?: string; text?: string; url?: string; files?: string[] }) => Promise<unknown> };

/**
 * The native share sheet in the app, navigator.share in browsers that have it.
 * Returns false when neither exists, so the caller can fall back to copying the link.
 */
export async function shareLink(data: { title?: string; text?: string; url: string }): Promise<boolean> {
  const native = plugin<SharePlugin>("Share");
  try {
    if (native) {
      await native.share(data);
      return true;
    }
    if (typeof navigator !== "undefined" && navigator.share) {
      await navigator.share(data);
      return true;
    }
  } catch {
    // They closed the sheet: still handled.
    return true;
  }
  return false;
}

// ---- Opening links outside the app -------------------------------------------------------

type BrowserPlugin = { open: (o: { url: string; presentationStyle?: "popover" | "fullscreen" }) => Promise<void>; close: () => Promise<void> };

/**
 * Opens a page in an in-app Safari sheet (SFSafariViewController). Used for Google sign-in,
 * which Google refuses inside app web views, and for links that leave Mixstro.
 */
let safariOpen = false;

export async function openInSafari(url: string) {
  const b = plugin<BrowserPlugin>("Browser");
  if (b) {
    safariOpen = true;
    return b.open({ url, presentationStyle: "popover" });
  }
  window.location.href = url;
}

export async function closeSafari() {
  if (!safariOpen) return;
  safariOpen = false;
  try {
    // Throws "No active window to close" when no Safari sheet is open; that's fine.
    await plugin<BrowserPlugin>("Browser")?.close();
  } catch {
    // Nothing to close.
  }
}

/** The app's own URL scheme. Sign-in in Safari returns here (add it to Supabase's redirect list). */
export const APP_SCHEME = "com.mixstro.app";
export const NATIVE_AUTH_CALLBACK = `${APP_SCHEME}://auth/callback`;

// ---- Sign in with Apple ------------------------------------------------------------------

type AppleSignInPlugin = {
  authorize: (o: {
    clientId: string;
    redirectURI: string;
    scopes?: string;
    state?: string;
    nonce?: string;
  }) => Promise<{ response: { identityToken: string; givenName?: string | null; familyName?: string | null; email?: string | null } }>;
};

function randomString(bytes = 16) {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256Hex(s: string) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(h), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Native Sign in with Apple (the Face ID sheet). Apple gets the hashed nonce, Supabase gets the
 * raw one, so a stolen token can't be replayed. Returns null if the app has no Apple plugin.
 */
export async function nativeAppleSignIn(): Promise<{ token: string; nonce: string; name?: string } | null> {
  const apple = plugin<AppleSignInPlugin>("SignInWithApple");
  if (!apple) return null;
  const nonce = randomString();
  const { response } = await apple.authorize({
    clientId: "com.mixstro.app",
    redirectURI: "https://app.mixstro.com/auth/callback",
    scopes: "email name",
    nonce: await sha256Hex(nonce),
  });
  // Apple sends the name only the very first time someone signs in, so keep it for onboarding.
  const name = [response.givenName, response.familyName].filter(Boolean).join(" ") || undefined;
  return { token: response.identityToken, nonce, name };
}

// ---- Push notifications (Firebase Cloud Messaging, iPhone and Android) --------------------

type PermissionState = "prompt" | "prompt-with-rationale" | "granted" | "denied";
type PushPlugin = {
  checkPermissions: () => Promise<{ receive: PermissionState }>;
  requestPermissions: () => Promise<{ receive: PermissionState }>;
  getToken: () => Promise<{ token: string }>;
  deleteToken?: () => Promise<void>;
  addListener: (event: string, cb: (data: never) => void) => ListenerSub;
};

/**
 * The shell's push plugin (@capacitor-firebase/messaging). Both apps get a Firebase token, so
 * the server sends every app notification the same way (src/lib/fcm.ts).
 */
export function nativePush() {
  return plugin<PushPlugin>("FirebaseMessaging");
}

/**
 * Asks for permission and returns this device's push token, or the permission state if
 * there is no token. Must run from a tap.
 */
export async function registerNativePush(): Promise<{ token?: string; state: "granted" | "denied" | "prompt" }> {
  const push = nativePush();
  if (!push) return { state: "denied" };
  let { receive } = await push.checkPermissions();
  if (receive === "prompt" || receive === "prompt-with-rationale") receive = (await push.requestPermissions()).receive;
  if (receive !== "granted") return { state: receive === "denied" ? "denied" : "prompt" };
  const token = await Promise.race([
    push.getToken().then((r) => r.token || undefined, () => undefined),
    new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), 15000)),
  ]);
  return { token, state: "granted" };
}

// ---- Native chrome: tab bar, pull to refresh, menus (mobile/ios/App/App/MixstroNativePlugin.swift)

export type MixstroNativePlugin = {
  /** version 2+ (app 1.0 build 2): no Create tab (the site draws +), `back` and `openSettings`. */
  updateChrome: (o: { visible: boolean; active?: string | null; badge?: number; refresh?: boolean; back?: boolean }) => Promise<{ height: number; version?: number }>;
  endRefresh: () => Promise<void>;
  showMenu: (o: { title?: string; actions: { title: string; destructive?: boolean }[] }) => Promise<{ index: number }>;
  openSettings?: () => Promise<{ opened: boolean }>;
  addListener: (event: "tabSelect" | "create" | "refresh", cb: (d: { href?: string }) => void) => ListenerSub;
};

/** Whether a screen with tabs (the (app) layout's TabBar) is showing; see NativeShell. */
let tabbedScreen = false;
export function setTabbedScreen(on: boolean) {
  tabbedScreen = on;
}
export function isTabbedScreen() {
  return tabbedScreen;
}

/** Mixstro's own native plugin, or null on the web (or an app build from before it existed). */
export function mixstroNative() {
  return plugin<MixstroNativePlugin>("MixstroNative");
}

type AndroidPlugin = { openSettings: () => Promise<{ opened: boolean }> };

/**
 * Opens Mixstro's notification settings in the phone's Settings app. False when this app build
 * can't (iPhone build 1, or the web), so the caller keeps its written steps.
 */
export async function openAppSettings(): Promise<boolean> {
  if (!canOpenAppSettings()) return false;
  try {
    const r = hasNativeMethod("MixstroNative", "openSettings")
      ? await mixstroNative()?.openSettings?.()
      : await plugin<AndroidPlugin>("MixstroAndroid")?.openSettings();
    return Boolean(r?.opened);
  } catch {
    return false;
  }
}

/** True when this app build can open its settings page (see openAppSettings). */
export function canOpenAppSettings() {
  return isNativeApp() && (hasNativeMethod("MixstroNative", "openSettings") || hasNativeMethod("MixstroAndroid", "openSettings"));
}

/** A native iOS action sheet. Resolves to the picked index, or -1 (cancelled / not in the app). */
export async function nativeMenu(title: string | undefined, actions: { title: string; destructive?: boolean }[]) {
  const n = mixstroNative();
  if (!n) return -1;
  try {
    return (await n.showMenu({ title, actions })).index;
  } catch {
    return -1;
  }
}
