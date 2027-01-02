package com.facilapp.bitacora

import android.app.Activity
import android.view.View
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat

/** Android 15 dibuja la app detrás de la barra de arriba; esto deja el contenido en su sitio. */
fun Activity.fitSystemBars(root: View, extraTop: Int = 0, extraSides: Int = 0, extraBottom: Int = 0) {
    WindowCompat.getInsetsController(window, root).isAppearanceLightStatusBars = true
    WindowCompat.getInsetsController(window, root).isAppearanceLightNavigationBars = true
    ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
        val b = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime())
        v.setPadding(b.left + extraSides, b.top + extraTop, b.right + extraSides, b.bottom + extraBottom)
        WindowInsetsCompat.CONSUMED
    }
}
