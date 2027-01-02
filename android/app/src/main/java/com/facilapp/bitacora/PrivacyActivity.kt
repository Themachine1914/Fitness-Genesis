package com.facilapp.bitacora

import android.app.Activity
import android.os.Bundle
import android.widget.ScrollView
import android.widget.TextView

/** La pantalla que Health Connect muestra cuando preguntas qué hace la app con tus datos. */
class PrivacyActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val pad = (24 * resources.displayMetrics.density).toInt()
        val text = TextView(this).apply {
            setPadding(pad, pad, pad, pad)
            textSize = 16f
            setTextColor(Ui.INK)
            text = """
                Cómo usa FacilFitness tus datos de salud

                FacilFitness lee de Health Connect tus pasos, calorías activas, entrenamientos, pulso, pulso en reposo, variabilidad del pulso, sueño, peso y presión.

                Los manda cada hora a tu cuenta de FacilFitness, y solo a tu cuenta. No escribe nada en Health Connect y no comparte tus datos con nadie más.

                Puedes quitar los permisos cuando quieras en Health Connect, o tocar Salir en la app.
            """.trimIndent()
        }
        setContentView(ScrollView(this).apply { setBackgroundColor(Ui.MINT); addView(text) })
    }
}
