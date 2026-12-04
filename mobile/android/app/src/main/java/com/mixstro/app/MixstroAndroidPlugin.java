package com.mixstro.app;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.play.core.review.ReviewInfo;
import com.google.android.play.core.review.ReviewManager;
import com.google.android.play.core.review.ReviewManagerFactory;

/**
 * Mixstro's own bits for the Android app, reached from src/lib/native.ts as
 * window.Capacitor.Plugins.MixstroAndroid.
 * - openSettings: Mixstro's notification settings, so someone who said no can turn them back on.
 * - requestReview: Google Play's own "Rate Mixstro" popup; the site decides when (src/lib/rating.ts).
 */
@CapacitorPlugin(name = "MixstroAndroid")
public class MixstroAndroidPlugin extends Plugin {

    @PluginMethod
    public void openSettings(PluginCall call) {
        String pkg = getContext().getPackageName();
        Intent intent;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
            intent.putExtra(Settings.EXTRA_APP_PACKAGE, pkg);
        } else {
            intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + pkg));
        }
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        JSObject result = new JSObject();
        try {
            getContext().startActivity(intent);
            result.put("opened", true);
        } catch (Exception e) {
            result.put("opened", false);
        }
        call.resolve(result);
    }

    /**
     * Google Play's in-app review popup. Play decides whether it really shows (it has its own
     * limit and never says), so this resolves either way.
     */
    @PluginMethod
    public void requestReview(PluginCall call) {
        ReviewManager manager = ReviewManagerFactory.create(getContext());
        manager.requestReviewFlow().addOnCompleteListener(task -> {
            JSObject result = new JSObject();
            if (!task.isSuccessful() || getActivity() == null) {
                result.put("asked", false);
                call.resolve(result);
                return;
            }
            ReviewInfo info = task.getResult();
            manager.launchReviewFlow(getActivity(), info).addOnCompleteListener(done -> {
                result.put("asked", true);
                call.resolve(result);
            });
        });
    }
}
