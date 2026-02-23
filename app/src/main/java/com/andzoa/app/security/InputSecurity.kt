package com.andzoa.app.security

import android.net.Uri

object InputSecurity {

    fun sanitizeUsernameInput(input: String): String {
        return input
            .trim()
            .filter { it.isLetterOrDigit() || it == '_' || it == '-' || it == '.' }
            .take(30)
    }

    fun sanitizePasswordInput(input: String): String {
        return input
            .replace(Regex("[\\u0000-\\u001F\\u007F]"), "")
            .take(128)
    }

    fun sanitizeUrlInput(input: String): String? {
        val trimmed = input.trim()
        if (trimmed.isEmpty()) return null

        val uri = Uri.parse(trimmed)
        val scheme = uri.scheme?.lowercase()
        return if (scheme == "https" && !uri.host.isNullOrBlank()) uri.toString() else null
    }

    fun isValidUsername(username: String): Boolean {
        return username.length in 3..30 &&
            username.all { it.isLetterOrDigit() || it == '_' || it == '-' || it == '.' }
    }

    fun isStrongPassword(password: String): Boolean {
        return password.length >= 8 &&
            password.any(Char::isUpperCase) &&
            password.any(Char::isLowerCase) &&
            password.any(Char::isDigit)
    }
}
