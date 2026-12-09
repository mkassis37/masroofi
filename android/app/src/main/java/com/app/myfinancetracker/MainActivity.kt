package com.app.myfinancetracker

import android.app.AlertDialog
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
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
        private const val MIN_SPLASH_DURATION_MS = 3_000L
        private const val STARTUP_TIMEOUT_MS = 15_000L
    }

    private val startupHandler = Handler(Looper.getMainLooper())
    private var splashStartedAt = 0L
    private val startupTimeout = Runnable {
        if (!appReady && !isFinishing) {
            Log.e(TAG, "Application did not become ready within ${STARTUP_TIMEOUT_MS}ms")
            appReady = true
            AlertDialog.Builder(this)
                .setTitle("تعذر تشغيل مصروفي")
                .setMessage("حدثت مشكلة أثناء تجهيز التطبيق. أعد المحاولة. إذا استمرت المشكلة، أغلق التطبيق وأبلغنا بهذه الرسالة.")
                .setPositiveButton("إعادة المحاولة") { _, _ -> recreate() }
                .setNegativeButton("إغلاق") { _, _ -> finish() }
                .setCancelable(false)
                .show()
        }
    }

    override fun getMainComponentName(): String = "Masroofi"

    override fun onCreate(savedInstanceState: Bundle?) {
        appReady = false
        splashStartedAt = SystemClock.elapsedRealtime()
        installSplashScreen().setKeepOnScreenCondition {
            !appReady || SystemClock.elapsedRealtime() - splashStartedAt < MIN_SPLASH_DURATION_MS
        }
        startupHandler.postDelayed(startupTimeout, STARTUP_TIMEOUT_MS)
        super.onCreate(savedInstanceState)
    }

    override fun onDestroy() {
        startupHandler.removeCallbacks(startupTimeout)
        super.onDestroy()
    }

    override fun createReactActivityDelegate(): ReactActivityDelegate =
        DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)
}
