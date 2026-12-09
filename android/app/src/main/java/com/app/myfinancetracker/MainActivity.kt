package com.app.myfinancetracker

import android.app.AlertDialog
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.widget.ScrollView
import android.widget.TextView
import android.view.ViewGroup
import android.content.res.ColorStateList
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
        private const val STARTUP_TIMEOUT_MS = 7_000L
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
        super.onDestroy()
    }

    override fun createReactActivityDelegate(): ReactActivityDelegate =
        DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)
}
