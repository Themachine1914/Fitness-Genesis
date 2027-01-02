package com.facilapp.bitacora

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Typeface
import android.os.PowerManager
import android.view.Gravity
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.view.View
import android.webkit.CookieManager
import android.widget.LinearLayout
import android.widget.ScrollView
import androidx.activity.ComponentActivity
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class MainActivity : ComponentActivity() {
    companion object {
        /** Abierta desde la franja del reloj en la web: muestra el estado y vuelve atrás. */
        const val EXTRA_STATUS = "status"
    }

    private val statusMode get() = intent.getBooleanExtra(EXTRA_STATUS, false)
    private lateinit var prefs: Prefs
    private lateinit var root: LinearLayout

    private val askPermissions = registerForActivityResult(
        PermissionController.createRequestPermissionResultContract(),
    ) { render() }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        prefs = Prefs(this)
        val pad = Ui.dp(this, 24)
        root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(pad, pad, pad, pad)
        }
        val scroll = ScrollView(this).apply {
            setBackgroundColor(Ui.MINT)
            isFillViewport = true
            addView(root)
        }
        setContentView(scroll)
        fitSystemBars(scroll, extraTop = Ui.dp(this, 8))
    }

    override fun onResume() {
        super.onResume()
        render()
    }

    private fun add(v: View, gap: Int = 16) = root.addView(v, Ui.gap(this, gap))

    private fun render() {
        root.removeAllViews()
        root.addView(Ui.title(this, "FacilFitness"))

        val status = HealthConnectClient.getSdkStatus(this)
        if (status != HealthConnectClient.SDK_AVAILABLE) {
            add(Ui.body(this, "Este teléfono necesita Health Connect para pasar los datos de tu reloj. Instálalo o actualízalo desde la Play Store y vuelve aquí."))
            add(Ui.key(this, "Abrir Health Connect en la Play Store").apply {
                setOnClickListener {
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=com.google.android.apps.healthdata")))
                }
            })
            return
        }

        if (prefs.token == null) renderLogin() else renderConnected()
    }

    private fun renderLogin() {
        add(Ui.body(this, "Entra con el usuario y la contraseña que te dio Genesis. Después te guío, paso a paso, para que lo de tu reloj pase solo.", Ui.MUTED), 8)
        val user = Ui.field(this, "Usuario")
        val pass = Ui.field(this, "Contraseña", password = true)
        val error = Ui.body(this, "", Ui.RED, 15f).apply { visibility = View.GONE }
        add(user, 28)
        add(pass, 12)
        add(error, 12)
        val button = Ui.key(this, "Entrar")
        add(button, 20)
        button.setOnClickListener {
            val u = user.text.toString().trim()
            val p = pass.text.toString()
            if (u.isEmpty() || p.isEmpty()) {
                error.text = "Pon tu usuario y tu contraseña."
                error.visibility = View.VISIBLE
                return@setOnClickListener
            }
            button.isEnabled = false
            button.text = "Entrando…"
            lifecycleScope.launch {
                val result = withContext(Dispatchers.IO) { runCatching { Api.connect(u, p) } }
                result.onSuccess { done ->
                    prefs.token = done.token
                    prefs.name = done.name
                    val cookies = CookieManager.getInstance()
                    cookies.setAcceptCookie(true)
                    done.webCookies.forEach { cookies.setCookie(Api.base, it) }
                    cookies.flush()
                    prefs.lastOkAt = 0L
                    prefs.lastResult = null
                    Sync.schedule(this@MainActivity)
                    render()
                }.onFailure {
                    error.text = it.message ?: "No se pudo entrar. Revisa el internet."
                    error.visibility = View.VISIBLE
                    button.isEnabled = true
                    button.text = "Entrar"
                }
            }
        }
    }

    /** Se vuelve a abrir la guía aunque todo esté listo ("Ver la guía otra vez"). */
    private var forceGuide = false

    private data class Checks(
        val samsung: Boolean,
        val permissions: Boolean,
        val battery: Boolean,
        val sent: Boolean,
        val missingRead: Int,
        val missingBg: Boolean,
        val bgSupported: Boolean,
    ) {
        val done get() = listOf(samsung, permissions, battery, sent).count { it }
        val all get() = done == 4
    }

    private fun renderConnected() {
        val reader = HealthReader(this)
        val box = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        root.addView(box)
        lifecycleScope.launch {
            val granted = runCatching { reader.granted() }.getOrDefault(emptySet())
            val bgSupported = runCatching { reader.backgroundSupported() }.getOrDefault(false)
            val missingRead = (HealthReader.READ_PERMISSIONS - granted).size
            val missingBg = bgSupported && HealthReader.BACKGROUND !in granted
            val pm = getSystemService(POWER_SERVICE) as PowerManager
            val c = Checks(
                samsung = prefs.samsungShared || prefs.lastSamples > 0,
                permissions = missingRead == 0 && !missingBg,
                battery = pm.isIgnoringBatteryOptimizations(packageName),
                sent = prefs.lastOkAt > 0 && prefs.lastSamples > 0,
                missingRead = missingRead,
                missingBg = missingBg,
                bgSupported = bgSupported,
            )
            when {
                forceGuide -> renderGuide(box, c)
                statusMode -> renderHome(box)
                c.all || prefs.guideSkipped -> openApp()
                else -> renderGuide(box, c)
            }
        }
    }

    private fun renderGuide(box: LinearLayout, c: Checks) {
        fun put(v: View, gap: Int = 16) = box.addView(v, Ui.gap(this, gap))
        put(Ui.body(this, if (c.all) "Todo listo, ${firstName()}. Tus datos pasan solos cada hora." else "Hola, ${firstName()}. Vamos a dejar tus datos del reloj pasando solos. Son 4 pasos.", Ui.MUTED), 8)
        put(Ui.progress(this, c.done, 4), 16)

        val current = listOf(c.samsung, c.permissions, c.battery, c.sent).indexOfFirst { !it }

        put(step(1, "Deja que Samsung Health comparta", c.samsung, current == 0,
            "En Samsung Health toca los tres puntos o Ajustes, luego Health Connect, y permite todo: pasos, ejercicio, sueño, pulso, peso y presión.") { card ->
            card.addView(Ui.key(this, "Abrir Samsung Health").apply { setOnClickListener { openSamsungHealth() } }, Ui.gap(this, 12))
            card.addView(Ui.key(this, "Ya lo hice", primary = false).apply {
                setOnClickListener { prefs.samsungShared = true; render() }
            }, Ui.gap(this, 10))
        }, 20)

        val permText = when {
            c.missingRead > 0 && c.missingRead < HealthReader.READ_PERMISSIONS.size -> "Faltan ${c.missingRead} permisos. Toca el botón y activa todos los interruptores."
            c.missingRead == 0 && c.missingBg -> "Falta uno: \"Acceder a datos en segundo plano\". Sin ese, solo se envía cuando abres la app."
            else -> "Se abre Health Connect. Activa \"Permitir todo\" y también \"Acceder a datos en segundo plano\"."
        }
        put(step(2, "Dale permiso a FacilFitness", c.permissions, current == 1, permText) { card ->
            card.addView(Ui.key(this, "Dar permisos").apply {
                setOnClickListener {
                    val ask = if (c.bgSupported) HealthReader.READ_PERMISSIONS + HealthReader.BACKGROUND else HealthReader.READ_PERMISSIONS
                    askPermissions.launch(ask)
                }
            }, Ui.gap(this, 12))
        }, 12)

        put(step(3, "Que Samsung no la duerma", c.battery, current == 2,
            "Samsung apaga las apps que no abres. Toca el botón y dale a Permitir, así envía cada hora aunque no la abras.") { card ->
            card.addView(Ui.key(this, "Quitar la restricción").apply { setOnClickListener { askBattery() } }, Ui.gap(this, 12))
        }, 12)

        val sentText = if (prefs.lastOkAt > 0 && prefs.lastSamples == 0) {
            "Se envió, pero Health Connect no tenía nada. Revisa el paso 1 y vuelve a enviar."
        } else {
            "Manda lo de los últimos 29 días. Tarda unos segundos."
        }
        put(step(4, "Envía por primera vez", c.sent, current == 3, sentText) { card ->
            val result = Ui.body(this, prefs.lastResult ?: "", Ui.MUTED, 14f).apply { visibility = if (prefs.lastResult == null) View.GONE else View.VISIBLE }
            val button = Ui.key(this, "Enviar ahora")
            card.addView(button, Ui.gap(this, 12))
            card.addView(result, Ui.gap(this, 8))
            button.setOnClickListener {
                button.isEnabled = false
                button.text = "Enviando…"
                lifecycleScope.launch {
                    withContext(Dispatchers.IO) { Sync.run(this@MainActivity) }
                    render()
                }
            }
        }, 12)

        if (c.all) {
            put(Ui.key(this, "Abrir FacilFitness").apply {
                setOnClickListener { forceGuide = false; openApp() }
            }, 24)
        } else {
            put(Ui.key(this, "Terminar después", primary = false).apply {
                setOnClickListener { prefs.guideSkipped = true; forceGuide = false; openApp() }
            }, 24)
            put(Ui.body(this, "La guía la vuelves a abrir tocando \"Reloj\" arriba en la app.", Ui.MUTED, 13f), 10)
        }
    }

    /** Un paso de la guía. Solo el paso de ahora muestra sus botones; los listos se marcan con ✓. */
    private fun step(n: Int, title: String, done: Boolean, current: Boolean, text: String, actions: (LinearLayout) -> Unit): View {
        val card = Ui.card(this, highlighted = current)
        val space = Ui.dp(this, 12)
        val head = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        head.addView(Ui.badge(this, if (done) "✓" else n.toString(), done, current))
        head.addView(Ui.body(this, title, if (done || current) Ui.INK else Ui.MUTED, 17f).apply {
            typeface = Typeface.DEFAULT_BOLD
        }, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply { leftMargin = space })
        if (done) head.addView(Ui.body(this, "Listo", Ui.BRASS_DARK, 14f).apply { typeface = Typeface.DEFAULT_BOLD })
        card.addView(head)
        if (current) {
            card.addView(Ui.body(this, text, Ui.INK, 15f), Ui.gap(this, 10))
            actions(card)
        }
        return card
    }

    private fun renderHome(box: LinearLayout) {
        fun put(v: View, gap: Int = 16) = box.addView(v, Ui.gap(this, gap))
        put(Ui.body(this, "Conectado como ${prefs.name ?: "tu cuenta"}. Se envía solo cada hora.", Ui.MUTED), 8)

        val last = Ui.body(this, prefs.lastResult ?: "Todavía no se ha enviado nada.", Ui.INK, 15f)
        put(Ui.card(this, highlighted = false).apply { addView(last) }, 24)
        val now = Ui.key(this, "Enviar ahora")
        put(now, 12)
        now.setOnClickListener {
            now.isEnabled = false
            now.text = "Enviando…"
            lifecycleScope.launch {
                last.text = withContext(Dispatchers.IO) { Sync.run(this@MainActivity) }
                now.isEnabled = true
                now.text = "Enviar ahora"
            }
        }
        put(Ui.key(this, "Volver a la app").apply { setOnClickListener { openApp() } }, 20)
        put(Ui.key(this, "Ver la guía otra vez", primary = false).apply {
            setOnClickListener { forceGuide = true; render() }
        }, 24)
        put(Ui.key(this, "Salir", primary = false).apply {
            setOnClickListener {
                Sync.cancel(this@MainActivity)
                prefs.clear()
                CookieManager.getInstance().removeAllCookies(null)
                CookieManager.getInstance().flush()
                render()
            }
        }, 12)
    }

    /** La web dentro de la app. Desde la franja del reloj, solo se vuelve atrás. */
    private fun openApp() {
        if (!statusMode) startActivity(Intent(this, WebActivity::class.java))
        finish()
    }

    private fun firstName() = (prefs.name ?: "").trim().substringBefore(' ').ifBlank { "socio" }

    private fun openSamsungHealth() {
        val samsung = packageManager.getLaunchIntentForPackage("com.sec.android.app.shealth")
        val intent = samsung ?: runCatching { HealthConnectClient.getHealthConnectManageDataIntent(this) }.getOrNull()
        if (intent != null) runCatching { startActivity(intent) }
    }

    @SuppressLint("BatteryLife")
    private fun askBattery() {
        val ask = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName"))
        val fallback = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName"))
        runCatching { startActivity(ask) }.onFailure { runCatching { startActivity(fallback) } }
    }
}
