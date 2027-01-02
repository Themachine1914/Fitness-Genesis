package com.facilapp.bitacora

import android.content.Context
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import java.text.DateFormat
import java.util.Date
import java.util.concurrent.TimeUnit

object Sync {
    private const val WORK = "bitacora-cada-hora"

    /** Lee y envía. Devuelve el texto que se muestra en pantalla. */
    suspend fun run(context: Context): String {
        val prefs = Prefs(context)
        val token = prefs.token ?: return "Todavía no has entrado con tu cuenta."
        if (!HealthReader.available(context)) return "Health Connect no está disponible en este teléfono."
        val result = try {
            val payload = HealthReader(context).buildPayload(prefs.lastOkAt)
            val samples = payload.getJSONArray("samples").length()
            val workouts = payload.getJSONArray("workouts").length()
            Api.upload(token, payload)
            prefs.lastOkAt = System.currentTimeMillis()
            prefs.lastSamples = samples + workouts
            val plural = if (workouts == 1) "entrenamiento" else "entrenamientos"
            "Enviado ${stamp()}: $samples lecturas y $workouts $plural."
        } catch (e: ApiError) {
            if (e.status == 401) "La web no reconoce este teléfono. Sal y vuelve a entrar con tu cuenta."
            else "No se pudo enviar ${stamp()}: ${e.message}"
        } catch (e: SecurityException) {
            "Falta permiso de Health Connect. Abre la app y toca Dar permisos."
        } catch (e: Exception) {
            "No se pudo enviar ${stamp()}. Se intenta de nuevo en la próxima hora."
        }
        prefs.lastResult = result
        return result
    }

    fun schedule(context: Context) {
        val req = PeriodicWorkRequestBuilder<SyncWorker>(1, TimeUnit.HOURS)
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .build()
        WorkManager.getInstance(context).enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.UPDATE, req)
    }

    fun cancel(context: Context) {
        WorkManager.getInstance(context).cancelUniqueWork(WORK)
    }

    private fun stamp(): String = DateFormat.getTimeInstance(DateFormat.SHORT).format(Date())
}

class SyncWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result {
        Sync.run(applicationContext)
        // Siempre éxito: el próximo intento es en una hora, y así no se amontonan reintentos.
        return Result.success()
    }
}
