package com.facilapp.bitacora

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.webkit.CookieManager
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import java.io.File
import java.text.DateFormat
import java.util.Date

/**
 * La web de FacilFitness dentro de la app, con la sesión del login del teléfono.
 * Arriba hay una franja con el estado del reloj, que abre la guía y los envíos.
 */
class WebActivity : ComponentActivity() {
    private lateinit var web: WebView
    private lateinit var watch: TextView
    private val host = Uri.parse(Api.base).host

    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private var photoUri: Uri? = null
    private var pendingCamera: (() -> Unit)? = null
    private var pendingWebPermission: PermissionRequest? = null

    private val cameraPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
        pendingWebPermission?.let { req ->
            if (ok) req.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) else req.deny()
            pendingWebPermission = null
        }
        val next = pendingCamera
        pendingCamera = null
        if (next != null) {
            if (ok) next() else finishFileChooser(null)
        }
    }

    private val takePhoto = registerForActivityResult(ActivityResultContracts.TakePicture()) { ok ->
        finishFileChooser(if (ok) photoUri?.let { arrayOf(it) } else null)
    }

    private val pickFile = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        finishFileChooser(WebChromeClient.FileChooserParams.parseResult(r.resultCode, r.data))
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Ui.MINT)
        }
        root.addView(strip(), LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, Ui.dp(this, 44)))
        web = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.allowFileAccess = false
            settings.allowContentAccess = true
            setBackgroundColor(Ui.MINT)
            webViewClient = Client()
            webChromeClient = Chrome()
        }
        CookieManager.getInstance().setAcceptCookie(true)
        root.addView(web, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f))
        setContentView(root)
        fitSystemBars(root)

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (web.canGoBack()) web.goBack() else finish()
            }
        })

        if (savedInstanceState != null) web.restoreState(savedInstanceState) else web.loadUrl(Api.base + "/")
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    override fun onResume() {
        super.onResume()
        val prefs = Prefs(this)
        if (prefs.token == null) {
            // Salió desde la pantalla del reloj.
            startActivity(Intent(this, MainActivity::class.java))
            finish()
            return
        }
        watch.text = if (prefs.lastOkAt > 0) {
            "Reloj ✓ " + DateFormat.getTimeInstance(DateFormat.SHORT).format(Date(prefs.lastOkAt))
        } else {
            "Reloj: sin enviar"
        }
    }

    override fun onPause() {
        super.onPause()
        CookieManager.getInstance().flush()
    }

    /** Franja de arriba: nombre a la izquierda, estado del reloj a la derecha. */
    private fun strip(): View {
        val bar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(Ui.dp(this@WebActivity, 16), 0, Ui.dp(this@WebActivity, 12), 0)
            setBackgroundColor(Ui.MINT)
        }
        bar.addView(TextView(this).apply {
            text = "FacilFitness"
            textSize = 15f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Ui.INK)
        }, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
        watch = TextView(this).apply {
            textSize = 13f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Ui.INK)
            setPadding(Ui.dp(this@WebActivity, 12), Ui.dp(this@WebActivity, 6), Ui.dp(this@WebActivity, 12), Ui.dp(this@WebActivity, 6))
            background = GradientDrawable().apply {
                setColor(Ui.PAPER)
                cornerRadius = Ui.dp(this@WebActivity, 14).toFloat()
                setStroke(Ui.dp(this@WebActivity, 1), Ui.INK)
            }
            contentDescription = "Estado del reloj y guía"
            setOnClickListener {
                startActivity(Intent(this@WebActivity, MainActivity::class.java).putExtra(MainActivity.EXTRA_STATUS, true))
            }
        }
        bar.addView(watch)
        return bar
    }

    private inner class Client : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            val url = request.url
            if (url.host == host) return false
            // Enlaces de afuera (videos, tiendas) se abren en el navegador del teléfono.
            runCatching { startActivity(Intent(Intent.ACTION_VIEW, url)) }
            return true
        }
    }

    private inner class Chrome : WebChromeClient() {
        override fun onPermissionRequest(request: PermissionRequest) {
            val wantsCamera = PermissionRequest.RESOURCE_VIDEO_CAPTURE in request.resources
            if (request.origin.host != host || !wantsCamera) {
                request.deny()
                return
            }
            if (hasCamera()) {
                request.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
            } else {
                pendingWebPermission = request
                cameraPermission.launch(Manifest.permission.CAMERA)
            }
        }

        override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
            fileCallback?.onReceiveValue(null)
            fileCallback = callback
            val image = params.acceptTypes.any { it.startsWith("image") } || params.acceptTypes.all { it.isBlank() }
            if (image && params.isCaptureEnabled) {
                withCamera { openCamera() }
            } else {
                runCatching { pickFile.launch(params.createIntent()) }.onFailure { finishFileChooser(null) }
            }
            return true
        }
    }

    private fun hasCamera() =
        ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED

    private fun withCamera(then: () -> Unit) {
        if (hasCamera()) then() else {
            pendingCamera = then
            cameraPermission.launch(Manifest.permission.CAMERA)
        }
    }

    private fun openCamera() {
        val dir = File(cacheDir, "fotos").apply { mkdirs() }
        dir.listFiles()?.forEach { it.delete() }
        val file = File(dir, "foto-${System.currentTimeMillis()}.jpg")
        val uri = FileProvider.getUriForFile(this, "$packageName.fotos", file)
        photoUri = uri
        runCatching { takePhoto.launch(uri) }.onFailure { finishFileChooser(null) }
    }

    private fun finishFileChooser(result: Array<Uri>?) {
        fileCallback?.onReceiveValue(result)
        fileCallback = null
    }
}
