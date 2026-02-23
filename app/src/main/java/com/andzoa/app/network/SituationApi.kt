package com.andzoa.app.network

import com.google.gson.JsonArray
import com.google.gson.JsonElement
import com.google.gson.JsonObject

data class SituationItem(
    val id: String,
    val beneficiaire: String,
    val date: String,
    val be: String,
    val beUrl: String,
    val dateOp: String,
    val numeroOV: String,
    val cheque: String,
    val montantCheque: String,
    val budget: String,
    val rubriqueBudg: String,
    val numeroOp: String,
    val montantOp: String,
    val objetDepense: String,
    val anneeOrigine: String,
    val dateVirement: String,
    val projet: String,
    val title: String,
    val description: String,
    val status: String
)

sealed interface SituationResult {
    data class Success(val situations: List<SituationItem>) : SituationResult
    data object AuthExpired : SituationResult
    data object Forbidden : SituationResult
    data object RateLimited : SituationResult
    data class Error(val message: String) : SituationResult
}

object SituationApi {
    suspend fun fetchSituations(): SituationResult {
        if (!ApiClient.hasValidSession()) {
            return SituationResult.AuthExpired
        }

        return try {
            val response = ApiClient.api.getSituations()
            when (response.code()) {
                200 -> {
                    val body = response.body()
                    val situations = parseSituations(body)
                    SituationResult.Success(situations)
                }

                401 -> {
                    ApiClient.clearSession()
                    SituationResult.AuthExpired
                }

                403 -> SituationResult.Forbidden
                429 -> SituationResult.RateLimited
                else -> SituationResult.Error("Failed to load situations (HTTP ${response.code()})")
            }
        } catch (e: Exception) {
            SituationResult.Error("Cannot load situations. Check server connection.")
        }
    }

    private fun parseSituations(element: JsonElement?): List<SituationItem> {
        if (element == null || element.isJsonNull) return emptyList()

        val array: JsonArray = when {
            element.isJsonArray -> element.asJsonArray
            element.isJsonObject -> {
                val obj = element.asJsonObject
                when {
                    obj.has("situations") && obj.get("situations").isJsonArray -> obj.getAsJsonArray("situations")
                    obj.has("data") && obj.get("data").isJsonArray -> obj.getAsJsonArray("data")
                    obj.has("items") && obj.get("items").isJsonArray -> obj.getAsJsonArray("items")
                    else -> JsonArray()
                }
            }
            else -> JsonArray()
        }

        return array.mapIndexedNotNull { index, item ->
            if (!item.isJsonObject) return@mapIndexedNotNull null
            parseSituation(item.asJsonObject, index)
        }
    }

    private fun parseSituation(obj: JsonObject, index: Int): SituationItem {
        val id = firstString(obj, listOf("id", "_id")) ?: index.toString()
        val beneficiaire = firstString(obj, listOf("beneficiaire", "beneficiary", "name")) ?: "Unknown"
        val date = firstString(obj, listOf("dateOp", "dateVirement", "date")) ?: ""
        val be = firstString(obj, listOf("be")) ?: ""
        val beUrl = firstString(obj, listOf("beUrl", "beURL", "be_url", "urlBe", "urlBE")) ?: ""
        val dateOp = firstString(obj, listOf("dateOp")) ?: ""
        val numeroOV = firstString(obj, listOf("numeroOV", "numeroOv")) ?: ""
        val cheque = firstString(obj, listOf("cheque")) ?: ""
        val montantCheque = firstString(
            obj,
            listOf("montantDvCheque", "montantDeCheque", "montantCheque", "montantOvCheque")
        ) ?: ""
        val budget = firstString(obj, listOf("budget")) ?: ""
        val rubriqueBudg = firstString(obj, listOf("rubriqueBudg", "rubriqueBudget")) ?: ""
        val numeroOp = firstString(obj, listOf("numeroOp")) ?: ""
        val montantOp = firstString(obj, listOf("montantOp")) ?: ""
        val objetDepense = firstString(obj, listOf("objetDepense")) ?: ""
        val anneeOrigine = firstString(obj, listOf("anneeOrigine")) ?: ""
        val dateVirement = firstString(obj, listOf("dateVirement")) ?: ""
        val projet = firstString(obj, listOf("projet")) ?: ""
        val title = firstString(obj, listOf("title", "projet", "situation", "name"))
            ?: "Situation ${index + 1}"
        val description = firstString(obj, listOf("objetDepense", "description", "details", "be", "budget"))
            ?: "No description"
        val status = firstString(obj, listOf("situation", "status", "state")) ?: "Open"

        return SituationItem(
            id = id,
            beneficiaire = beneficiaire,
            date = date,
            be = be,
            beUrl = beUrl,
            dateOp = dateOp,
            numeroOV = numeroOV,
            cheque = cheque,
            montantCheque = montantCheque,
            budget = budget,
            rubriqueBudg = rubriqueBudg,
            numeroOp = numeroOp,
            montantOp = montantOp,
            objetDepense = objetDepense,
            anneeOrigine = anneeOrigine,
            dateVirement = dateVirement,
            projet = projet,
            title = title,
            description = description,
            status = status
        )
    }

    private fun firstString(obj: JsonObject, keys: List<String>): String? {
        for (key in keys) {
            if (!obj.has(key)) continue
            val value = obj.get(key)
            if (value.isJsonNull) continue
            val text = value.asString
            if (text.isNotBlank()) return text
        }
        return null
    }
}
