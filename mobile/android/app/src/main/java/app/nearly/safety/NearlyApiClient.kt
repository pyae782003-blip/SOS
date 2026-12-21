package app.nearly.safety

import android.webkit.CookieManager
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

data class IncomingSosAlert(
    val id: String,
    val senderName: String,
    val placeLabel: String,
    val message: String?
)

object NearlyApiClient {
    private val baseUrl: String
        get() = BuildConfig.NEARLY_BASE_URL.trimEnd('/')

    fun getSessionCookie(): String? {
        return try {
            val cookies = CookieManager.getInstance().getCookie(baseUrl)
            if (cookies != null && cookies.contains("nearly_session=")) cookies else null
        } catch (_: Exception) {
            null
        }
    }

    fun triggerEmergencySos(
        latitude: Double?,
        longitude: Double?,
        note: String = "Android Volume-Up Hardware SOS"
    ): Boolean {
        val cookie = getSessionCookie() ?: return false
        return try {
            val url = URL("$baseUrl/api/emergency/trigger")
            val conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 12_000
                readTimeout = 12_000
                doOutput = true
                setRequestProperty("Content-Type", "application/json")
                setRequestProperty("Cookie", cookie)
            }
            val payload = JSONObject().apply {
                put("emergency_type", "sos")
                put("message", note)
                if (latitude != null && longitude != null) {
                    put("latitude", latitude)
                    put("longitude", longitude)
                }
            }
            OutputStreamWriter(conn.outputStream).use { it.write(payload.toString()) }
            val code = conn.responseCode
            conn.disconnect()
            code in 200..299
        } catch (_: Exception) {
            false
        }
    }

    fun updateLocation(latitude: Double, longitude: Double, accuracy: Float?): Boolean {
        val cookie = getSessionCookie() ?: return false
        return try {
            val url = URL("$baseUrl/api/location/update")
            val conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 10_000
                readTimeout = 10_000
                doOutput = true
                setRequestProperty("Content-Type", "application/json")
                setRequestProperty("Cookie", cookie)
            }
            val payload = JSONObject().apply {
                put("latitude", latitude)
                put("longitude", longitude)
                if (accuracy != null) put("accuracy", accuracy.toDouble())
            }
            OutputStreamWriter(conn.outputStream).use { it.write(payload.toString()) }
            val code = conn.responseCode
            conn.disconnect()
            code in 200..299
        } catch (_: Exception) {
            false
        }
    }

    fun fetchActiveIncomingSos(): IncomingSosAlert? {
        val cookie = getSessionCookie() ?: return null
        return try {
            val url = URL("$baseUrl/api/sync")
            val conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 10_000
                readTimeout = 10_000
                setRequestProperty("Cookie", cookie)
            }
            if (conn.responseCode !in 200..299) {
                conn.disconnect()
                return null
            }
            val body = BufferedReader(InputStreamReader(conn.inputStream)).use { it.readText() }
            conn.disconnect()

            val json = JSONObject(body)
            val events: JSONArray = json.optJSONArray("emergencies") ?: return null
            for (i in 0 until events.length()) {
                val ev = events.getJSONObject(i)
                val isSender = ev.optBoolean("is_sender", false)
                val status = ev.optString("event_status", "")
                if (!isSender && (status == "triggered" || status == "sending" || status == "delivered")) {
                    return IncomingSosAlert(
                        id = ev.optString("id"),
                        senderName = ev.optString("sender_name", "Connected Contact"),
                        placeLabel = ev.optString("place_label", "Location available"),
                        message = if (ev.isNull("message")) null else ev.optString("message")
                    )
                }
            }
            null
        } catch (_: Exception) {
            null
        }
    }
}
