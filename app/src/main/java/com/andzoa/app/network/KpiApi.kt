package com.andzoa.app.network

data class StatusKpiSliceBody(
    val label: String? = null,
    val count: Long? = null,
    val percentage: Double? = null
)

data class StatusKpiResponseBody(
    val scope: String? = null,
    val total: Long? = null,
    val payed: Long? = null,
    val rejected: Long? = null,
    val canceled: Long? = null,
    val other: Long? = null,
    val chart: List<StatusKpiSliceBody>? = null
)

data class StatusKpiSlice(
    val label: String,
    val count: Int,
    val percentage: Double
)

data class StatusKpi(
    val scope: String,
    val total: Int,
    val payed: Int,
    val rejected: Int,
    val canceled: Int,
    val other: Int,
    val chart: List<StatusKpiSlice>
)

sealed interface StatusKpiResult {
    data class Success(val kpi: StatusKpi) : StatusKpiResult
    data object AuthExpired : StatusKpiResult
    data object Forbidden : StatusKpiResult
    data object RateLimited : StatusKpiResult
    data class Error(val message: String) : StatusKpiResult
}

object KpiApi {
    suspend fun fetchStatusKpi(): StatusKpiResult {
        return try {
            val response = ApiClient.api.getStatusKpi()
            when (response.code()) {
                200 -> {
                    val body = response.body()
                    if (body == null) {
                        StatusKpiResult.Error("Reponse KPI vide depuis le serveur.")
                    } else {
                        StatusKpiResult.Success(body.toStatusKpi())
                    }
                }

                401 -> {
                    ApiClient.clearSession()
                    StatusKpiResult.AuthExpired
                }

                403 -> StatusKpiResult.Forbidden
                429 -> StatusKpiResult.RateLimited
                else -> StatusKpiResult.Error("Impossible de charger les KPI (HTTP ${response.code()}).")
            }
        } catch (_: Exception) {
            StatusKpiResult.Error("Impossible de charger les donnees KPI. Verifiez la connexion serveur.")
        }
    }
}

private fun StatusKpiResponseBody.toStatusKpi(): StatusKpi {
    val parsedChart = chart.orEmpty().mapNotNull { it.toSlice() }
    return StatusKpi(
        scope = scope.orEmpty(),
        total = total.toSafeInt(),
        payed = payed.toSafeInt(),
        rejected = rejected.toSafeInt(),
        canceled = canceled.toSafeInt(),
        other = other.toSafeInt(),
        chart = parsedChart
    )
}

private fun StatusKpiSliceBody.toSlice(): StatusKpiSlice? {
    val safeLabel = label?.trim().orEmpty()
    if (safeLabel.isEmpty()) return null

    return StatusKpiSlice(
        label = safeLabel,
        count = count.toSafeInt(),
        percentage = (percentage ?: 0.0).coerceAtLeast(0.0)
    )
}

private fun Long?.toSafeInt(): Int {
    val value = this ?: 0L
    return value.coerceAtLeast(0L).coerceAtMost(Int.MAX_VALUE.toLong()).toInt()
}
