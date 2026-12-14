package com.app.myfinancetracker

import android.app.AlertDialog
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.widget.ScrollView
import android.widget.TextView
import android.view.ViewGroup
import android.util.Log
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactInstanceEventListener
import com.facebook.react.bridge.ReactContext
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

class MainActivity : ReactActivity() {
    companion object {
        @Volatile
        var appReady = false
        private const val TAG = "MasroofiStartup"
        // Release the native launch overlay as soon as React is ready; AppReadyGate
        // then displays the full Masroofi artwork for the requested two seconds.
        private const val MIN_SPLASH_DURATION_MS = 0L
        private const val STARTUP_TIMEOUT_MS = 30_000L
    }

    private val startupHandler = Handler(Looper.getMainLooper())
    private var splashStartedAt = 0L
    private var observedReactHost: ReactHost? = null

    private fun markReactReady() {
        runOnUiThread {
            appReady = true
            startupHandler.removeCallbacks(startupTimeout)
            observedReactHost?.removeReactInstanceEventListener(reactReadyListener)
            Log.i(TAG, "React Native context initialized; releasing splash screen")
        }
    }

    private val reactReadyListener = object : ReactInstanceEventListener {
        override fun onReactContextInitialized(context: ReactContext) {
            markReactReady()
        }
    }

    private val startupTimeout = Runnable {
        if (!appReady && !isFinishing) {
            Log.e(TAG, "React Native did not initialize within ${STARTUP_TIMEOUT_MS}ms")
            appReady = true
            AlertDialog.Builder(this)
                .setTitle("تعذر تشغيل مصروفي")
                .setMessage("لم يتمكن التطبيق من بدء محرك التشغيل. أعد المحاولة. إذا استمرت المشكلة، أرسل لنا صورة لهذه الرسالة.")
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

        // Observe ReactHost initialization. Without this callback appReady never became true,
        // so the splash timed out even when the embedded JavaScript bundle was present.
        observedReactHost = (application as ReactApplication).reactHost
        observedReactHost?.addReactInstanceEventListener(reactReadyListener)
        if (observedReactHost?.currentReactContext != null) {
            markReactReady()
        }

        startupHandler.postDelayed(startupTimeout, STARTUP_TIMEOUT_MS)
        // react-native-screens manages its own screen stack and must not have
        // Android restore stale ScreenStackFragments from a previous process.
        super.onCreate(null)
        showPreviousCrashReportIfAvailable()
    }

    private fun showPreviousCrashReportIfAvailable() {
        val reportFile = java.io.File(filesDir, MainApplication.CRASH_REPORT_FILE)
        if (!reportFile.isFile) return
        val report = runCatching { reportFile.readText() }.getOrNull().orEmpty()
        if (report.isBlank()) return
        startupHandler.postDelayed({
            if (isFinishing || isDestroyed) return@postDelayed
            val details = TextView(this).apply {
                text = report.take(12_000)
                textSize = 12f
                setTextIsSelectable(true)
                setPadding(32, 24, 32, 24)
            }
            val scroll = ScrollView(this).apply {
                addView(details, ViewGroup.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                ))
            }
            AlertDialog.Builder(this)
                .setTitle("تم رصد سبب إغلاق مصروفي")
                .setMessage("هذه تفاصيل الخطأ من المحاولة السابقة. أرسل صورة لهذه الرسالة حتى نحدد سبب الإغلاق بدقة.")
                .setView(scroll)
                .setPositiveButton("حسنًا") { _, _ -> reportFile.delete() }
                .setCancelable(false)
                .show()
        }, 1_000L)
    }

    override fun onDestroy() {
        startupHandler.removeCallbacks(startupTimeout)
        observedReactHost?.removeReactInstanceEventListener(reactReadyListener)
        super.onDestroy()
    }

    override fun createReactActivityDelegate(): ReactActivityDelegate =
        DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)
}
