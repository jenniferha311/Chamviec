package com.chamviec.app;

import android.os.Build;
import android.os.Bundle;
import android.view.Display;
import android.view.Window;
import android.view.WindowManager;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        enableHighRefreshRate();
    }

    @Override
    public void onResume() {
        super.onResume();
        enableHighRefreshRate();
    }

    /**
     * Request the highest refresh-rate Display.Mode at the active physical resolution
     * so OEM Android skins do not lock the WebView at 60Hz on 90/120Hz panels.
     */
    @SuppressWarnings("deprecation")
    private void enableHighRefreshRate() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
            return;
        }

        Display currentDisplay = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                ? getDisplay()
                : getWindowManager().getDefaultDisplay();
        if (currentDisplay == null) {
            return;
        }

        Display.Mode active = currentDisplay.getMode();
        if (active == null) {
            return;
        }

        Display.Mode best = null;
        for (Display.Mode mode : currentDisplay.getSupportedModes()) {
            if (mode.getPhysicalWidth() == active.getPhysicalWidth()
                    && mode.getPhysicalHeight() == active.getPhysicalHeight()) {
                if (best == null || mode.getRefreshRate() > best.getRefreshRate()) {
                    best = mode;
                }
            }
        }
        if (best == null) {
            return;
        }

        Window window = getWindow();
        if (window == null) {
            return;
        }

        WindowManager.LayoutParams params = window.getAttributes();
        if (params.preferredDisplayModeId != best.getModeId()
                || params.preferredRefreshRate != best.getRefreshRate()) {
            params.preferredDisplayModeId = best.getModeId();
            params.preferredRefreshRate = best.getRefreshRate();
            window.setAttributes(params);
        }
    }
}
