package com.andzoa.app.network

sealed interface AuthResult {
    data object Success : AuthResult
    data object InvalidCredentials : AuthResult
    data object RateLimited : AuthResult
    data class Error(val message: String) : AuthResult
}

object AuthApi {
    suspend fun login(username: String, password: String): AuthResult {
        return try {
            val response = ApiClient.api.login(LoginRequest(username = username, password = password))

            when (response.code()) {
                200 -> {
                    val body = response.body()
                    val token = body?.accessToken
                    if (token.isNullOrBlank()) {
                        AuthResult.Error("Missing token in login response")
                    } else {
                        ApiClient.saveSession(
                            username = username,
                            accessToken = token,
                            expiresInSeconds = body.expiresInSeconds
                        )
                        AuthResult.Success
                    }
                }

                401 -> AuthResult.InvalidCredentials
                429 -> AuthResult.RateLimited
                else -> AuthResult.Error("Login failed (HTTP ${response.code()})")
            }
        } catch (e: Exception) {
            AuthResult.Error("Cannot reach server. Check API base URL/IP.")
        }
    }

    fun logout() {
        ApiClient.clearSession()
    }
}
