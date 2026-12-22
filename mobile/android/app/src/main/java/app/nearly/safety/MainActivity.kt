package app.nearly.safety

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.KeyEvent
import android.view.View
import android.webkit.CookieManager
import android.webkit.GeolocationPermissions
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.ProgressBar
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var progressBar: ProgressBar
    private val mainHandler = Handler(Looper.getMainLooper())

    private var volumeUpDownAt: Long = 0L
    private var volumeSosFired = false
    private val volumeHoldRunnable = Runnable {
        if (!volumeSosFired) {
            volumeSosFired = true
            Toast.makeText(
                this,
                "Sending Emergency SOS... / အရေးပေါ် SOS ပေးပို့နေသည်...",
                Toast.LENGTH_LONG
            ).show()
            val intent = Intent(this, NearlySafetyService::class.java).apply {
                action = NearlySafetyService.ACTION_TRIGGER_SOS
            }
            ContextCompat.startForegroundService(this, intent)
        }
    }

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) {
        startSafetyService()
        syncNotificationStateToWeb()
    }

    private val notifPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            startSafetyService()
            Toast.makeText(
                this,
                "အသိပေးချက် ဖွင့်ပြီးပါပြီ / Notifications Enabled",
                Toast.LENGTH_SHORT
            ).show()
        } else {
            openAndroidNotificationSettings()
        }
        syncNotificationStateToWeb()
    }

    inner class NativeBridge {
        @JavascriptInterface
        fun isNativeApp(): Boolean = true

        @JavascriptInterface
        fun getNotificationStatus(): String = computeNativeNotificationStatus()

        @JavascriptInterface
        fun requestNotificationPermission(): String {
            val current = computeNativeNotificationStatus()
            if (current == "granted") {
                mainHandler.post {
                    startSafetyService()
                    Toast.makeText(
                        this@MainActivity,
                        "အသိပေးချက် ဖွင့်ထားပြီးဖြစ်ပါသည် / Notifications Enabled",
                        Toast.LENGTH_SHORT
                    ).show()
                    syncNotificationStateToWeb()
                }
                return "granted"
            }

            mainHandler.post {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    val granted = ContextCompat.checkSelfPermission(
                        this@MainActivity,
                        Manifest.permission.POST_NOTIFICATIONS
                    ) == PackageManager.PERMISSION_GRANTED
                    if (!granted) {
                        notifPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                        return@post
                    }
                }
                openAndroidNotificationSettings()
            }
            return current
        }
    }

    private fun computeNativeNotificationStatus(): String {
        val enabledInSystem = NotificationManagerCompat.from(this).areNotificationsEnabled()
        if (!enabledInSystem) return "denied"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            return if (granted) "granted" else "default"
        }
        return "granted"
    }

    private fun openAndroidNotificationSettings() {
        try {
            val intent = Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
                putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
            }
            startActivity(intent)
        } catch (_: Exception) {
            val fallback = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                data = Uri.fromParts("package", packageName, null)
            }
            startActivity(fallback)
        }
    }

    private fun syncNotificationStateToWeb() {
        val status = computeNativeNotificationStatus()
        mainHandler.post {
            try {
                webView.evaluateJavascript(
                    "if (window.__nearlyNativePermUpdated) window.__nearlyNativePermUpdated('$status');",
                    null
                )
            } catch (_: Exception) {
                // Ignore if WebView is not ready yet
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        webView = findViewById(R.id.webView)
        progressBar = findViewById(R.id.progressBar)

        val cookieManager = CookieManager.getInstance()
        cookieManager.setAcceptCookie(true)
        cookieManager.setAcceptThirdPartyCookies(webView, true)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            setGeolocationEnabled(true)
            mediaPlaybackRequiresUserGesture = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            useWideViewPort = true
            loadWithOverviewMode = true
            builtInZoomControls = false
            displayZoomControls = false
        }

        webView.addJavascriptInterface(NativeBridge(), "NearlyNative")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val url = request.url.toString()
                if (url.startsWith("tel:") || url.startsWith("mailto:")) {
                    startActivity(Intent(Intent.ACTION_DIAL, Uri.parse(url)))
                    return true
                }
                return false
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                progressBar.visibility = View.GONE
                CookieManager.getInstance().flush()
                syncNotificationStateToWeb()
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onGeolocationPermissionsShowPrompt(
                origin: String,
                callback: GeolocationPermissions.Callback
            ) {
                callback.invoke(origin, true, false)
            }

            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                progressBar.visibility = if (newProgress < 100) View.VISIBLE else View.GONE
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    finish()
                }
            }
        })

        requestRequiredPermissions()
        loadInitialUrl(intent)
    }

    override fun onResume() {
        super.onResume()
        CookieManager.getInstance().flush()
        syncNotificationStateToWeb()
    }

    override fun onPause() {
        CookieManager.getInstance().flush()
        super.onPause()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        startService(Intent(this, NearlySafetyService::class.java).apply {
            action = NearlySafetyService.ACTION_SILENCE_ALARM
        })
        loadInitialUrl(intent)
    }

    private fun loadInitialUrl(intent: Intent?) {
        val openPath = intent?.getStringExtra("open_path")
        val target = if (!openPath.isNullOrBlank()) {
            BuildConfig.NEARLY_BASE_URL.trimEnd('/') + openPath
        } else {
            BuildConfig.NEARLY_BASE_URL
        }
        webView.loadUrl(target)
    }

    private fun requestRequiredPermissions() {
        val needed = mutableListOf<String>()
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) !=
            PackageManager.PERMISSION_GRANTED
        ) {
            needed.add(Manifest.permission.ACCESS_FINE_LOCATION)
            needed.add(Manifest.permission.ACCESS_COARSE_LOCATION)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) !=
            PackageManager.PERMISSION_GRANTED
        ) {
            needed.add(Manifest.permission.POST_NOTIFICATIONS)
        }

        if (needed.isNotEmpty()) {
            permissionLauncher.launch(needed.toTypedArray())
        } else {
            startSafetyService()
            syncNotificationStateToWeb()
        }
    }

    private fun startSafetyService() {
        try {
            val serviceIntent = Intent(this, NearlySafetyService::class.java)
            ContextCompat.startForegroundService(this, serviceIntent)
        } catch (_: Exception) {
            // Foreground service may require runtime grant first
        }
    }

    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        if (keyCode == KeyEvent.KEYCODE_VOLUME_UP) {
            if (event?.repeatCount == 0) {
                volumeUpDownAt = System.currentTimeMillis()
                volumeSosFired = false
                mainHandler.postDelayed(volumeHoldRunnable, 1_500L)
            }
            return super.onKeyDown(keyCode, event)
        }
        return super.onKeyDown(keyCode, event)
    }

    override fun onKeyUp(keyCode: Int, event: KeyEvent?): Boolean {
        if (keyCode == KeyEvent.KEYCODE_VOLUME_UP) {
            mainHandler.removeCallbacks(volumeHoldRunnable)
            volumeUpDownAt = 0L
        }
        return super.onKeyUp(keyCode, event)
    }
}
