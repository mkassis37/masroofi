package com.app.myfinancetracker

import android.os.Bundle
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

class MainActivity : ReactActivity() {
    companion object {
        @Volatile
        var appReady = false
    }

    override fun getMainComponentName(): String = "Masroofi"

    override fun onCreate(savedInstanceState: Bundle?) {
        appReady = false
        installSplashScreen().setKeepOnScreenCondition { !appReady }
        super.onCreate(savedInstanceState)
    }

    override fun createReactActivityDelegate(): ReactActivityDelegate =
        DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)
}
