package com.andzoa.app.network

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import com.andzoa.app.BuildConfig
import com.google.gson.JsonElement
import okhttp3.Authenticator
import okhttp3.Interceptor
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.ResponseBody
import okhttp3.Route
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.Path
import retrofit2.http.POST
import retrofit2.http.Query
import retrofit2.http.Streaming

interface BackendApi {
    @POST("api/auth/login")
    suspend fun login(@Body body: LoginRequest): retrofit2.Response<LoginResponse>

    @GET("api/situations")
    suspend fun getSituations(): retrofit2.Response<JsonElement>

    @GET("api/situations/kpi/status")
    suspend fun getStatusKpi(): retrofit2.Response<StatusKpiResponseBody>

    @Streaming
    @GET("api/be-files/situation/{id}")
    suspend fun getBeFileBySituation(
        @Path("id") id: String,
        @Query("download") download: Boolean = false
    ): retrofit2.Response<ResponseBody>

    @Streaming
    @GET("api/be-files/{beRef}")
    suspend fun getBeFileByReference(
        @Path(value = "beRef", encoded = true) beRef: String,
        @Query("download") download: Boolean = false
    ): retrofit2.Response<ResponseBody>
}

data class LoginRequest(
    val username: String,
    val password: String
)

data class LoginResponse(
    val accessToken: String? = null,
    val expiresInSeconds: Long? = null,
    val tokenType: String? = null
)

object ApiClient {
    private lateinit var tokenStorage: SecureTokenStorage
    lateinit var api: BackendApi
        private set

    private var initialized: Boolean = false

    fun initialize(context: Context) {
        if (initialized) return

        tokenStorage = SecureTokenStorage(context.applicationContext)

        val okHttp = OkHttpClient.Builder()
            .addInterceptor(AuthHeaderInterceptor { tokenStorage.getAccessTokenIfValid() })
            .authenticator(TokenClearingAuthenticator(tokenStorage))
            .followRedirects(true)
            .followSslRedirects(true)
            .build()

        api = Retrofit.Builder()
            .baseUrl(BuildConfig.API_BASE_URL)
            .client(okHttp)
            .addConverterFactory(GsonConverterFactory.create())
            .build()
            .create(BackendApi::class.java)

        initialized = true
    }

    fun saveSession(username: String, accessToken: String, expiresInSeconds: Long?) {
        tokenStorage.saveSession(username, accessToken, expiresInSeconds)
    }

    fun clearSession() {
        tokenStorage.clearSession()
    }

    fun hasValidSession(): Boolean = tokenStorage.hasValidSession()

    fun getStoredUsername(): String = tokenStorage.getUsername().orEmpty()
}

private class AuthHeaderInterceptor(
    private val tokenProvider: () -> String?
) : Interceptor {
    override fun intercept(chain: Interceptor.Chain): Response {
        val token = tokenProvider()
        val request = if (token.isNullOrBlank()) {
            chain.request()
        } else {
            chain.request().newBuilder()
                .header("Authorization", "Bearer $token")
                .build()
        }
        return chain.proceed(request)
    }
}

private class TokenClearingAuthenticator(
    private val tokenStorage: SecureTokenStorage
) : Authenticator {
    override fun authenticate(route: Route?, response: Response): Request? {
        tokenStorage.clearSession()
        return null
    }
}

private class SecureTokenStorage(context: Context) {
    private val prefs: SharedPreferences

    init {
        val masterKey = MasterKey.Builder(context)
            .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
            .build()

        prefs = EncryptedSharedPreferences.create(
            context,
            "secure_auth_prefs",
            masterKey,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
        )
    }

    fun saveSession(username: String, accessToken: String, expiresInSeconds: Long?) {
        val ttl = when {
            expiresInSeconds == null -> 3600L
            expiresInSeconds <= 0L -> 3600L
            else -> expiresInSeconds
        }
        val expiryEpochMs = System.currentTimeMillis() + (ttl * 1000L)

        prefs.edit()
            .putString(KEY_USERNAME, username)
            .putString(KEY_ACCESS_TOKEN, accessToken)
            .putLong(KEY_EXPIRY_EPOCH_MS, expiryEpochMs)
            .apply()
    }

    fun getAccessTokenIfValid(): String? {
        if (isExpired()) return null
        return prefs.getString(KEY_ACCESS_TOKEN, null)
    }

    fun getUsername(): String? = prefs.getString(KEY_USERNAME, null)

    fun hasValidSession(): Boolean {
        return !getAccessTokenIfValid().isNullOrBlank()
    }

    fun clearSession() {
        prefs.edit()
            .remove(KEY_USERNAME)
            .remove(KEY_ACCESS_TOKEN)
            .remove(KEY_EXPIRY_EPOCH_MS)
            .apply()
    }

    private fun isExpired(): Boolean {
        val expiry = prefs.getLong(KEY_EXPIRY_EPOCH_MS, 0L)
        return expiry <= System.currentTimeMillis()
    }

    private companion object {
        const val KEY_USERNAME = "username"
        const val KEY_ACCESS_TOKEN = "access_token"
        const val KEY_EXPIRY_EPOCH_MS = "expiry_epoch_ms"
    }
}
