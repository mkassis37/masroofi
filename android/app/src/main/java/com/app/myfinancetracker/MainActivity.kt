package com.app.myfinancetracker

import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.Log
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

class MainActivity : ReactActivity() {
    companion object {
        @Volatile
        var appReady = false
        private const val TAG = "MasroofiStartup"
        private const val SPLASH_TIMEOUT_MS = 12_000L
    }

    private val startupHandler = Handler(Looper.getMainLooper())
    private val splashTimeout = Runnable {
        if (!appReady) {
            Log.e(TAG, "React Native did not report app-ready within ${SPLASH_TIMEOUT_MS}ms; releasing native splash to expose the startup screen.")
            appReady = true
        }
    }

    override fun getMainComponentName(): String = "Masroofi"

    override fun onCreate(savedInstanceState: Bundle?) {
        appReady = false
        installSplashScreen().setKeepOnScreenCondition { !appReady }
        startupHandler.postDelayed(splashTimeout, SPLASH_TIMEOUT_MS)
        super.onCreate(savedInstanceState)
    }

    override fun onDestroy() {
        startupHandler.removeCallbacks(splashTimeout)
        super.onDestroy()
    }

    override fun createReactActivityDelegate(): ReactActivityDelegate =
        DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)
}
