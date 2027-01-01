package com.facilapp.bitacora

import android.content.Context
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.HealthConnectFeatures
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.BloodPressureRecord
import androidx.health.connect.client.records.DistanceRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.HeartRateRecord
import androidx.health.connect.client.records.HeartRateVariabilityRmssdRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.RestingHeartRateRecord
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.request.AggregateGroupByPeriodRequest
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import org.json.JSONArray
import org.json.JSONObject
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.Period
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import kotlin.reflect.KClass

/** Lee Health Connect y arma el lote que entiende /api/health/import. */
class HealthReader(private val context: Context) {

    companion object {
        const val SOURCE = "Health Connect"
        /** Health Connect solo deja leer 30 días hacia atrás sin un permiso extra. */
        const val FIRST_SYNC_DAYS = 29L
        /** En cada envío se vuelven a leer estos días, por si el reloj sincronizó tarde. */
        const val OVERLAP_DAYS = 2L

        val READ_PERMISSIONS: Set<String> = setOf(
            StepsRecord::class, ActiveCaloriesBurnedRecord::class, ExerciseSessionRecord::class,
            HeartRateRecord::class, RestingHeartRateRecord::class, HeartRateVariabilityRmssdRecord::class,
            SleepSessionRecord::class, WeightRecord::class, BloodPressureRecord::class, DistanceRecord::class,
        ).map { HealthPermission.getReadPermission(it) }.toSet()

        const val BACKGROUND = HealthPermission.PERMISSION_READ_HEALTH_DATA_IN_BACKGROUND

        private val ISO: DateTimeFormatter = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ssXXX")

        fun available(context: Context) =
            HealthConnectClient.getSdkStatus(context) == HealthConnectClient.SDK_AVAILABLE
    }

    private val client by lazy { HealthConnectClient.getOrCreate(context) }
    private val zone: ZoneId get() = ZoneId.systemDefault()

    private fun iso(t: Instant) = ISO.format(t.atZone(zone))

    suspend fun granted(): Set<String> = client.permissionController.getGrantedPermissions()

    fun backgroundSupported(): Boolean =
        client.features.getFeatureStatus(HealthConnectFeatures.FEATURE_READ_HEALTH_DATA_IN_BACKGROUND) ==
            HealthConnectFeatures.FEATURE_STATUS_AVAILABLE

    /** Lee desde [sinceMillis] (o 29 días si nunca ha enviado) hasta ahora. */
    suspend fun buildPayload(sinceMillis: Long): JSONObject {
        val granted = granted()
        val now = Instant.now()
        val today = LocalDate.now(zone)
        val firstDay = if (sinceMillis <= 0L) {
            today.minusDays(FIRST_SYNC_DAYS)
        } else {
            Instant.ofEpochMilli(sinceMillis).atZone(zone).toLocalDate().minusDays(OVERLAP_DAYS)
        }.coerceAtLeast(today.minusDays(FIRST_SYNC_DAYS))
        val from = firstDay.atStartOfDay(zone).toInstant()
        val range = TimeRangeFilter.between(from, now)

        fun can(k: KClass<out Record>) = HealthPermission.getReadPermission(k) in granted

        val samples = JSONArray()
        fun sample(metric: String, start: Instant, end: Instant?, value: Double?, unit: String, source: String, extra: JSONObject? = null) {
            val s = JSONObject().put("metric", metric).put("start", iso(start)).put("unit", unit).put("source", source)
            if (end != null) s.put("end", iso(end))
            if (value != null) s.put("value", value)
            if (extra != null) s.put("extra", extra)
            samples.put(s)
        }

        // Pasos y calorías activas: un total por día. Health Connect ya quita lo repetido
        // entre el reloj y el teléfono.
        val dailyMetrics = buildSet {
            if (can(StepsRecord::class)) add(StepsRecord.COUNT_TOTAL)
            if (can(ActiveCaloriesBurnedRecord::class)) add(ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL)
        }
        if (dailyMetrics.isNotEmpty()) {
            val groups = client.aggregateGroupByPeriod(
                AggregateGroupByPeriodRequest(
                    metrics = dailyMetrics,
                    timeRangeFilter = TimeRangeFilter.between(firstDay.atStartOfDay(), today.plusDays(1).atStartOfDay()),
                    timeRangeSlicer = Period.ofDays(1),
                ),
            )
            for (g in groups) {
                val start = g.startTime.atZone(zone).toInstant()
                val end = g.endTime.atZone(zone).toInstant()
                g.result[StepsRecord.COUNT_TOTAL]?.let { sample("step_count", start, end, it.toDouble(), "count", SOURCE) }
                g.result[ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL]?.let {
                    sample("active_energy", start, end, Math.round(it.inKilocalories * 10) / 10.0, "kcal", SOURCE)
                }
            }
        }

        if (can(RestingHeartRateRecord::class)) {
            readAll(RestingHeartRateRecord::class, range).forEach {
                sample("resting_heart_rate", it.time, null, it.beatsPerMinute.toDouble(), "count/min", it.metadata.dataOrigin.packageName)
            }
        }
        if (can(HeartRateVariabilityRmssdRecord::class)) {
            readAll(HeartRateVariabilityRmssdRecord::class, range).forEach {
                sample("heart_rate_variability", it.time, null, it.heartRateVariabilityMillis, "ms", it.metadata.dataOrigin.packageName)
            }
        }
        if (can(WeightRecord::class)) {
            readAll(WeightRecord::class, range).forEach {
                sample("weight_body_mass", it.time, null, Math.round(it.weight.inKilograms * 100) / 100.0, "kg", it.metadata.dataOrigin.packageName)
            }
        }
        if (can(BloodPressureRecord::class)) {
            readAll(BloodPressureRecord::class, range).forEach {
                val extra = JSONObject()
                    .put("systolic", Math.round(it.systolic.inMillimetersOfMercury))
                    .put("diastolic", Math.round(it.diastolic.inMillimetersOfMercury))
                sample("blood_pressure", it.time, null, null, "mmHg", it.metadata.dataOrigin.packageName, extra)
            }
        }
        if (can(SleepSessionRecord::class)) {
            readAll(SleepSessionRecord::class, range).forEach { night ->
                val asleep = night.stages.filter { it.stage in ASLEEP_STAGES }
                val seconds = if (asleep.isNotEmpty()) {
                    asleep.sumOf { Duration.between(it.startTime, it.endTime).seconds }
                } else {
                    Duration.between(night.startTime, night.endTime).seconds
                }
                val hours = Math.round(seconds / 360.0) / 10.0
                val extra = JSONObject().put("totalSleep", hours).put("sleepStart", iso(night.startTime)).put("sleepEnd", iso(night.endTime))
                sample("sleep_analysis", night.startTime, night.endTime, hours, "hr", night.metadata.dataOrigin.packageName, extra)
            }
        }

        val workouts = JSONArray()
        if (can(ExerciseSessionRecord::class)) {
            readAll(ExerciseSessionRecord::class, range).forEach { w -> workouts.put(workout(w, granted)) }
        }
        return JSONObject().put("samples", samples).put("workouts", workouts)
    }

    private suspend fun workout(w: ExerciseSessionRecord, granted: Set<String>): JSONObject {
        val o = JSONObject()
            .put("id", "hc-" + w.metadata.id)
            .put("type", exerciseName(w.exerciseType, w.title))
            .put("start", iso(w.startTime))
            .put("end", iso(w.endTime))
            .put("duration_min", Math.round(Duration.between(w.startTime, w.endTime).seconds / 6.0) / 10.0)
            .put("source", w.metadata.dataOrigin.packageName)
        val metrics = buildSet {
            if (HealthPermission.getReadPermission(HeartRateRecord::class) in granted) add(HeartRateRecord.BPM_AVG)
            if (HealthPermission.getReadPermission(ActiveCaloriesBurnedRecord::class) in granted) add(ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL)
            if (HealthPermission.getReadPermission(DistanceRecord::class) in granted) add(DistanceRecord.DISTANCE_TOTAL)
        }
        if (metrics.isNotEmpty()) {
            runCatching {
                client.aggregate(AggregateRequest(metrics, TimeRangeFilter.between(w.startTime, w.endTime)))
            }.getOrNull()?.let { r ->
                r[HeartRateRecord.BPM_AVG]?.let { o.put("avg_hr", it) }
                r[ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL]?.let { o.put("active_kcal", Math.round(it.inKilocalories)) }
                r[DistanceRecord.DISTANCE_TOTAL]?.let { if (it.inKilometers > 0.01) o.put("distance_km", Math.round(it.inKilometers * 100) / 100.0) }
            }
        }
        return o
    }

    private suspend fun <T : Record> readAll(type: KClass<T>, range: TimeRangeFilter): List<T> {
        val out = mutableListOf<T>()
        var page: String? = null
        do {
            val res = client.readRecords(ReadRecordsRequest(recordType = type, timeRangeFilter = range, pageToken = page))
            out += res.records
            page = res.pageToken
        } while (page != null && out.size < 5000)
        return out
    }
}

private val ASLEEP_STAGES = setOf(
    SleepSessionRecord.STAGE_TYPE_SLEEPING,
    SleepSessionRecord.STAGE_TYPE_LIGHT,
    SleepSessionRecord.STAGE_TYPE_DEEP,
    SleepSessionRecord.STAGE_TYPE_REM,
)

/** Nombre en inglés que la web ya sabe clasificar (caminata, carrera, fuerza…). */
fun exerciseName(type: Int, title: String?): String = when (type) {
    ExerciseSessionRecord.EXERCISE_TYPE_WALKING -> "Walking"
    ExerciseSessionRecord.EXERCISE_TYPE_HIKING -> "Hiking"
    ExerciseSessionRecord.EXERCISE_TYPE_RUNNING -> "Running"
    ExerciseSessionRecord.EXERCISE_TYPE_RUNNING_TREADMILL -> "Treadmill Running"
    ExerciseSessionRecord.EXERCISE_TYPE_BIKING -> "Cycling"
    ExerciseSessionRecord.EXERCISE_TYPE_BIKING_STATIONARY -> "Indoor Cycle"
    ExerciseSessionRecord.EXERCISE_TYPE_STRENGTH_TRAINING -> "Traditional Strength Training"
    ExerciseSessionRecord.EXERCISE_TYPE_WEIGHTLIFTING -> "Traditional Strength Training"
    ExerciseSessionRecord.EXERCISE_TYPE_CALISTHENICS -> "Functional Strength Training"
    ExerciseSessionRecord.EXERCISE_TYPE_HIGH_INTENSITY_INTERVAL_TRAINING -> "HIIT"
    ExerciseSessionRecord.EXERCISE_TYPE_ELLIPTICAL -> "Elliptical"
    ExerciseSessionRecord.EXERCISE_TYPE_STAIR_CLIMBING_MACHINE -> "Stair Stepper"
    ExerciseSessionRecord.EXERCISE_TYPE_SWIMMING_POOL -> "Pool Swim"
    ExerciseSessionRecord.EXERCISE_TYPE_SWIMMING_OPEN_WATER -> "Open Water Swim"
    ExerciseSessionRecord.EXERCISE_TYPE_YOGA -> "Yoga"
    else -> title?.takeIf { it.isNotBlank() } ?: "Workout"
}
