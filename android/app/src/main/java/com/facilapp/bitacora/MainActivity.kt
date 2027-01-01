package com.facilapp.bitacora

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.view.View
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
            setPadding(pad, Ui.dp(this@MainActivity, 48), pad, pad)
        }
        setContentView(ScrollView(this).apply {
            setBackgroundColor(Ui.MINT)
            isFillViewport = true
            addView(root)
        })
    }

    override fun onResume() {
        super.onResume()
        render()
    }

    private fun add(v: View, gap: Int = 16) = root.addView(v, Ui.gap(this, gap))

    private fun render() {
        root.removeAllViews()
        root.addView(Ui.title(this, "Bitácora"))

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
        add(Ui.body(this, "Entra con el usuario y la contraseña que te dio Genesis. Después, esta app manda cada hora lo que tu reloj guarda en Samsung Health.", Ui.MUTED), 8)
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
                result.onSuccess { (token, name) ->
                    prefs.token = token
                    prefs.name = name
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

    private fun renderConnected() {
        add(Ui.body(this, "Conectado como ${prefs.name ?: "tu cuenta"}.", Ui.MUTED), 8)
        val reader = HealthReader(this)
        val box = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        add(box, 8)
        lifecycleScope.launch {
            val granted = runCatching { reader.granted() }.getOrDefault(emptySet())
            val bgSupported = runCatching { reader.backgroundSupported() }.getOrDefault(false)
            val missingRead = HealthReader.READ_PERMISSIONS - granted
            val missingBg = bgSupported && HealthReader.BACKGROUND !in granted
            fillConnected(box, missingRead.size, missingBg, bgSupported)
        }
    }

    private fun fillConnected(box: LinearLayout, missingRead: Int, missingBg: Boolean, bgSupported: Boolean) {
        fun put(v: View, gap: Int = 16) = box.addView(v, Ui.gap(this, gap))

        if (missingRead > 0 || missingBg) {
            val what = when {
                missingRead == HealthReader.READ_PERMISSIONS.size -> "Dale permiso para leer tus datos de salud."
                missingRead > 0 -> "Faltan $missingRead permisos. Sin ellos esos datos no pasan."
                else -> "Falta el permiso de leer en segundo plano. Sin él, solo se envía cuando abres la app."
            }
            put(Ui.body(this, what), 20)
            put(Ui.key(this, "Dar permisos").apply {
                setOnClickListener {
                    val ask = if (bgSupported) HealthReader.READ_PERMISSIONS + HealthReader.BACKGROUND else HealthReader.READ_PERMISSIONS
                    askPermissions.launch(ask)
                }
            }, 12)
        } else {
            put(Ui.body(this, "Todo listo. Se envía solo cada hora, aunque no abras la app."), 20)
        }
        if (!bgSupported) {
            put(Ui.body(this, "Tu versión de Health Connect no deja leer en segundo plano. Abre la app de vez en cuando para que se envíe.", Ui.MUTED, 14f), 12)
        }

        val last = Ui.body(this, prefs.lastResult ?: "Todavía no se ha enviado nada.", Ui.MUTED, 15f)
        put(last, 24)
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

        put(Ui.body(this, "Si Samsung cierra las apps dormidas, los envíos se atrasan. Pon Bitácora en \"Sin restricciones\" en la batería.", Ui.MUTED, 14f), 28)
        put(Ui.key(this, "Abrir ajustes de batería", primary = false).apply {
            setOnClickListener {
                val app = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName"))
                startActivity(app)
            }
        }, 12)
        put(Ui.key(this, "Salir", primary = false).apply {
            setOnClickListener {
                Sync.cancel(this@MainActivity)
                prefs.clear()
                render()
            }
        }, 12)
    }
}
