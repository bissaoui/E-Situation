package com.andzoa.app.ui.screens

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.andzoa.app.network.KpiApi
import com.andzoa.app.network.StatusKpi
import com.andzoa.app.network.StatusKpiResult
import com.andzoa.app.ui.theme.App1Theme
import com.andzoa.app.ui.theme.GoldContainer
import com.andzoa.app.ui.theme.GoldSecondary
import com.andzoa.app.ui.theme.GreenContainer
import com.andzoa.app.ui.theme.GreenPrimary
import kotlinx.coroutines.launch

private sealed interface HomeUiState {
    data object Loading : HomeUiState
    data class Error(val message: String) : HomeUiState
    data class Success(val kpi: StatusKpi) : HomeUiState
}

private enum class KpiKey {
    PAYED,
    REJECTED,
    CANCELED,
    OTHER
}

private data class DashboardSlice(
    val key: KpiKey,
    val count: Int,
    val percentage: Double,
    val color: Color
)

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun HomeScreen(
    modifier: Modifier = Modifier,
    username: String,
    onAuthExpired: () -> Unit
) {
    var uiState by remember { mutableStateOf<HomeUiState>(HomeUiState.Loading) }
    val scope = rememberCoroutineScope()

    suspend fun loadDashboard() {
        uiState = HomeUiState.Loading
        when (val result = KpiApi.fetchStatusKpi()) {
            StatusKpiResult.AuthExpired -> onAuthExpired()
            StatusKpiResult.Forbidden -> {
                uiState = HomeUiState.Error("Vous n'avez pas l'autorisation de voir les KPI (403).")
            }

            StatusKpiResult.RateLimited -> {
                uiState = HomeUiState.Error("Trop de requetes (429). Merci de patienter puis reessayer.")
            }

            is StatusKpiResult.Error -> {
                uiState = HomeUiState.Error(result.message)
            }

            is StatusKpiResult.Success -> {
                uiState = HomeUiState.Success(result.kpi)
            }
        }
    }

    LaunchedEffect(Unit) {
        loadDashboard()
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(
                brush = Brush.verticalGradient(
                    colors = listOf(
                        GoldSecondary.copy(alpha = 0.14f),
                        MaterialTheme.colorScheme.background,
                        GreenPrimary.copy(alpha = 0.09f)
                    )
                )
            )
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text(
            text = "Accueil",
            style = MaterialTheme.typography.headlineMedium
        )
        Text(
            text = "Bienvenue, $username",
            style = MaterialTheme.typography.titleLarge
        )

        when (val state = uiState) {
            HomeUiState.Loading -> {
                DashboardCard {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        CircularProgressIndicator(color = GreenPrimary)
                        Spacer(modifier = Modifier.height(12.dp))
                        Text(
                            text = "Chargement du tableau de bord...",
                            style = MaterialTheme.typography.bodyLarge
                        )
                    }
                }
            }

            is HomeUiState.Error -> {
                Card(
                    colors = CardDefaults.cardColors(containerColor = GoldContainer),
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp)
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Text(
                            text = state.message,
                            style = MaterialTheme.typography.bodyLarge,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        Button(onClick = { scope.launch { loadDashboard() } }) {
                            Text("Reessayer")
                        }
                    }
                }
            }

            is HomeUiState.Success -> {
                val slices = remember(state.kpi) { buildDashboardSlices(state.kpi) }
                DashboardCard {
                    Text(
                        text = "Perimetre: ${formatScope(state.kpi.scope)}",
                        style = MaterialTheme.typography.bodySmall,
                        color = Color(0xFF6B7280)
                    )
                    Spacer(modifier = Modifier.height(12.dp))

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Repartition des statuts",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold
                        )
                        Button(onClick = { scope.launch { loadDashboard() } }) {
                            Text("Actualiser")
                        }
                    }

                    Spacer(modifier = Modifier.height(12.dp))

                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        SummaryBadge("Paye", state.kpi.payed, colorFor(KpiKey.PAYED))
                        SummaryBadge("Rejete", state.kpi.rejected, colorFor(KpiKey.REJECTED))
                        SummaryBadge("Annule", state.kpi.canceled, colorFor(KpiKey.CANCELED))
                        SummaryBadge("TP", state.kpi.other, colorFor(KpiKey.OTHER))
                    }

                    Spacer(modifier = Modifier.height(16.dp))

                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(20.dp),
                        verticalArrangement = Arrangement.spacedBy(20.dp)
                    ) {
                        DonutChart(
                            slices = slices,
                            total = state.kpi.total
                        )

                        Column(
                            verticalArrangement = Arrangement.spacedBy(10.dp),
                            modifier = Modifier.padding(top = 6.dp)
                        ) {
                            slices.forEach { slice ->
                                LegendRow(slice = slice)
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(14.dp))

                    Text(
                        text = "Total des dossiers: ${state.kpi.total}",
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = FontWeight.SemiBold,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }
        }

        Card(
            colors = CardDefaults.cardColors(containerColor = GreenContainer),
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(12.dp)
        ) {
            Text(
                text = "Utilisez le menu pour ouvrir les situations, les parametres ou vous deconnecter.",
                style = MaterialTheme.typography.bodyLarge,
                modifier = Modifier.padding(16.dp)
            )
        }
    }
}

@Composable
private fun DashboardCard(content: @Composable ColumnScope.() -> Unit) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.cardColors(containerColor = Color.White),
        border = BorderStroke(1.dp, Color(0xFFDCE3DB))
    ) {
        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(0.dp),
            content = content
        )
    }
}

@Composable
private fun SummaryBadge(label: String, value: Int, color: Color) {
    Surface(
        shape = RoundedCornerShape(999.dp),
        color = Color.White,
        tonalElevation = 0.dp,
        modifier = Modifier.border(
            width = 1.dp,
            color = Color(0xFFD1D5DB),
            shape = RoundedCornerShape(999.dp)
        )
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .size(10.dp)
                    .background(color = color, shape = CircleShape)
            )
            Text(
                text = label,
                style = MaterialTheme.typography.labelLarge,
                fontWeight = FontWeight.SemiBold
            )
            Text(
                text = value.toString(),
                style = MaterialTheme.typography.labelLarge
            )
        }
    }
}

@Composable
private fun LegendRow(slice: DashboardSlice) {
    Row(
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .size(12.dp)
                .background(color = slice.color, shape = CircleShape)
        )
        Column {
            Text(
                text = labelFor(slice.key),
                style = MaterialTheme.typography.bodySmall,
                fontWeight = FontWeight.Bold
            )
            Text(
                text = "${slice.count} (${slice.percentage.formatOneDecimal()}%)",
                style = MaterialTheme.typography.bodySmall,
                color = Color(0xFF6B7280)
            )
        }
    }
}

@Composable
private fun DonutChart(
    slices: List<DashboardSlice>,
    total: Int
) {
    val angles = remember(slices, total) { buildChartAngles(slices, total) }
    val ringColor = Color(0xFFE5E7EB)

    Box(
        modifier = Modifier.size(220.dp),
        contentAlignment = Alignment.Center
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val strokeWidth = size.minDimension * 0.22f
            drawArc(
                color = ringColor,
                startAngle = -90f,
                sweepAngle = 360f,
                useCenter = false,
                topLeft = Offset.Zero,
                size = Size(size.width, size.height),
                style = Stroke(width = strokeWidth, cap = StrokeCap.Butt)
            )

            angles.forEach { slice ->
                drawArc(
                    color = slice.color,
                    startAngle = slice.startAngle - 90f,
                    sweepAngle = slice.sweepAngle,
                    useCenter = false,
                    topLeft = Offset.Zero,
                    size = Size(size.width, size.height),
                    style = Stroke(width = strokeWidth, cap = StrokeCap.Butt)
                )
            }
        }

        Box(
            modifier = Modifier
                .size(92.dp)
                .background(color = Color.White, shape = CircleShape)
                .drawBehind {
                    drawCircle(
                        color = ringColor,
                        style = Stroke(width = 1.dp.toPx())
                    )
                },
            contentAlignment = Alignment.Center
        ) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(
                    text = "TT",
                    style = MaterialTheme.typography.labelMedium,
                    color = Color(0xFF6B7280),
                    fontWeight = FontWeight.SemiBold
                )
                Text(
                    text = total.toString(),
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Bold
                )
            }
        }
    }
}

private data class ChartAngle(
    val color: Color,
    val startAngle: Float,
    val sweepAngle: Float
)

private fun buildDashboardSlices(kpi: StatusKpi): List<DashboardSlice> {
    val fallback = mutableMapOf(
        KpiKey.PAYED to Pair(kpi.payed, 0.0),
        KpiKey.REJECTED to Pair(kpi.rejected, 0.0),
        KpiKey.CANCELED to Pair(kpi.canceled, 0.0),
        KpiKey.OTHER to Pair(kpi.other, 0.0)
    )

    kpi.chart.forEach { slice ->
        val key = when (slice.label.trim().uppercase()) {
            "PAYED" -> KpiKey.PAYED
            "REJECTED" -> KpiKey.REJECTED
            "CANCELED" -> KpiKey.CANCELED
            "OTHER" -> KpiKey.OTHER
            else -> null
        } ?: return@forEach

        fallback[key] = slice.count to slice.percentage
    }

    val safeTotal = if (kpi.total > 0) kpi.total else fallback.values.sumOf { it.first }

    return KpiKey.values().map { key ->
        val (count, fallbackPercentage) = fallback.getValue(key)
        val percentage = if (safeTotal > 0) {
            ((count.toDouble() * 100.0) / safeTotal.toDouble())
        } else {
            fallbackPercentage
        }

        DashboardSlice(
            key = key,
            count = count,
            percentage = percentage.coerceAtLeast(0.0),
            color = colorFor(key)
        )
    }
}

private fun buildChartAngles(
    slices: List<DashboardSlice>,
    total: Int
): List<ChartAngle> {
    val nonZero = slices.filter { it.count > 0 }
    if (nonZero.isEmpty()) return emptyList()

    val safeTotal = if (total > 0) total else nonZero.sumOf { it.count }
    if (safeTotal <= 0) return emptyList()

    val minVisibleAngle = 8f
    val rawAngles = nonZero.map { (it.count.toFloat() / safeTotal.toFloat()) * 360f }
    val adjustedAngles = rawAngles.toMutableList()

    if (minVisibleAngle * nonZero.size >= 360f) {
        adjustedAngles.indices.forEach { adjustedAngles[it] = 360f / nonZero.size.toFloat() }
    } else {
        adjustedAngles.indices.forEach { index ->
            adjustedAngles[index] = maxOf(adjustedAngles[index], minVisibleAngle)
        }

        val overflow = adjustedAngles.sum() - 360f
        if (overflow > 0f) {
            val flexes = adjustedAngles.map { maxOf(0f, it - minVisibleAngle) }
            val totalFlex = flexes.sum()
            if (totalFlex > 0f) {
                adjustedAngles.indices.forEach { index ->
                    val reducible = flexes[index]
                    if (reducible > 0f) {
                        val reduction = overflow * (reducible / totalFlex)
                        adjustedAngles[index] = maxOf(minVisibleAngle, adjustedAngles[index] - reduction)
                    }
                }
            }
        }
    }

    val delta = 360f - adjustedAngles.sum()
    if (kotlin.math.abs(delta) > 0.0001f) {
        val largestIndex = adjustedAngles.indices.maxByOrNull { adjustedAngles[it] } ?: 0
        adjustedAngles[largestIndex] += delta
    }

    var cumulative = 0f
    return nonZero.mapIndexed { index, slice ->
        val start = cumulative
        val sweep = adjustedAngles[index]
        cumulative += sweep
        ChartAngle(
            color = slice.color,
            startAngle = start,
            sweepAngle = sweep
        )
    }
}

private fun formatScope(scope: String): String {
    return when (scope) {
        "" -> "UTILISATEUR ACTUEL"
        "ALL" -> "TOUS LES PROJETS"
        "DDZA_ONLY" -> "DDZA UNIQUEMENT"
        "DDZO_ONLY" -> "DDZO UNIQUEMENT"
        else -> scope.replace('_', ' ')
    }
}

private fun colorFor(key: KpiKey): Color {
    return when (key) {
        KpiKey.PAYED -> Color(0xFF0E9F6E)
        KpiKey.REJECTED -> Color(0xFFE11D48)
        KpiKey.CANCELED -> Color(0xFFF59E0B)
        KpiKey.OTHER -> Color(0xFF2563EB)
    }
}

private fun labelFor(key: KpiKey): String {
    return when (key) {
        KpiKey.PAYED -> "Paye"
        KpiKey.REJECTED -> "Rejete"
        KpiKey.CANCELED -> "Annule"
        KpiKey.OTHER -> "TP"
    }
}

private fun Double.formatOneDecimal(): String = String.format("%.1f", this)

@androidx.compose.ui.tooling.preview.Preview(showBackground = true)
@Composable
private fun HomeScreenPreview() {
    App1Theme {
        HomeScreen(
            username = "demo_user",
            onAuthExpired = {}
        )
    }
}
