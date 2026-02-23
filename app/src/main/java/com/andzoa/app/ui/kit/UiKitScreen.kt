package com.andzoa.app.ui.kit

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material.icons.rounded.AccountCircle
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.FilterList
import androidx.compose.material.icons.rounded.Menu
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Divider
import androidx.compose.material3.ElevatedCard
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.InputChip
import androidx.compose.material3.LargeTopAppBar
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.ListItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.MediumTopAppBar
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedCard
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.RangeSlider
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Slider
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.SuggestionChip
import androidx.compose.material3.Switch
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TextField
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.andzoa.app.ui.theme.App1Theme
import com.andzoa.app.ui.theme.AppDesignSystem
import kotlinx.coroutines.launch
import kotlin.math.roundToInt

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun UiKitScreen(modifier: Modifier = Modifier) {
    val spacing = AppDesignSystem.spacing
    val elevation = AppDesignSystem.elevation
    val snackbarHostState = remember { SnackbarHostState() }
    val scope = rememberCoroutineScope()

    var searchExpanded by remember { mutableStateOf(false) }
    var searchQuery by remember { mutableStateOf("") }
    var tabIndex by remember { mutableIntStateOf(0) }
    var sliderValue by remember { mutableFloatStateOf(35f) }
    var range by remember { mutableStateOf(20f..80f) }
    var showDialog by remember { mutableStateOf(false) }
    var showSheet by remember { mutableStateOf(false) }
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = false)

    var switchValue by remember { mutableStateOf(true) }
    var checkboxValue by remember { mutableStateOf(true) }
    var radioSelected by remember { mutableStateOf("A") }
    var filterActive by remember { mutableStateOf(false) }
    var inputChipSelected by remember { mutableStateOf(true) }

    Scaffold(
        modifier = modifier.fillMaxSize(),
        snackbarHost = { SnackbarHost(hostState = snackbarHostState) },
        floatingActionButton = {
            ExtendedFloatingActionButton(
                text = { Text("Create") },
                icon = { Icon(Icons.Rounded.Add, contentDescription = null) },
                onClick = {
                    scope.launch {
                        snackbarHostState.showSnackbar("Extended FAB action")
                    }
                }
            )
        }
    ) { innerPadding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .padding(horizontal = spacing.md),
            verticalArrangement = Arrangement.spacedBy(spacing.md)
        ) {
            item {
                Spacer(modifier = Modifier.height(spacing.xs))
                Text("Material 3 UI/UX Kit", style = MaterialTheme.typography.headlineMedium)
                Text(
                    "Production-ready Compose patterns with dynamic theming and scalable tokens.",
                    style = MaterialTheme.typography.bodyMedium
                )
            }

            item {
                SectionCard("Foundations") {
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(spacing.xs), verticalArrangement = Arrangement.spacedBy(spacing.xs)) {
                        FoundationPill("Dynamic color")
                        FoundationPill("Light / Dark")
                        FoundationPill("8dp spacing")
                        FoundationPill("Elevation levels")
                        FoundationPill("12-24dp shapes")
                        FoundationPill("Outlined + Rounded icons")
                    }
                    Spacer(modifier = Modifier.height(spacing.sm))
                    Text("Typography: Display, Headline, Title, Body, Label", style = MaterialTheme.typography.labelLarge)
                    Text("Display Small", style = MaterialTheme.typography.displaySmall)
                    Text("Headline Small", style = MaterialTheme.typography.headlineSmall)
                    Text("Title Medium", style = MaterialTheme.typography.titleMedium)
                    Text("Body Medium", style = MaterialTheme.typography.bodyMedium)
                    Text("Label Small", style = MaterialTheme.typography.labelSmall)
                    Spacer(modifier = Modifier.height(spacing.sm))
                    Row(horizontalArrangement = Arrangement.spacedBy(spacing.sm)) {
                        ElevatedCard(elevation = CardDefaults.elevatedCardElevation(defaultElevation = elevation.level2)) {
                            Text("Elevation 2", Modifier.padding(spacing.md))
                        }
                        ElevatedCard(elevation = CardDefaults.elevatedCardElevation(defaultElevation = elevation.level4)) {
                            Text("Elevation 4", Modifier.padding(spacing.md))
                        }
                    }
                }
            }

            item {
                SectionCard("Top App Bars") {
                    TopAppBar(
                        title = { Text("Small") },
                        navigationIcon = { IconButton({}) { Icon(Icons.Rounded.Menu, null) } },
                        actions = { IconButton({}) { Icon(Icons.Rounded.MoreVert, null) } }
                    )
                    MediumTopAppBar(title = { Text("Medium") })
                    LargeTopAppBar(title = { Text("Large") })
                }
            }

            item {
                SectionCard("Navigation") {
                    NavigationBar {
                        NavigationBarItem(selected = true, onClick = {}, icon = { Icon(Icons.Outlined.Home, null) }, label = { Text("Home") })
                        NavigationBarItem(selected = false, onClick = {}, icon = { Icon(Icons.Outlined.Search, null) }, label = { Text("Search") })
                        NavigationBarItem(selected = false, onClick = {}, icon = { Icon(Icons.Outlined.Settings, null) }, label = { Text("Settings") })
                    }
                    Spacer(modifier = Modifier.height(spacing.sm))
                    Row {
                        NavigationRail {
                            NavigationRailItem(selected = true, onClick = {}, icon = { Icon(Icons.Outlined.Home, null) })
                            NavigationRailItem(selected = false, onClick = {}, icon = { Icon(Icons.Outlined.Notifications, null) })
                        }
                        Text("Rail for tablet/large screen", modifier = Modifier.padding(spacing.md))
                    }
                }
            }

            item {
                SectionCard("Buttons + FAB") {
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(spacing.xs), verticalArrangement = Arrangement.spacedBy(spacing.xs)) {
                        Button(onClick = {}) { Text("Filled") }
                        FilledTonalButton(onClick = {}) { Text("Tonal") }
                        OutlinedButton(onClick = {}) { Text("Outlined") }
                        TextButton(onClick = {}) { Text("Text") }
                    }
                    Spacer(modifier = Modifier.height(spacing.sm))
                    Row(horizontalArrangement = Arrangement.spacedBy(spacing.sm)) {
                        FloatingActionButton(onClick = {}) { Icon(Icons.Rounded.Add, null) }
                        ExtendedFloatingActionButton(text = { Text("Add item") }, icon = { Icon(Icons.Rounded.Add, null) }, onClick = {})
                    }
                }
            }

            item {
                SectionCard("Cards + Lists") {
                    ElevatedCard(modifier = Modifier.fillMaxWidth()) {
                        Text("Elevated card", modifier = Modifier.padding(spacing.md))
                    }
                    Spacer(modifier = Modifier.height(spacing.xs))
                    OutlinedCard(modifier = Modifier.fillMaxWidth()) {
                        Text("Outlined card", modifier = Modifier.padding(spacing.md))
                    }
                    Divider(modifier = Modifier.padding(vertical = spacing.sm))
                    ListItem(headlineContent = { Text("One-line item") }, leadingContent = { Icon(Icons.Rounded.AccountCircle, null) })
                    ListItem(
                        headlineContent = { Text("Two-line item") },
                        supportingContent = { Text("Supporting text") },
                        trailingContent = { IconButton({}) { Icon(Icons.Rounded.MoreVert, null) } }
                    )
                }
            }

            item {
                SectionCard("Search") {
                    OutlinedTextField(
                        value = searchQuery,
                        onValueChange = { searchQuery = it },
                        leadingIcon = { Icon(Icons.Outlined.Search, null) },
                        label = { Text(if (searchExpanded) "Search products" else "Tap to search") },
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { searchExpanded = true },
                        singleLine = true
                    )
                    AnimatedVisibility(visible = searchExpanded) {
                        Column(modifier = Modifier.padding(top = spacing.sm)) {
                            Text("Recent", style = MaterialTheme.typography.labelLarge)
                            listOf("Credit card", "Insurance", "Loans").forEach {
                                Text(it, modifier = Modifier.padding(top = spacing.xs))
                            }
                            TextButton(onClick = { searchExpanded = false }) { Text("Collapse") }
                        }
                    }
                }
            }

            item {
                SectionCard("Chips") {
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(spacing.xs), verticalArrangement = Arrangement.spacedBy(spacing.xs)) {
                        FilterChip(selected = filterActive, onClick = { filterActive = !filterActive }, label = { Text("Filter") })
                        InputChip(selected = inputChipSelected, onClick = { inputChipSelected = !inputChipSelected }, label = { Text("Input") })
                        SuggestionChip(onClick = {}, label = { Text("Suggestion") })
                        AssistChip(onClick = {}, label = { Text("Assist") })
                    }
                }
            }

            item {
                SectionCard("Text Fields") {
                    TextField(value = "Enabled", onValueChange = {}, modifier = Modifier.fillMaxWidth())
                    Spacer(modifier = Modifier.height(spacing.xs))
                    OutlinedTextField(value = "Error", onValueChange = {}, isError = true, supportingText = { Text("Error message") }, modifier = Modifier.fillMaxWidth())
                    Spacer(modifier = Modifier.height(spacing.xs))
                    OutlinedTextField(value = "Disabled", onValueChange = {}, enabled = false, modifier = Modifier.fillMaxWidth())
                }
            }

            item {
                SectionCard("Selection Controls") {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Switch(checked = switchValue, onCheckedChange = { switchValue = it })
                        Text("Switch", modifier = Modifier.padding(start = spacing.xs))
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(checked = checkboxValue, onCheckedChange = { checkboxValue = it })
                        Text("Checkbox", modifier = Modifier.padding(start = spacing.xs))
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        RadioButton(selected = radioSelected == "A", onClick = { radioSelected = "A" })
                        Text("Radio A")
                        Spacer(modifier = Modifier.size(spacing.md))
                        RadioButton(selected = radioSelected == "B", onClick = { radioSelected = "B" })
                        Text("Radio B")
                    }
                }
            }

            item {
                SectionCard("Sliders") {
                    Text("Value: ${sliderValue.roundToInt()}")
                    Slider(value = sliderValue, onValueChange = { sliderValue = it }, valueRange = 0f..100f)
                    Spacer(modifier = Modifier.height(spacing.sm))
                    Text("Range: ${range.start.roundToInt()} - ${range.endInclusive.roundToInt()}")
                    RangeSlider(value = range, onValueChange = { range = it }, valueRange = 0f..100f)
                }
            }

            item {
                SectionCard("Dialog + Bottom Sheet") {
                    Row(horizontalArrangement = Arrangement.spacedBy(spacing.sm)) {
                        Button(onClick = { showDialog = true }) { Text("Open dialog") }
                        FilledTonalButton(onClick = { showSheet = true }) { Text("Open sheet") }
                    }
                }
            }

            item {
                SectionCard("Tabs + Snackbar") {
                    TabRow(selectedTabIndex = tabIndex) {
                        listOf("Overview", "Analytics", "Insights").forEachIndexed { index, title ->
                            Tab(selected = tabIndex == index, onClick = { tabIndex = index }, text = { Text(title) })
                        }
                    }
                    Spacer(modifier = Modifier.height(spacing.sm))
                    Button(onClick = { scope.launch { snackbarHostState.showSnackbar("Saved successfully") } }) {
                        Text("Show snackbar")
                    }
                }
            }

            item {
                SectionCard("Progress + Skeleton") {
                    LinearProgressIndicator(progress = { 0.7f }, modifier = Modifier.fillMaxWidth())
                    Spacer(modifier = Modifier.height(spacing.sm))
                    CircularProgressIndicator()
                    Spacer(modifier = Modifier.height(spacing.sm))
                    SkeletonBlock()
                    Spacer(modifier = Modifier.height(spacing.xs))
                    SkeletonBlock(widthFraction = 0.6f)
                }
            }

            item {
                SectionCard("Advanced: Filter + Sheet") {
                    Text("Pattern: list with filter chips + modal filter sheet", style = MaterialTheme.typography.bodyMedium)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(spacing.xs)) {
                        FilterChip(selected = true, onClick = {}, label = { Text("Beneficiaire") })
                        FilterChip(selected = false, onClick = {}, label = { Text("Situation") })
                        FilterChip(selected = false, onClick = {}, label = { Text("Date") })
                    }
                }
            }

            item {
                SectionCard("Advanced: Dashboard") {
                    Row(horizontalArrangement = Arrangement.spacedBy(spacing.sm), modifier = Modifier.fillMaxWidth()) {
                        DashboardMetric("Revenue", "$42,180", modifier = Modifier.weight(1f))
                        DashboardMetric("Orders", "1,284", modifier = Modifier.weight(1f))
                    }
                    Spacer(modifier = Modifier.height(spacing.sm))
                    Row(horizontalArrangement = Arrangement.spacedBy(spacing.sm), modifier = Modifier.fillMaxWidth()) {
                        DashboardMetric("Conversion", "4.8%", modifier = Modifier.weight(1f))
                        DashboardMetric("Returns", "1.1%", modifier = Modifier.weight(1f))
                    }
                }
            }

            item {
                SectionCard("Advanced: Form Layout") {
                    OutlinedTextField(value = "", onValueChange = {}, label = { Text("Full name") }, modifier = Modifier.fillMaxWidth())
                    Spacer(modifier = Modifier.height(spacing.xs))
                    OutlinedTextField(value = "", onValueChange = {}, label = { Text("Email") }, modifier = Modifier.fillMaxWidth())
                    Spacer(modifier = Modifier.height(spacing.xs))
                    OutlinedTextField(value = "", onValueChange = {}, label = { Text("Amount") }, modifier = Modifier.fillMaxWidth())
                    Spacer(modifier = Modifier.height(spacing.sm))
                    Button(onClick = {}, modifier = Modifier.fillMaxWidth()) { Text("Submit") }
                }
            }

            item {
                SectionCard("States") {
                    StateCard("Empty state", "No transactions yet. Create your first one.")
                    Spacer(modifier = Modifier.height(spacing.xs))
                    StateCard("Error state", "Something went wrong. Check your connection.")
                    Spacer(modifier = Modifier.height(spacing.xs))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp)
                        Text(" Loading state", modifier = Modifier.padding(start = spacing.xs))
                    }
                }
            }

            item { Spacer(modifier = Modifier.height(96.dp)) }
        }
    }

    if (showDialog) {
        AlertDialog(
            onDismissRequest = { showDialog = false },
            confirmButton = { TextButton(onClick = { showDialog = false }) { Text("Confirm") } },
            dismissButton = { TextButton(onClick = { showDialog = false }) { Text("Cancel") } },
            title = { Text("Dialog") },
            text = { Text("Material 3 dialog pattern") }
        )
    }

    if (showSheet) {
        ModalBottomSheet(onDismissRequest = { showSheet = false }, sheetState = sheetState) {
            Column(modifier = Modifier.fillMaxWidth().padding(AppDesignSystem.spacing.md)) {
                Text("Modal Bottom Sheet", style = MaterialTheme.typography.titleLarge)
                Text("Use this for filters and contextual actions.", modifier = Modifier.padding(top = AppDesignSystem.spacing.xs))
                Spacer(modifier = Modifier.height(AppDesignSystem.spacing.sm))
                Button(onClick = { showSheet = false }, modifier = Modifier.fillMaxWidth()) {
                    Text("Done")
                }
                Spacer(modifier = Modifier.height(AppDesignSystem.spacing.md))
            }
        }
    }
}

@Composable
private fun SectionCard(title: String, content: @Composable ColumnScope.() -> Unit) {
    Card(
        shape = RoundedCornerShape(20.dp),
        elevation = CardDefaults.cardElevation(defaultElevation = AppDesignSystem.elevation.level1),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceContainerLow)
    ) {
        Column(modifier = Modifier.fillMaxWidth().padding(AppDesignSystem.spacing.md)) {
            Text(title, style = MaterialTheme.typography.titleLarge)
            Spacer(modifier = Modifier.height(AppDesignSystem.spacing.sm))
            content()
        }
    }
}

@Composable
private fun FoundationPill(text: String) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(14.dp))
            .background(MaterialTheme.colorScheme.primaryContainer)
            .padding(horizontal = AppDesignSystem.spacing.sm, vertical = AppDesignSystem.spacing.xs)
    ) {
        Text(text, style = MaterialTheme.typography.labelLarge)
    }
}

@Composable
private fun DashboardMetric(title: String, value: String, modifier: Modifier = Modifier) {
    ElevatedCard(modifier = modifier) {
        Column(modifier = Modifier.padding(AppDesignSystem.spacing.md)) {
            Text(title, style = MaterialTheme.typography.labelLarge)
            Text(value, style = MaterialTheme.typography.headlineSmall)
        }
    }
}

@Composable
private fun StateCard(title: String, message: String) {
    OutlinedCard(modifier = Modifier.fillMaxWidth()) {
        Column(modifier = Modifier.padding(AppDesignSystem.spacing.md)) {
            Text(title, style = MaterialTheme.typography.titleSmall)
            Text(message, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.padding(top = AppDesignSystem.spacing.xs))
        }
    }
}

@Composable
private fun SkeletonBlock(widthFraction: Float = 1f) {
    val transition = rememberInfiniteTransition(label = "skeleton")
    val alpha by transition.animateFloat(
        initialValue = 0.35f,
        targetValue = 0.85f,
        animationSpec = infiniteRepeatable(animation = tween(900), repeatMode = RepeatMode.Reverse),
        label = "alpha"
    )

    Box(
        modifier = Modifier
            .fillMaxWidth(widthFraction)
            .height(14.dp)
            .alpha(alpha)
            .clip(RoundedCornerShape(10.dp))
            .background(
                Brush.horizontalGradient(
                    listOf(
                        MaterialTheme.colorScheme.surfaceVariant,
                        MaterialTheme.colorScheme.surfaceTint.copy(alpha = 0.5f),
                        MaterialTheme.colorScheme.surfaceVariant
                    )
                )
            )
    )
}

@Preview(showBackground = true)
@Composable
private fun UiKitScreenPreview() {
    App1Theme {
        UiKitScreen()
    }
}
