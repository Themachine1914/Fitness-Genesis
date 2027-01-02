package com.facilapp.bitacora

import android.content.Context

/** Lo poco que la app guarda, en el almacenamiento privado de la app. */
class Prefs(context: Context) {
    private val p = context.getSharedPreferences("bitacora", Context.MODE_PRIVATE)

    var token: String?
        get() = p.getString("token", null)
        set(v) = p.edit().putString("token", v).apply()

    var name: String?
        get() = p.getString("name", null)
        set(v) = p.edit().putString("name", v).apply()

    /** Última vez que un envío salió bien (milisegundos). 0 = nunca. */
    var lastOkAt: Long
        get() = p.getLong("lastOkAt", 0L)
        set(v) = p.edit().putLong("lastOkAt", v).apply()

    /** Resumen corto del último intento, bueno o malo, para mostrarlo en pantalla. */
    var lastResult: String?
        get() = p.getString("lastResult", null)
        set(v) = p.edit().putString("lastResult", v).apply()

    /** La persona dijo que ya dejó a Samsung Health compartir con Health Connect. */
    var samsungShared: Boolean
        get() = p.getBoolean("samsungShared", false)
        set(v) = p.edit().putBoolean("samsungShared", v).apply()

    /** Lecturas del último envío bueno; si llegó algo, Samsung Health sí está compartiendo. */
    var lastSamples: Int
        get() = p.getInt("lastSamples", 0)
        set(v) = p.edit().putInt("lastSamples", v).apply()

    /** Dejó la guía para después; la app abre la web igual. */
    var guideSkipped: Boolean
        get() = p.getBoolean("guideSkipped", false)
        set(v) = p.edit().putBoolean("guideSkipped", v).apply()

    fun clear() = p.edit().clear().apply()
}
