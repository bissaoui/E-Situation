package com.andzoa.app.ui.screens

import android.app.DatePickerDialog
import android.content.ActivityNotFoundException
import android.content.Intent
import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AssistChip
import androidx.compose.material3.AssistChipDefaults
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.core.content.FileProvider
import com.andzoa.app.network.BeFileApi
import com.andzoa.app.network.BeFileResult
import com.andzoa.app.network.SituationApi
import com.andzoa.app.network.SituationItem
import com.andzoa.app.network.SituationResult
import com.andzoa.app.ui.theme.App1Theme
import com.andzoa.app.ui.theme.GoldSecondary
import com.andzoa.app.ui.theme.GreenPrimary
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.text.Normalizer
import java.util.Calendar
import kotlin.math.max
import kotlin.math.min

private const val ITEMS_PER_PAGE = 25

private sealed interface SituationsUiState {
    data object Loading : SituationsUiState
    data class Success(val situations: List<SituationItem>) : SituationsUiState
    data class Error(val message: String) : SituationsUiState
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SituationsScreen(
    modifier: Modifier = Modifier,
    onAuthExpired: () -> Unit
) {
    var uiState by remember { mutableStateOf<SituationsUiState>(SituationsUiState.Loading) }

    var appliedBeneficiaire by remember { mutableStateOf("") }
    var appliedDate by remember { mutableStateOf("") }
    var appliedSituation by remember { mutableStateOf("All") }
    var selectedSituationDetails by remember { mutableStateOf<SituationItem?>(null) }

    var sheetVisible by remember { mutableStateOf(false) }
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = false)

    var currentPage by remember { mutableIntStateOf(1) }
    val scope = rememberCoroutineScope()
    val context = LocalContext.current

    suspend fun loadSituations() {
        uiState = SituationsUiState.Loading

        when (val result = SituationApi.fetchSituations()) {
            is SituationResult.Success -> {
                uiState = SituationsUiState.Success(result.situations)
                currentPage = 1
            }

            SituationResult.AuthExpired -> {
                onAuthExpired()
            }

            SituationResult.Forbidden -> {
                uiState = SituationsUiState.Error("You are not allowed to view situations (403).")
            }

            SituationResult.RateLimited -> {
                uiState = SituationsUiState.Error("Too many requests (429). Please wait and retry.")
            }

            is SituationResult.Error -> {
                uiState = SituationsUiState.Error(result.message)
            }
        }
    }

    LaunchedEffect(Unit) {
        loadSituations()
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
            .padding(20.dp)
    ) {
        Text(
            text = "Situations",
            style = MaterialTheme.typography.headlineMedium
        )

        Spacer(modifier = Modifier.height(12.dp))

        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            OutlinedButton(onClick = { sheetVisible = true }) {
                Text("Filter")
            }
        }

        Spacer(modifier = Modifier.height(10.dp))

        val activeFilterCount = listOf(
            appliedBeneficiaire.isNotBlank(),
            appliedDate.isNotBlank(),
            appliedSituation != "All"
        ).count { it }

        Text(
            text = if (activeFilterCount > 0) "Filters active: $activeFilterCount" else "No filters",
            style = MaterialTheme.typography.bodyMedium
        )

        Spacer(modifier = Modifier.height(14.dp))

        when (val state = uiState) {
            SituationsUiState.Loading -> {
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    verticalArrangement = Arrangement.Center
                ) {
                    CircularProgressIndicator()
                    Text("Loading situations...", modifier = Modifier.padding(top = 8.dp))
                }
            }

            is SituationsUiState.Error -> {
                Card(
                    colors = CardDefaults.cardColors(
                        containerColor = MaterialTheme.colorScheme.secondaryContainer
                    )
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Text(state.message)
                        Button(
                            onClick = { scope.launch { loadSituations() } },
                            modifier = Modifier.padding(top = 10.dp)
                        ) {
                            Text("Try again")
                        }
                    }
                }
            }

            is SituationsUiState.Success -> {
                val allSituations = state.situations
                val situationOptions = listOf("All") + allSituations
                    .map { it.status.trim() }
                    .filter { it.isNotBlank() }
                    .distinct()

                if (!situationOptions.contains(appliedSituation)) {
                    appliedSituation = "All"
                }

                val filtered = allSituations.filter { item ->
                    val matchesBeneficiaire = appliedBeneficiaire.isBlank() ||
                        item.beneficiaire.contains(appliedBeneficiaire, ignoreCase = true)
                    val matchesDate = appliedDate.isBlank() ||
                        item.date.contains(appliedDate, ignoreCase = true)
                    val matchesSituation = appliedSituation == "All" ||
                        item.status.equals(appliedSituation, ignoreCase = true)

                    matchesBeneficiaire && matchesDate && matchesSituation
                }

                val totalPages = max(1, (filtered.size + ITEMS_PER_PAGE - 1) / ITEMS_PER_PAGE)
                if (currentPage > totalPages) currentPage = totalPages
                if (currentPage < 1) currentPage = 1

                val startIndex = (currentPage - 1) * ITEMS_PER_PAGE
                val pageItems = filtered.drop(startIndex).take(ITEMS_PER_PAGE)
                val fromNumber = if (filtered.isEmpty()) 0 else startIndex + 1
                val toNumber = min(startIndex + pageItems.size, filtered.size)

                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = "Showing $fromNumber-$toNumber of ${filtered.size} (Page $currentPage/$totalPages)",
                        style = MaterialTheme.typography.bodyMedium
                    )

                    if (pageItems.isEmpty()) {
                        Text("No situations found")
                    } else {
                        LazyColumn(
                            modifier = Modifier.weight(1f, fill = false),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            items(pageItems, key = { it.id }) { situation ->
                                SituationCard(
                                    item = situation,
                                    onDetailsClick = { selectedSituationDetails = situation },
                                    onOpenBeClick = {
                                        scope.launch {
                                            openBeDocument(
                                                context = context,
                                                item = it,
                                                onAuthExpired = onAuthExpired
                                            )
                                        }
                                    }
                                )
                            }
                        }
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Button(
                            onClick = { if (currentPage > 1) currentPage -= 1 },
                            enabled = currentPage > 1
                        ) {
                            Text("Previous")
                        }

                        LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            val windowStart = max(1, currentPage - 2)
                            val windowEnd = min(totalPages, windowStart + 4)
                            items((windowStart..windowEnd).toList()) { page ->
                                AssistChip(
                                    onClick = { currentPage = page },
                                    label = { Text(page.toString()) },
                                    colors = AssistChipDefaults.assistChipColors(
                                        containerColor = if (currentPage == page) {
                                            MaterialTheme.colorScheme.primary
                                        } else {
                                            MaterialTheme.colorScheme.surfaceVariant
                                        },
                                        labelColor = if (currentPage == page) {
                                            MaterialTheme.colorScheme.onPrimary
                                        } else {
                                            MaterialTheme.colorScheme.onSurfaceVariant
                                        }
                                    )
                                )
                            }
                        }

                        Button(
                            onClick = { if (currentPage < totalPages) currentPage += 1 },
                            enabled = currentPage < totalPages
                        ) {
                            Text("Next")
                        }
                    }
                }

                if (sheetVisible) {
                    var draftBeneficiaire by remember { mutableStateOf(appliedBeneficiaire) }
                    var draftDate by remember { mutableStateOf(appliedDate) }
                    var draftSituation by remember { mutableStateOf(appliedSituation) }
                    var beneficiaireExpanded by remember { mutableStateOf(false) }

                    ModalBottomSheet(
                        onDismissRequest = { sheetVisible = false },
                        sheetState = sheetState,
                        dragHandle = null
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(18.dp),
                            verticalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Text("Filter", style = MaterialTheme.typography.headlineSmall)

                            val beneficiaireOptions = listOf("All") + allSituations
                                .map { it.beneficiaire.trim() }
                                .filter { it.isNotBlank() }
                                .distinct()

                            ExposedDropdownMenuBox(
                                expanded = beneficiaireExpanded,
                                onExpandedChange = { beneficiaireExpanded = !beneficiaireExpanded }
                            ) {
                                OutlinedTextField(
                                    value = if (draftBeneficiaire.isBlank()) "All" else draftBeneficiaire,
                                    onValueChange = {},
                                    readOnly = true,
                                    label = { Text("Beneficiaire") },
                                    trailingIcon = {
                                        ExposedDropdownMenuDefaults.TrailingIcon(expanded = beneficiaireExpanded)
                                    },
                                    modifier = Modifier
                                        .menuAnchor()
                                        .fillMaxWidth()
                                )

                                ExposedDropdownMenu(
                                    expanded = beneficiaireExpanded,
                                    onDismissRequest = { beneficiaireExpanded = false }
                                ) {
                                    beneficiaireOptions.forEach { option ->
                                        DropdownMenuItem(
                                            text = { Text(option) },
                                            onClick = {
                                                draftBeneficiaire = if (option == "All") "" else option
                                                beneficiaireExpanded = false
                                            }
                                        )
                                    }
                                }
                            }

                            OutlinedButton(
                                onClick = {
                                    val calendar = Calendar.getInstance()
                                    DatePickerDialog(
                                        context,
                                        { _, year, month, day ->
                                            draftDate = "%04d-%02d-%02d".format(year, month + 1, day)
                                        },
                                        calendar.get(Calendar.YEAR),
                                        calendar.get(Calendar.MONTH),
                                        calendar.get(Calendar.DAY_OF_MONTH)
                                    ).show()
                                },
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text(if (draftDate.isBlank()) "Choose date from calendar" else "Date: $draftDate")
                            }

                            Text("Situation", style = MaterialTheme.typography.titleMedium)
                            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                items(situationOptions) { option ->
                                    val selected = draftSituation == option
                                    AssistChip(
                                        onClick = { draftSituation = option },
                                        label = { Text(option) },
                                        colors = AssistChipDefaults.assistChipColors(
                                            containerColor = if (selected) {
                                                MaterialTheme.colorScheme.primaryContainer
                                            } else {
                                                MaterialTheme.colorScheme.surfaceVariant
                                            }
                                        )
                                    )
                                }
                            }

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                OutlinedButton(
                                    onClick = {
                                        draftBeneficiaire = ""
                                        draftDate = ""
                                        draftSituation = "All"
                                    }
                                ) {
                                    Text("Clear")
                                }

                                Button(
                                    onClick = {
                                        appliedBeneficiaire = draftBeneficiaire
                                        appliedDate = draftDate
                                        appliedSituation = draftSituation
                                        currentPage = 1
                                        sheetVisible = false
                                    }
                                ) {
                                    Text("Apply")
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    selectedSituationDetails?.let { selected ->
        ModalBottomSheet(
            onDismissRequest = { selectedSituationDetails = null }
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text("Situation details", style = MaterialTheme.typography.headlineSmall)

                DetailRow("Beneficiaire", selected.beneficiaire)
                DetailRow("Situation", selected.status)
                DetailRow("Date Op", selected.dateOp)
                DetailRow("Date Virement", selected.dateVirement)
                DetailRow("BE", selected.be)
                if (isPaidStatus(selected.status) && (selected.be.isNotBlank() || selected.beUrl.isNotBlank())) {
                    OutlinedButton(
                        onClick = {
                            scope.launch {
                                openBeDocument(
                                    context = context,
                                    item = selected,
                                    onAuthExpired = onAuthExpired
                                )
                            }
                        },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("View/Download BE")
                    }
                }
                DetailRow("Numero OV", selected.numeroOV)
                DetailRow("Cheque", selected.cheque)
                DetailRow("Montant cheque", selected.montantCheque)
                DetailRow("Budget", selected.budget)
                DetailRow("Rubrique budget", selected.rubriqueBudg)
                DetailRow("Numero Op", selected.numeroOp)
                DetailRow("Montant Op", selected.montantOp)
                DetailRow("Objet depense", selected.objetDepense)
                DetailRow("Annee origine", selected.anneeOrigine)
                DetailRow("Projet", selected.projet)
                DetailRow("Title", selected.title)
                DetailRow("Description", selected.description)

                Spacer(modifier = Modifier.height(6.dp))
                Button(
                    onClick = { selectedSituationDetails = null },
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Close")
                }
                Spacer(modifier = Modifier.height(12.dp))
            }
        }
    }
}

@Composable
private fun SituationCard(
    item: SituationItem,
    onDetailsClick: () -> Unit,
    onOpenBeClick: (SituationItem) -> Unit
) {
    Card(
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.primaryContainer
        ),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Text(
                text = item.title,
                style = MaterialTheme.typography.titleMedium
            )
            Text(
                text = "Beneficiaire: ${item.beneficiaire}",
                style = MaterialTheme.typography.bodyMedium,
                modifier = Modifier.padding(top = 6.dp)
            )
            Text(
                text = item.description,
                style = MaterialTheme.typography.bodyMedium,
                modifier = Modifier.padding(top = 6.dp)
            )
            Text(
                text = "Situation: ${item.status}",
                style = MaterialTheme.typography.labelLarge,
                modifier = Modifier.padding(top = 8.dp)
            )
            if (isPaidStatus(item.status) && (item.be.isNotBlank() || item.beUrl.isNotBlank())) {
                OutlinedButton(
                    onClick = { onOpenBeClick(item) },
                    modifier = Modifier.padding(top = 8.dp)
                ) {
                    Text("View/Download BE")
                }
            }
            Button(
                onClick = onDetailsClick,
                modifier = Modifier.padding(top = 10.dp)
            ) {
                Text("Details")
            }
        }
    }
}

@Composable
private fun DetailRow(label: String, value: String) {
    if (value.isBlank()) return
    Column(modifier = Modifier.fillMaxWidth()) {
        Text(label, style = MaterialTheme.typography.labelMedium)
        Text(value, style = MaterialTheme.typography.bodyMedium)
        HorizontalDivider(modifier = Modifier.padding(top = 8.dp))
    }
}

private fun isPaidStatus(status: String): Boolean {
    val normalized = normalize(status)
    return normalized.contains("paye") ||
        normalized.contains("paid") ||
        normalized.contains("payed") ||
        normalized.contains("regle") ||
        normalized.contains("settled")
}

private fun normalize(value: String): String {
    val decomposed = Normalizer.normalize(value, Normalizer.Form.NFD)
    return decomposed.replace("\\p{M}+".toRegex(), "").lowercase().trim()
}

private fun toBeFileName(beValue: String): String? {
    val cleaned = beValue.trim()
    if (cleaned.isBlank()) return null

    val withoutPdf = if (cleaned.endsWith(".pdf", ignoreCase = true)) {
        cleaned.dropLast(4).trim()
    } else {
        cleaned
    }

    val prefixed = if (withoutPdf.startsWith("BE", ignoreCase = true)) {
        withoutPdf
    } else {
        "BE $withoutPdf"
    }

    val safeName = prefixed.replace(Regex("[\\\\/:*?\"<>|]"), "_")
    return "$safeName.pdf"
}

private suspend fun openBeDocument(
    context: android.content.Context,
    item: SituationItem,
    onAuthExpired: () -> Unit
) {
    val beReference = toBeFileName(item.be) ?: item.be
    val result = withContext(Dispatchers.IO) {
        BeFileApi.fetchBeFile(
            situationId = item.id,
            beReference = beReference
        )
    }

    when (result) {
        is BeFileResult.Success -> {
            val fileName = resolveBeFileName(item = item, serverFileName = result.fileName)
            openPdfFromBytes(
                context = context,
                bytes = result.fileBytes,
                fileName = fileName
            )
        }

        BeFileResult.AuthExpired -> {
            Toast.makeText(context, "Session expired. Please log in again.", Toast.LENGTH_LONG).show()
            onAuthExpired()
        }

        BeFileResult.NotFound -> {
            val fileName = toBeFileName(item.be) ?: "BE.pdf"
            Toast.makeText(context, "BE file not found : $fileName", Toast.LENGTH_LONG).show()
        }

        is BeFileResult.Error -> {
            Toast.makeText(context, result.message, Toast.LENGTH_LONG).show()
        }
    }
}

private fun resolveBeFileName(item: SituationItem, serverFileName: String?): String {
    val fromServer = serverFileName
        ?.substringAfterLast('/')
        ?.substringAfterLast('\\')
        ?.trim()
        .orEmpty()
    if (fromServer.isNotBlank()) {
        return sanitizeBeFileName(fromServer)
    }

    return toBeFileName(item.be) ?: "BE_${item.id}.pdf"
}

private fun sanitizeBeFileName(fileName: String): String {
    val safe = fileName.replace(Regex("[\\\\/:*?\"<>|]"), "_").trim()
    if (safe.isBlank()) return "BE.pdf"
    return if (safe.endsWith(".pdf", ignoreCase = true)) safe else "$safe.pdf"
}

private fun openPdfFromBytes(context: android.content.Context, bytes: ByteArray, fileName: String) {
    val beDir = File(context.cacheDir, "be_files")
    if (!beDir.exists() && !beDir.mkdirs()) {
        Toast.makeText(context, "Unable to cache BE file", Toast.LENGTH_LONG).show()
        return
    }

    val outputFile = File(beDir, sanitizeBeFileName(fileName))
    try {
        outputFile.writeBytes(bytes)
    } catch (_: Exception) {
        Toast.makeText(context, "Unable to save BE file", Toast.LENGTH_LONG).show()
        return
    }

    val uri = FileProvider.getUriForFile(
        context,
        "${context.packageName}.fileprovider",
        outputFile
    )

    val intent = Intent(Intent.ACTION_VIEW).apply {
        setDataAndType(uri, "application/pdf")
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }

    try {
        context.startActivity(intent)
    } catch (_: ActivityNotFoundException) {
        Toast.makeText(context, "No app found to open PDF files", Toast.LENGTH_LONG).show()
    }
}

@androidx.compose.ui.tooling.preview.Preview(showBackground = true)
@Composable
private fun SituationsScreenPreview() {
    App1Theme {
        SituationsScreen(onAuthExpired = {})
    }
}
