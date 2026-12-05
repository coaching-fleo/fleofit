package it.federicoleo.fleofit;

import android.app.Activity;
import android.os.Build;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Lo screenshot che apre la storia (05/12/2026), come su Strava. Gemello di
 * CatturaSchermo.swift: stesso nome, stesso evento `screenshot`
 * (src/lib/catturaSchermo.js).
 *
 * Esiste solo da Android 14 (API 34, ScreenCaptureCallback, permesso normale
 * DETECT_SCREEN_CAPTURE nel manifest). Sotto il 34 il plugin non fa niente e
 * lo screenshot resta uno screenshot. Il sistema chiede che il callback sia
 * registrato solo mentre l'Activity è visibile: resume/pause.
 */
@CapacitorPlugin(name = "CatturaSchermo")
public class CatturaSchermoPlugin extends Plugin {

    private Activity.ScreenCaptureCallback callback;

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        if (Build.VERSION.SDK_INT < 34 || callback != null) return;
        callback = () -> notifyListeners("screenshot", new JSObject());
        try {
            getActivity().registerScreenCaptureCallback(getActivity().getMainExecutor(), callback);
        } catch (Exception e) {
            callback = null;
        }
    }

    @Override
    protected void handleOnPause() {
        super.handleOnPause();
        if (Build.VERSION.SDK_INT < 34 || callback == null) return;
        try {
            getActivity().unregisterScreenCaptureCallback(callback);
        } catch (Exception e) { /* niente */ }
        callback = null;
    }
}
