package com.facilapp.bitacora

import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

class ApiError(message: String, val status: Int = 0) : IOException(message)

/** Lo que queda al entrar: el token del teléfono, el nombre y la sesión de la web (líneas Set-Cookie). */
data class Connected(val token: String, val name: String, val webCookies: List<String>)

/** Habla con la web de FacilFitness. Todo por HTTPS. */
object Api {
    val base: String = BuildConfig.SERVER

    private fun open(path: String, method: String): HttpURLConnection =
        (URL(base + path).openConnection() as HttpURLConnection).apply {
            requestMethod = method
            connectTimeout = 20_000
            readTimeout = 60_000
            setRequestProperty("Accept", "application/json")
        }

    private fun send(c: HttpURLConnection, body: String?): Pair<Int, JSONObject> {
        if (body != null) {
            c.doOutput = true
            c.setRequestProperty("Content-Type", "application/json")
            c.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
        }
        val code = c.responseCode
        val stream = if (code in 200..299) c.inputStream else c.errorStream
        val text = stream?.bufferedReader()?.use { it.readText() } ?: ""
        val json = runCatching { JSONObject(text) }.getOrDefault(JSONObject())
        return code to json
    }

    private fun errorOf(json: JSONObject, code: Int, fallback: String) =
        ApiError(json.optString("error").ifBlank { "$fallback ($code)" }, code)

    /**
     * Entra con usuario y contraseña, y pide un token nuevo para este teléfono.
     * La contraseña solo viaja en esta llamada; no se guarda.
     */
    fun connect(user: String, password: String): Connected {
        val login = open("/api/login", "POST")
        val (code, json) = send(login, JSONObject().put("user", user).put("password", password).toString())
        if (code !in 200..299) throw errorOf(json, code, "No se pudo entrar")
        val setCookies = login.headerFields.entries
            .filter { it.key != null && it.key.equals("Set-Cookie", ignoreCase = true) }
            .flatMap { it.value }
        val cookie = setCookies.joinToString("; ") { it.substringBefore(';') }
        if (cookie.isBlank()) throw ApiError("La web no devolvió la sesión")

        val me = open("/api/users", "GET").apply { setRequestProperty("Cookie", cookie) }
        val (meCode, meJson) = send(me, null)
        val name = if (meCode in 200..299) meJson.optJSONObject("me")?.optString("name").orEmpty() else ""

        val tok = open("/api/users/token", "POST").apply { setRequestProperty("Cookie", cookie) }
        val (tCode, tJson) = send(tok, "{}")
        if (tCode !in 200..299) throw errorOf(tJson, tCode, "No se pudo crear el token")
        val token = tJson.optString("token")
        if (token.isBlank()) throw ApiError("La web no devolvió el token")
        return Connected(token, name.ifBlank { user }, setCookies)
    }

    /** Manda un lote en el formato propio de la app: { samples, workouts }. */
    fun upload(token: String, payload: JSONObject): JSONObject {
        val c = open("/api/health/import", "POST").apply { setRequestProperty("Authorization", "Bearer $token") }
        val (code, json) = send(c, payload.toString())
        if (code !in 200..299) throw errorOf(json, code, "La web no aceptó el envío")
        return json
    }
}
