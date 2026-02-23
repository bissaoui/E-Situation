package com.andzoa.app.network

import okhttp3.ResponseBody
import retrofit2.Response
import java.net.URLDecoder
import java.net.URLEncoder

sealed interface BeFileResult {
    data class Success(
        val fileBytes: ByteArray,
        val fileName: String?,
        val mimeType: String?
    ) : BeFileResult

    data object AuthExpired : BeFileResult
    data object NotFound : BeFileResult
    data class Error(val message: String) : BeFileResult
}

object BeFileApi {
    suspend fun fetchBeFile(situationId: String, beReference: String): BeFileResult {
        if (!ApiClient.hasValidSession()) {
            return BeFileResult.AuthExpired
        }

        val trimmedSituationId = situationId.trim()
        val trimmedBeReference = beReference.trim()
        if (trimmedSituationId.isBlank() && trimmedBeReference.isBlank()) {
            return BeFileResult.Error("BE reference is missing")
        }

        return try {
            if (trimmedSituationId.isNotBlank()) {
                val bySituation = handleResponse(
                    ApiClient.api.getBeFileBySituation(
                        id = trimmedSituationId,
                        download = true
                    )
                )
                if (bySituation is BeFileResult.NotFound && trimmedBeReference.isNotBlank()) {
                    handleResponse(
                        ApiClient.api.getBeFileByReference(
                            beRef = encodePathSegment(trimmedBeReference),
                            download = true
                        )
                    )
                } else {
                    bySituation
                }
            } else {
                handleResponse(
                    ApiClient.api.getBeFileByReference(
                        beRef = encodePathSegment(trimmedBeReference),
                        download = true
                    )
                )
            }
        } catch (_: Exception) {
            BeFileResult.Error("Cannot fetch BE file. Check server connection.")
        }
    }

    private fun handleResponse(response: Response<ResponseBody>): BeFileResult {
        return when (response.code()) {
            200 -> {
                val body = response.body()
                    ?: return BeFileResult.Error("BE response body is empty")
                val bytes = body.bytes()
                if (bytes.isEmpty()) {
                    return BeFileResult.Error("BE file is empty")
                }

                val contentDisposition = response.headers()["Content-Disposition"]
                BeFileResult.Success(
                    fileBytes = bytes,
                    fileName = extractFileName(contentDisposition),
                    mimeType = body.contentType()?.toString()
                )
            }

            401 -> {
                ApiClient.clearSession()
                BeFileResult.AuthExpired
            }

            404 -> BeFileResult.NotFound
            else -> BeFileResult.Error("Failed to fetch BE file (HTTP ${response.code()})")
        }
    }

    private fun encodePathSegment(value: String): String {
        return URLEncoder.encode(value, Charsets.UTF_8.name()).replace("+", "%20")
    }

    private fun extractFileName(contentDisposition: String?): String? {
        if (contentDisposition.isNullOrBlank()) return null

        val utf8Match = Regex("filename\\*=UTF-8''([^;]+)", RegexOption.IGNORE_CASE)
            .find(contentDisposition)
            ?.groupValues
            ?.getOrNull(1)
        if (!utf8Match.isNullOrBlank()) {
            return URLDecoder.decode(utf8Match, Charsets.UTF_8.name())
        }

        val plainMatch = Regex("filename=\"?([^\";]+)\"?", RegexOption.IGNORE_CASE)
            .find(contentDisposition)
            ?.groupValues
            ?.getOrNull(1)
        return plainMatch?.trim()
    }
}
