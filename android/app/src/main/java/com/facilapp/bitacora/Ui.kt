package com.facilapp.bitacora

import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.text.InputType
import android.view.Gravity
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView

/** Colores y piezas de la app web (estilo Báscula): menta, tinta y latón. */
object Ui {
    val MINT = Color.parseColor("#D8E8DF")
    val PAPER = Color.parseColor("#F3F7F4")
    val INK = Color.parseColor("#1F2A24")
    val MUTED = Color.parseColor("#56645C")
    val BRASS = Color.parseColor("#B08A3E")
    val RED = Color.parseColor("#A4372E")

    fun dp(c: Context, v: Int) = (v * c.resources.displayMetrics.density).toInt()

    fun title(c: Context, text: String) = TextView(c).apply {
        this.text = text
        textSize = 34f
        typeface = Typeface.create(Typeface.SERIF, Typeface.NORMAL)
        setTextColor(INK)
    }

    fun body(c: Context, text: String, color: Int = INK, size: Float = 16f) = TextView(c).apply {
        this.text = text
        textSize = size
        setTextColor(color)
        setLineSpacing(0f, 1.2f)
    }

    fun field(c: Context, hint: String, password: Boolean = false) = EditText(c).apply {
        this.hint = hint
        textSize = 17f
        setTextColor(INK)
        setHintTextColor(MUTED)
        inputType = if (password) InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
        else InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
        background = GradientDrawable().apply {
            setColor(PAPER)
            cornerRadius = dp(c, 12).toFloat()
            setStroke(dp(c, 1), MUTED)
        }
        setPadding(dp(c, 14), dp(c, 12), dp(c, 14), dp(c, 12))
    }

    /** Botón tipo tecla: tinta con borde inferior más grueso, como en la web. */
    fun key(c: Context, text: String, primary: Boolean = true) = Button(c).apply {
        this.text = text
        isAllCaps = false
        textSize = 16f
        typeface = Typeface.DEFAULT_BOLD
        stateListAnimator = null
        setTextColor(if (primary) MINT else INK)
        background = GradientDrawable().apply {
            setColor(if (primary) INK else PAPER)
            cornerRadius = dp(c, 14).toFloat()
            setStroke(dp(c, 2), INK)
        }
        setPadding(dp(c, 16), dp(c, 14), dp(c, 16), dp(c, 14))
        gravity = Gravity.CENTER
    }

    fun gap(c: Context, v: Int = 16) = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT,
    ).apply { topMargin = dp(c, v) }
}
