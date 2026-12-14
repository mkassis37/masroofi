package com.app.myfinancetracker

import android.app.Activity
import android.app.KeyguardManager
import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.net.Uri
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.provider.Settings
import android.text.Layout
import android.text.StaticLayout
import android.text.TextDirectionHeuristics
import android.text.TextPaint
import android.util.Base64
import android.os.Build
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.fragment.app.FragmentActivity
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.uimanager.ViewManager
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.InputStream
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.nio.charset.StandardCharsets
import java.security.KeyStore
import java.security.SecureRandom
import java.security.MessageDigest
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec
import org.json.JSONObject

class MasroofiNativeModule(private val context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context), ActivityEventListener {

    private data class PendingDocument(
        val promise: Promise,
        val bytes: ByteArray?,
        val mimeType: String,
        val title: String,
        val isRead: Boolean,
    )

    private var pendingDocument: PendingDocument? = null

    init {
        context.addActivityEventListener(this)
    }

    override fun getName(): String = "MasroofiNative"

    @ReactMethod
    fun getAppVersion(promise: Promise) {
        promise.resolve(BuildConfig.VERSION_NAME)
    }

    @ReactMethod
    fun addListener(eventName: String) = Unit

    @ReactMethod
    fun removeListeners(count: Int) = Unit

    @ReactMethod
    fun downloadUpdate(urlText: String, expectedSha256: String?, promise: Promise) {
        Thread {
            var partialFile: File? = null
            try {
                var url = URL(urlText)
                if (url.protocol != "https" || url.host.lowercase() != "github.com" || !url.path.contains("/releases/download/")) {
                    throw IllegalArgumentException("Update URL is not a trusted GitHub release APK")
                }
                var connection: HttpURLConnection? = null
                var connected = false
                for (redirectCount in 0..5) {
                    connection = (url.openConnection() as HttpURLConnection).apply {
                        instanceFollowRedirects = false
                        connectTimeout = 20_000
                        readTimeout = 45_000
                        requestMethod = "GET"
                    }
                    val response = connection!!.responseCode
                    if (response in 300..399) {
                        val location = connection!!.getHeaderField("Location") ?: throw IllegalStateException("Update download redirect was invalid")
                        connection!!.disconnect()
                        url = URL(url, location)
                        if (url.protocol != "https" || url.host.lowercase() !in TRUSTED_DOWNLOAD_HOSTS) {
                            throw IllegalArgumentException("Update download redirected to an untrusted host")
                        }
                    } else {
                        if (response !in 200..299) throw IllegalStateException("Update download failed with HTTP $response")
                        connected = true
                        break
                    }
                }
                if (!connected) throw IllegalStateException("Too many redirects while downloading the update")
                val activeConnection = connection ?: throw IllegalStateException("Could not connect to update server")
                if (activeConnection.responseCode !in 200..299) throw IllegalStateException("Update download failed")
                val totalBytes = activeConnection.contentLengthLong
                if (totalBytes > MAX_UPDATE_BYTES) throw IllegalArgumentException("Update APK exceeds the allowed size")
                val updateDirectory = File(context.cacheDir, "updates").apply { mkdirs() }
                val target = File(updateDirectory, "masroofi-update.apk")
                partialFile = File(updateDirectory, "masroofi-update.apk.part")
                val digest = MessageDigest.getInstance("SHA-256")
                var downloaded = 0L
                activeConnection.inputStream.use { input ->
                    FileOutputStream(partialFile).use { output ->
                        val buffer = ByteArray(64 * 1024)
                        while (true) {
                            val count = input.read(buffer)
                            if (count < 0) break
                            downloaded += count
                            if (downloaded > MAX_UPDATE_BYTES) throw IllegalArgumentException("Update APK exceeds the allowed size")
                            digest.update(buffer, 0, count)
                            output.write(buffer, 0, count)
                            if (totalBytes > 0) emitUpdateProgress((downloaded * 100 / totalBytes).toInt())
                        }
                    }
                }
                activeConnection.disconnect()
                if (totalBytes > 0 && downloaded != totalBytes) throw IllegalStateException("Update APK download was incomplete")
                val actualSha256 = digest.digest().joinToString("") { "%02x".format(it) }
                if (!expectedSha256.isNullOrBlank() && !actualSha256.equals(expectedSha256, ignoreCase = true)) {
                    throw SecurityException("Downloaded APK checksum does not match the published release")
                }
                validateUpdateApk(partialFile)
                target.delete()
                if (!partialFile.renameTo(target)) throw IllegalStateException("Could not save the downloaded APK")
                emitUpdateProgress(100)
                promise.resolve(null)
            } catch (error: Exception) {
                partialFile?.delete()
                promise.reject("UPDATE_DOWNLOAD_FAILED", error.message ?: "Could not download a compatible update", error)
            }
        }.start()
    }

    @ReactMethod
    fun installDownloadedUpdate(promise: Promise) {
        try {
            val apk = File(File(context.cacheDir, "updates"), "masroofi-update.apk")
            if (!apk.isFile) throw IllegalStateException("Download the update before installing it")
            validateUpdateApk(apk)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !context.packageManager.canRequestPackageInstalls()) {
                val settingsIntent = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${context.packageName}"))
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(settingsIntent)
                promise.resolve("permission_required")
                return
            }
            val apkUri = FileProvider.getUriForFile(context, "${context.packageName}.updateprovider", apk)
            val installIntent = Intent(Intent.ACTION_VIEW)
                .setDataAndType(apkUri, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(installIntent)
            promise.resolve("installer_opened")
        } catch (error: Exception) {
            promise.reject("UPDATE_INSTALL_FAILED", error.message ?: "Could not open Android installer", error)
        }
    }

    private fun validateUpdateApk(apk: File) {
        @Suppress("DEPRECATION")
        val archive = context.packageManager.getPackageArchiveInfo(apk.absolutePath, PackageManager.GET_SIGNING_CERTIFICATES or PackageManager.GET_SIGNATURES)
            ?: throw IllegalArgumentException("Downloaded file is not a valid Android APK")
        if (archive.packageName != context.packageName) throw SecurityException("This APK belongs to a different app build")
        val current = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            context.packageManager.getPackageInfo(context.packageName, PackageManager.PackageInfoFlags.of(PackageManager.GET_SIGNING_CERTIFICATES.toLong()))
        } else {
            @Suppress("DEPRECATION")
            context.packageManager.getPackageInfo(context.packageName, PackageManager.GET_SIGNING_CERTIFICATES)
        }
        if (packageVersionCode(archive) <= packageVersionCode(current)) throw IllegalArgumentException("The APK is not newer than the installed version")
        val installedCertificates = signingCertificates(current)
        val updateCertificates = signingCertificates(archive)
        if (installedCertificates.isEmpty() || updateCertificates.isEmpty() || installedCertificates.intersect(updateCertificates.toSet()).isEmpty()) {
            throw SecurityException("APK signature does not match this installation")
        }
    }

    private fun packageVersionCode(info: PackageInfo): Long {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) info.longVersionCode else {
            @Suppress("DEPRECATION")
            info.versionCode.toLong()
        }
    }

    private fun signingCertificates(info: PackageInfo): List<String> {
        @Suppress("DEPRECATION")
        val signatures = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            info.signingInfo?.apkContentsSigners
        } else info.signatures
        return signatures?.map { MessageDigest.getInstance("SHA-256").digest(it.toByteArray()).joinToString("") { byte -> "%02x".format(byte) } } ?: emptyList()
    }

    private fun emitUpdateProgress(percent: Int) {
        if (context.hasActiveCatalystInstance()) {
            context.getJSModule(com.facebook.react.modules.core.DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                .emit("MasroofiUpdateDownloadProgress", Arguments.createMap().apply { putInt("percent", percent.coerceIn(0, 100)) })
        }
    }

    @ReactMethod
    fun markAppReady(promise: Promise) {
        MainActivity.appReady = true
        promise.resolve(null)
    }

    @ReactMethod
    fun canAuthenticate(promise: Promise) {
        try {
            val biometricManager = BiometricManager.from(context)
            val available = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                val authenticators = BiometricManager.Authenticators.BIOMETRIC_WEAK or
                    BiometricManager.Authenticators.DEVICE_CREDENTIAL
                biometricManager.canAuthenticate(authenticators) == BiometricManager.BIOMETRIC_SUCCESS
            } else {
                val hasBiometric = biometricManager.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_WEAK) == BiometricManager.BIOMETRIC_SUCCESS
                val keyguard = context.getSystemService(Activity.KEYGUARD_SERVICE) as KeyguardManager
                hasBiometric || keyguard.isDeviceSecure
            }
            promise.resolve(available)
        } catch (error: Exception) {
            promise.reject("BIOMETRIC_CHECK_FAILED", error)
        }
    }

    @ReactMethod
    fun authenticate(promise: Promise) {
        val activity = context.currentActivity as? FragmentActivity
        if (activity == null) {
            promise.reject("NO_FRAGMENT_ACTIVITY", "No foreground FragmentActivity is available")
            return
        }
        try {
            val prompt = BiometricPrompt(
                activity,
                ContextCompat.getMainExecutor(context),
                object : BiometricPrompt.AuthenticationCallback() {
                    override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                        promise.resolve(true)
                    }

                    override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                        promise.resolve(false)
                    }

                    override fun onAuthenticationFailed() {
                        // Keep the native prompt open so the user can retry.
                    }
                },
            )
            val promptBuilder = BiometricPrompt.PromptInfo.Builder()
                .setTitle("مصروفي")
                .setSubtitle("أكّد هويتك لفتح التطبيق")
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                promptBuilder.setAllowedAuthenticators(
                    BiometricManager.Authenticators.BIOMETRIC_WEAK or
                        BiometricManager.Authenticators.DEVICE_CREDENTIAL,
                )
            } else {
                @Suppress("DEPRECATION")
                promptBuilder.setDeviceCredentialAllowed(true)
            }
            val promptInfo = promptBuilder.build()
            prompt.authenticate(promptInfo)
        } catch (error: Exception) {
            promise.reject("BIOMETRIC_AUTH_FAILED", error)
        }
    }

    @ReactMethod
    fun getLockEnabled(promise: Promise) {
        promise.resolve(context.getSharedPreferences(PREFS, Activity.MODE_PRIVATE).getBoolean(KEY_LOCK_ENABLED, false))
    }

    @ReactMethod
    fun setLockEnabled(enabled: Boolean, promise: Promise) {
        val saved = context.getSharedPreferences(PREFS, Activity.MODE_PRIVATE)
            .edit().putBoolean(KEY_LOCK_ENABLED, enabled).commit()
        if (saved) promise.resolve(null) else promise.reject("PREFERENCES_WRITE_FAILED", "Could not save the lock preference")
    }

    @ReactMethod
    fun getSessionToken(promise: Promise) {
        try {
            val encoded = context.getSharedPreferences(PREFS, Activity.MODE_PRIVATE).getString(KEY_SESSION_TOKEN, null)
            if (encoded.isNullOrBlank()) {
                promise.resolve(null)
                return
            }
            val packed = Base64.decode(encoded, Base64.NO_WRAP)
            if (packed.size < 13) throw IllegalStateException("Stored session token is malformed")
            val iv = packed.copyOfRange(0, 12)
            val encrypted = packed.copyOfRange(12, packed.size)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, getOrCreateKeystoreKey(SESSION_KEY_ALIAS), GCMParameterSpec(128, iv))
            promise.resolve(String(cipher.doFinal(encrypted), StandardCharsets.UTF_8))
        } catch (error: Exception) {
            promise.reject("SESSION_TOKEN_READ_FAILED", "The secure session could not be read", error)
        }
    }

    @ReactMethod
    fun setSessionToken(token: String, promise: Promise) {
        try {
            if (token.isBlank()) throw IllegalArgumentException("Session token cannot be empty")
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKeystoreKey(SESSION_KEY_ALIAS))
            val packed = cipher.iv + cipher.doFinal(token.toByteArray(StandardCharsets.UTF_8))
            val saved = context.getSharedPreferences(PREFS, Activity.MODE_PRIVATE)
                .edit().putString(KEY_SESSION_TOKEN, Base64.encodeToString(packed, Base64.NO_WRAP)).commit()
            if (saved) promise.resolve(null) else promise.reject("SESSION_TOKEN_WRITE_FAILED", "Could not persist the secure session")
        } catch (error: Exception) {
            promise.reject("SESSION_TOKEN_WRITE_FAILED", "Could not encrypt the secure session", error)
        }
    }

    @ReactMethod
    fun removeSessionToken(promise: Promise) {
        val saved = context.getSharedPreferences(PREFS, Activity.MODE_PRIVATE).edit().remove(KEY_SESSION_TOKEN).commit()
        if (saved) promise.resolve(null) else promise.reject("SESSION_TOKEN_DELETE_FAILED", "Could not remove the secure session")
    }

    @ReactMethod
    fun encryptBackup(payload: String, password: String, promise: Promise) {
        try {
            if (password.length < MIN_PASSWORD_LENGTH) throw IllegalArgumentException("Use a backup password with at least 8 characters")
            val random = SecureRandom()
            val salt = ByteArray(16).also(random::nextBytes)
            val iv = ByteArray(12).also(random::nextBytes)
            val iterations = PBKDF2_ITERATIONS
            val key = deriveBackupKey(password, salt, iterations)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.ENCRYPT_MODE, key, GCMParameterSpec(128, iv))
            val ciphertext = cipher.doFinal(payload.toByteArray(StandardCharsets.UTF_8))
            val envelope = JSONObject()
                .put("format", BACKUP_FORMAT)
                .put("kdf", "PBKDF2WithHmacSHA256")
                .put("iterations", iterations)
                .put("cipher", "AES-256-GCM")
                .put("salt", Base64.encodeToString(salt, Base64.NO_WRAP))
                .put("iv", Base64.encodeToString(iv, Base64.NO_WRAP))
                .put("ciphertext", Base64.encodeToString(ciphertext, Base64.NO_WRAP))
            promise.resolve(envelope.toString())
        } catch (error: Exception) {
            promise.reject("BACKUP_ENCRYPT_FAILED", "Could not encrypt the backup", error)
        }
    }

    @ReactMethod
    fun decryptBackup(envelopeText: String, password: String, promise: Promise) {
        try {
            if (password.length < MIN_PASSWORD_LENGTH) throw IllegalArgumentException("Use the password that protects this backup")
            val envelope = JSONObject(envelopeText)
            if (envelope.optString("format") != BACKUP_FORMAT ||
                envelope.optString("kdf") != "PBKDF2WithHmacSHA256" ||
                envelope.optString("cipher") != "AES-256-GCM") {
                throw IllegalArgumentException("Unsupported or unencrypted backup format")
            }
            val iterations = envelope.optInt("iterations", 0)
            if (iterations !in MIN_KDF_ITERATIONS..MAX_KDF_ITERATIONS) {
                throw IllegalArgumentException("Backup encryption parameters are invalid")
            }
            val salt = Base64.decode(envelope.getString("salt"), Base64.NO_WRAP)
            val iv = Base64.decode(envelope.getString("iv"), Base64.NO_WRAP)
            val ciphertext = Base64.decode(envelope.getString("ciphertext"), Base64.NO_WRAP)
            if (salt.size != 16 || iv.size != 12 || ciphertext.size < 16 || ciphertext.size > MAX_BACKUP_BYTES) {
                throw IllegalArgumentException("Backup file has invalid dimensions")
            }
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, deriveBackupKey(password, salt, iterations), GCMParameterSpec(128, iv))
            promise.resolve(String(cipher.doFinal(ciphertext), StandardCharsets.UTF_8))
        } catch (error: Exception) {
            promise.reject("BACKUP_DECRYPT_FAILED", "The password is incorrect or the backup is damaged", error)
        }
    }

    @ReactMethod
    fun createBackupFile(encryptedJson: String, fileName: String, promise: Promise) {
        if (encryptedJson.toByteArray(StandardCharsets.UTF_8).size > MAX_BACKUP_BYTES) {
            promise.reject("BACKUP_TOO_LARGE", "The backup exceeds the supported file size")
            return
        }
        launchDocumentPicker(
            Intent.ACTION_CREATE_DOCUMENT,
            "application/json",
            safeFileName(fileName, "masroofi-backup.json"),
            encryptedJson.toByteArray(StandardCharsets.UTF_8),
            promise,
            isRead = false,
        )
    }

    @ReactMethod
    fun restoreBackupFile(promise: Promise) {
        launchDocumentPicker(Intent.ACTION_OPEN_DOCUMENT, "*/*", "", null, promise, isRead = true)
    }

    @ReactMethod
    fun createPdfFile(title: String, subtitle: String, rows: ReadableArray, fileName: String, promise: Promise) {
        try {
            val bytes = renderPdf(title, subtitle, rows)
            launchDocumentPicker(
                Intent.ACTION_CREATE_DOCUMENT,
                "application/pdf",
                safeFileName(fileName, "masroofi-report.pdf"),
                bytes,
                promise,
                isRead = false,
            )
        } catch (error: Exception) {
            promise.reject("PDF_CREATE_FAILED", "Could not create the PDF report", error)
        }
    }

    @ReactMethod
    fun vibrate(milliseconds: Double, promise: Promise) {
        try {
            val duration = milliseconds.toLong().coerceIn(1L, 100L)
            val vibrator = if (android.os.Build.VERSION.SDK_INT >= 31) {
                context.getSystemService(android.os.VibratorManager::class.java).defaultVibrator
            } else {
                @Suppress("DEPRECATION")
                context.getSystemService(Activity.VIBRATOR_SERVICE) as android.os.Vibrator
            }
            if (android.os.Build.VERSION.SDK_INT >= 26) {
                vibrator.vibrate(android.os.VibrationEffect.createOneShot(duration, android.os.VibrationEffect.DEFAULT_AMPLITUDE))
            } else {
                @Suppress("DEPRECATION")
                vibrator.vibrate(duration)
            }
            promise.resolve(null)
        } catch (error: Exception) {
            promise.reject("HAPTIC_FAILED", "Haptic feedback is unavailable", error)
        }
    }

    private fun launchDocumentPicker(
        action: String,
        mimeType: String,
        title: String,
        bytes: ByteArray?,
        promise: Promise,
        isRead: Boolean,
    ) {
        if (pendingDocument != null) {
            promise.reject("DOCUMENT_PICKER_BUSY", "Another file operation is already active")
            return
        }
        val activity = context.currentActivity
        if (activity == null) {
            promise.reject("NO_ACTIVITY", "No foreground Android activity is available")
            return
        }
        val requestCode = if (isRead) REQUEST_OPEN_DOCUMENT else REQUEST_CREATE_DOCUMENT
        val intent = Intent(action).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = mimeType
            if (!isRead) putExtra(Intent.EXTRA_TITLE, title)
            if (isRead) addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        pendingDocument = PendingDocument(promise, bytes, mimeType, title, isRead)
        activity.runOnUiThread {
            try {
                activity.startActivityForResult(intent, requestCode)
            } catch (error: Exception) {
                pendingDocument = null
                promise.reject("DOCUMENT_PICKER_FAILED", "Could not open Android's file picker", error)
            }
        }
    }

    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
        val operation = pendingDocument ?: return
        val isOpenRequest = requestCode == REQUEST_OPEN_DOCUMENT
        val isCreateRequest = requestCode == REQUEST_CREATE_DOCUMENT
        if (!isOpenRequest && !isCreateRequest) return
        pendingDocument = null
        if (resultCode != Activity.RESULT_OK || data?.data == null) {
            operation.promise.resolve(null)
            return
        }
        try {
            val uri = data.data!!
            if (operation.isRead) {
                val input = context.contentResolver.openInputStream(uri) ?: throw IllegalStateException("The selected file cannot be read")
                val bytes = input.use { readLimited(it, MAX_BACKUP_BYTES) }
                operation.promise.resolve(String(bytes, StandardCharsets.UTF_8))
            } else {
                val output = context.contentResolver.openOutputStream(uri) ?: throw IllegalStateException("The selected destination cannot be written")
                output.use { it.write(operation.bytes ?: ByteArray(0)); it.flush() }
                val result = Arguments.createMap().apply {
                    putString("uri", uri.toString())
                    putString("mimeType", operation.mimeType)
                    putString("fileName", operation.title)
                }
                operation.promise.resolve(result)
            }
        } catch (error: Exception) {
            operation.promise.reject("DOCUMENT_IO_FAILED", "Could not complete the Android file operation", error)
        }
    }

    override fun onNewIntent(intent: Intent) = Unit

    private fun getOrCreateKeystoreKey(alias: String): SecretKey {
        val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        val existing = keyStore.getKey(alias, null)
        if (existing is SecretKey) return existing
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        generator.init(
            KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setRandomizedEncryptionRequired(true)
                .build(),
        )
        return generator.generateKey()
    }

    private fun deriveBackupKey(password: String, salt: ByteArray, iterations: Int): SecretKeySpec {
        val spec = PBEKeySpec(password.toCharArray(), salt, iterations, 256)
        return try {
            SecretKeySpec(SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded, "AES")
        } finally {
            spec.clearPassword()
        }
    }

    private fun safeFileName(value: String, fallback: String): String {
        val cleaned = value.replace(Regex("[^A-Za-z0-9._-]"), "-").trim('-').take(90)
        return cleaned.ifBlank { fallback }
    }

    private fun readLimited(input: InputStream, maxBytes: Int): ByteArray {
        val output = ByteArrayOutputStream()
        val buffer = ByteArray(DEFAULT_BUFFER_SIZE)
        var total = 0
        while (true) {
            val count = input.read(buffer)
            if (count < 0) break
            total += count
            if (total > maxBytes) throw IllegalArgumentException("Selected backup exceeds the supported file size")
            output.write(buffer, 0, count)
        }
        return output.toByteArray()
    }

    private fun renderPdf(title: String, subtitle: String, rows: ReadableArray): ByteArray {
        val document = PdfDocument()
        val pageWidth = 595
        val pageHeight = 842
        val margin = 30f
        val contentWidth = (pageWidth - margin * 2).toInt()
        val bottom = pageHeight - margin
        val parsedRows = (0 until rows.size()).mapNotNull { index ->
            val raw = rows.getString(index) ?: return@mapNotNull null
            try {
                JSONObject(raw)
            } catch (_: Exception) {
                JSONObject().put("cells", org.json.JSONArray().put(raw))
            }
        }
        val headerObject = parsedRows.firstOrNull() ?: JSONObject()
        val headerCells = headerObject.optJSONArray("cells") ?: org.json.JSONArray()
        val rtl = headerObject.optBoolean("rtl", true)
        val columnWidths = floatArrayOf(76f, 165f, 90f, 64f, 70f, 70f)
        val actualColumnCount = minOf(columnWidths.size, maxOf(1, headerCells.length()))
        val bodyPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.rgb(35, 46, 58)
            textSize = 8.5f
            typeface = Typeface.create("sans-serif", Typeface.NORMAL)
        }
        val headerPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.WHITE
            textSize = 8.5f
            typeface = Typeface.create("sans-serif", Typeface.BOLD)
        }
        val titlePaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.rgb(23, 54, 93)
            textSize = 19f
            typeface = Typeface.create("sans-serif", Typeface.BOLD)
        }
        val dividerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.rgb(218, 226, 235)
            strokeWidth = 0.6f
        }
        val headerBackground = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.rgb(23, 54, 93)
        }
        val stripePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.rgb(245, 247, 250)
        }
        val whitePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.WHITE
        }
        var pageNumber = 0
        var page: PdfDocument.Page? = null
        var y = margin

        fun startPage() {
            pageNumber += 1
            page = document.startPage(PdfDocument.PageInfo.Builder(pageWidth, pageHeight, pageNumber).create())
            y = margin
        }

        fun finishPage() {
            page?.let(document::finishPage)
            page = null
        }

        fun addText(text: String, paint: TextPaint, extraGap: Float = 8f) {
            val value = text.ifBlank { " " }
            val layout = StaticLayout.Builder.obtain(value, 0, value.length, paint, contentWidth)
                .setAlignment(Layout.Alignment.ALIGN_NORMAL)
                .setTextDirection(if (rtl) TextDirectionHeuristics.FIRSTSTRONG_RTL else TextDirectionHeuristics.FIRSTSTRONG_LTR)
                .setLineSpacing(1f, 1.08f)
                .build()
            var line = 0
            while (line < layout.lineCount) {
                if (page == null) startPage()
                val available = (bottom - y).toInt()
                var endLine = line
                while (endLine < layout.lineCount &&
                    layout.getLineBottom(endLine) - layout.getLineTop(line) <= available
                ) {
                    endLine += 1
                }
                if (endLine == line) {
                    finishPage()
                    startPage()
                    continue
                }
                val segmentTop = layout.getLineTop(line)
                val segmentBottom = layout.getLineBottom(endLine - 1)
                val canvas = page!!.canvas
                canvas.save()
                canvas.translate(margin, y - segmentTop)
                canvas.clipRect(0f, segmentTop.toFloat(), contentWidth.toFloat(), segmentBottom.toFloat())
                layout.draw(canvas)
                canvas.restore()
                y += (segmentBottom - segmentTop) + extraGap
                line = endLine
                if (line < layout.lineCount) {
                    finishPage()
                    startPage()
                }
            }
        }

        fun cellValues(value: JSONObject): List<String> {
            val cells = value.optJSONArray("cells") ?: org.json.JSONArray()
            return (0 until actualColumnCount).map { index ->
                cells.optString(index, "")
            }
        }

        fun drawTableRow(cells: List<String>, isHeader: Boolean, stripe: Boolean, repeatHeader: Boolean = true) {
            val paint = if (isHeader) headerPaint else bodyPaint
            val layouts = cells.mapIndexed { index, text ->
                val width = (columnWidths[index] - 8f).toInt().coerceAtLeast(24)
                val value = text.ifBlank { " " }
                StaticLayout.Builder.obtain(value, 0, value.length, paint, width)
                    .setAlignment(Layout.Alignment.ALIGN_CENTER)
                    .setTextDirection(if (rtl) TextDirectionHeuristics.FIRSTSTRONG_RTL else TextDirectionHeuristics.FIRSTSTRONG_LTR)
                    .setLineSpacing(0f, 1.05f)
                    .setIncludePad(false)
                    .build()
            }
            val rowHeight = maxOf(29f, (layouts.maxOfOrNull { it.height } ?: 16).toFloat() + 12f)
            if (page == null) startPage()
            if (y + rowHeight > bottom && !isHeader) {
                finishPage()
                startPage()
                if (repeatHeader) drawTableRow(cellValues(headerObject), true, false, false)
            }
            val canvas = page!!.canvas
            val rowLeft = margin
            val rowTop = y
            val rowRight = pageWidth - margin
            val rowBottom = rowTop + rowHeight
            val background = when {
                isHeader -> headerBackground
                stripe -> stripePaint
                else -> whitePaint
            }
            canvas.drawRect(rowLeft, rowTop, rowRight, rowBottom, background)
            var boundary = if (rtl) rowRight else rowLeft
            for (index in 0 until actualColumnCount) {
                val width = columnWidths[index]
                val cellLeft = if (rtl) boundary - width else boundary
                val layout = layouts[index]
                canvas.save()
                canvas.translate(cellLeft + 4f, rowTop + (rowHeight - layout.height) / 2f)
                canvas.clipRect(0f, 0f, width - 8f, rowHeight)
                layout.draw(canvas)
                canvas.restore()
                canvas.drawLine(cellLeft, rowTop, cellLeft, rowBottom, dividerPaint)
                boundary = if (rtl) cellLeft else cellLeft + width
            }
            canvas.drawLine(rowLeft, rowTop, rowLeft, rowBottom, dividerPaint)
            canvas.drawLine(rowRight, rowTop, rowRight, rowBottom, dividerPaint)
            canvas.drawLine(rowLeft, rowBottom, rowRight, rowBottom, dividerPaint)
            y = rowBottom
        }

        try {
            startPage()
            addText(title, titlePaint, 6f)
            if (subtitle.isNotBlank()) addText(subtitle, bodyPaint, 14f)
            if (headerCells.length() > 0) {
                drawTableRow(cellValues(headerObject), true, false, false)
                for (index in 1 until parsedRows.size) {
                    drawTableRow(cellValues(parsedRows[index]), false, index % 2 == 0)
                }
            } else {
                for (index in parsedRows.indices) {
                    addText(parsedRows[index].toString(), bodyPaint, 9f)
                }
            }
            finishPage()
            val output = ByteArrayOutputStream()
            document.writeTo(output)
            return output.toByteArray()
        } finally {
            document.close()
        }
    }

    companion object {
        private const val PREFS = "masroofi_secure_prefs"
        private const val KEY_LOCK_ENABLED = "app_lock_enabled"
        private const val KEY_SESSION_TOKEN = "session_token_encrypted"
        private const val SESSION_KEY_ALIAS = "masroofi_session_v1"
        private const val BACKUP_FORMAT = "masroofi-encrypted-backup-v1"
        private const val PBKDF2_ITERATIONS = 210_000
        private const val MIN_KDF_ITERATIONS = 100_000
        private const val MAX_KDF_ITERATIONS = 1_000_000
        private const val MIN_PASSWORD_LENGTH = 8
        private const val MAX_BACKUP_BYTES = 25 * 1024 * 1024
        private const val MAX_UPDATE_BYTES = 250L * 1024 * 1024
        private val TRUSTED_DOWNLOAD_HOSTS = setOf("github.com", "objects.githubusercontent.com", "release-assets.githubusercontent.com")
        private const val REQUEST_OPEN_DOCUMENT = 48101
        private const val REQUEST_CREATE_DOCUMENT = 48102
    }
}

class MasroofiNativePackage : ReactPackage {
    override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
        listOf(MasroofiNativeModule(reactContext))

    override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}
