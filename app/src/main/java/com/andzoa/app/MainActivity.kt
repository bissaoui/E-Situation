package com.andzoa.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Logout
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.ViewList
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.NavigationDrawerItem
import androidx.compose.material3.NavigationDrawerItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import com.andzoa.app.network.ApiClient
import com.andzoa.app.network.AuthApi
import com.andzoa.app.network.AuthResult
import com.andzoa.app.ui.screens.HomeScreen
import com.andzoa.app.ui.screens.LoginScreen
import com.andzoa.app.ui.screens.SettingsScreen
import com.andzoa.app.ui.screens.SituationsScreen
import com.andzoa.app.ui.screens.SplashScreen
import com.andzoa.app.ui.theme.App1Theme
import com.andzoa.app.ui.theme.GoldSecondary
import com.andzoa.app.ui.theme.GreenPrimary
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private enum class DrawerPage {
    HOME,
    SITUATIONS,
    SETTINGS
}

class MainActivity : ComponentActivity() {
    @OptIn(ExperimentalMaterial3Api::class)
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        ApiClient.initialize(applicationContext)
        enableEdgeToEdge()
        setContent {
            App1Theme {
                var showSplash by rememberSaveable { mutableStateOf(true) }
                var isLoggedIn by rememberSaveable { mutableStateOf(ApiClient.hasValidSession()) }
                var username by rememberSaveable { mutableStateOf(ApiClient.getStoredUsername()) }
                var authError by rememberSaveable { mutableStateOf<String?>(null) }
                var isAuthenticating by rememberSaveable { mutableStateOf(false) }
                var selectedPage by rememberSaveable { mutableStateOf(DrawerPage.HOME) }
                val scope = rememberCoroutineScope()

                LaunchedEffect(showSplash) {
                    if (showSplash) {
                        delay(1500)
                        showSplash = false
                    }
                }

                if (showSplash) {
                    SplashScreen(modifier = Modifier.fillMaxSize())
                } else if (!isLoggedIn) {
                    Scaffold(modifier = Modifier.fillMaxSize()) { innerPadding ->
                        LoginScreen(
                            modifier = Modifier.padding(innerPadding),
                            isAuthenticating = isAuthenticating,
                            authError = authError,
                            onLoginAttempt = { inputUsername, inputPassword ->
                                authError = null
                                isAuthenticating = true
                                scope.launch {
                                    when (val result = AuthApi.login(inputUsername, inputPassword)) {
                                        AuthResult.Success -> {
                                            username = inputUsername
                                            isLoggedIn = true
                                            selectedPage = DrawerPage.HOME
                                        }

                                        AuthResult.InvalidCredentials -> {
                                            authError = "Invalid username or password"
                                        }

                                        AuthResult.RateLimited -> {
                                            authError = "Too many requests. Please wait and retry."
                                        }

                                        is AuthResult.Error -> {
                                            authError = result.message
                                        }
                                    }
                                    isAuthenticating = false
                                }
                            }
                        )
                    }
                } else {
                    val drawerState = rememberDrawerState(initialValue = androidx.compose.material3.DrawerValue.Closed)

                    ModalNavigationDrawer(
                        drawerState = drawerState,
                        drawerContent = {
                            AppDrawer(
                                username = username,
                                selectedPage = selectedPage,
                                onSelectPage = { page ->
                                    selectedPage = page
                                    scope.launch { drawerState.close() }
                                },
                                onLogout = {
                                    AuthApi.logout()
                                    isLoggedIn = false
                                    username = ""
                                    authError = null
                                    selectedPage = DrawerPage.HOME
                                    scope.launch { drawerState.close() }
                                }
                            )
                        }
                    ) {
                        Scaffold(
                            modifier = Modifier.fillMaxSize(),
                            topBar = {
                                TopAppBar(
                                    title = {
                                        Text(
                                            when (selectedPage) {
                                                DrawerPage.HOME -> "Accueil"
                                                DrawerPage.SITUATIONS -> "Situations"
                                                DrawerPage.SETTINGS -> "Parametres"
                                            }
                                        )
                                    },
                                    navigationIcon = {
                                        IconButton(onClick = { scope.launch { drawerState.open() } }) {
                                            Icon(Icons.Filled.Menu, contentDescription = "Menu")
                                        }
                                    }
                                )
                            }
                        ) { innerPadding ->
                            when (selectedPage) {
                                DrawerPage.HOME -> {
                                    HomeScreen(
                                        modifier = Modifier.padding(innerPadding),
                                        username = username,
                                        onAuthExpired = {
                                            AuthApi.logout()
                                            isLoggedIn = false
                                            username = ""
                                            authError = "Session expiree. Merci de vous reconnecter."
                                            selectedPage = DrawerPage.HOME
                                        }
                                    )
                                }

                                DrawerPage.SITUATIONS -> {
                                    SituationsScreen(
                                        modifier = Modifier.padding(innerPadding),
                                        onAuthExpired = {
                                            AuthApi.logout()
                                            isLoggedIn = false
                                            username = ""
                                            authError = "Session expired. Please log in again."
                                            selectedPage = DrawerPage.HOME
                                        }
                                    )
                                }

                                DrawerPage.SETTINGS -> {
                                    SettingsScreen(modifier = Modifier.padding(innerPadding))
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun AppDrawer(
    username: String,
    selectedPage: DrawerPage,
    onSelectPage: (DrawerPage) -> Unit,
    onLogout: () -> Unit
) {
    ModalDrawerSheet {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(190.dp)
                .background(
                    brush = Brush.verticalGradient(
                        listOf(
                            GreenPrimary,
                            GoldSecondary.copy(alpha = 0.7f)
                        )
                    )
                )
                .padding(16.dp)
        ) {
            Column(
                modifier = Modifier.align(Alignment.BottomStart),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Image(
                    painter = painterResource(id = R.drawable.logo_a),
                    contentDescription = "Profile",
                    modifier = Modifier
                        .size(58.dp)
                        .clip(CircleShape)
                )
                Text(text = username, color = MaterialTheme.colorScheme.onPrimary)
            }
        }

        Spacer(modifier = Modifier.height(8.dp))

        NavigationDrawerItem(
            label = { Text("Accueil") },
            selected = selectedPage == DrawerPage.HOME,
            onClick = { onSelectPage(DrawerPage.HOME) },
            icon = { Icon(Icons.Filled.Home, contentDescription = null) },
            modifier = Modifier.padding(NavigationDrawerItemDefaults.ItemPadding)
        )

        NavigationDrawerItem(
            label = { Text("Situations") },
            selected = selectedPage == DrawerPage.SITUATIONS,
            onClick = { onSelectPage(DrawerPage.SITUATIONS) },
            icon = { Icon(Icons.Filled.ViewList, contentDescription = null) },
            modifier = Modifier.padding(NavigationDrawerItemDefaults.ItemPadding)
        )

        NavigationDrawerItem(
            label = { Text("Parametres") },
            selected = selectedPage == DrawerPage.SETTINGS,
            onClick = { onSelectPage(DrawerPage.SETTINGS) },
            icon = { Icon(Icons.Filled.Settings, contentDescription = null) },
            modifier = Modifier.padding(NavigationDrawerItemDefaults.ItemPadding)
        )

        NavigationDrawerItem(
            label = { Text("Deconnexion") },
            selected = false,
            onClick = onLogout,
            icon = { Icon(Icons.Filled.Logout, contentDescription = null) },
            modifier = Modifier.padding(NavigationDrawerItemDefaults.ItemPadding)
        )
    }
}
