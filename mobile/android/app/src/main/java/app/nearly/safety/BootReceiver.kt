package app.nearly.safety

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.content.ContextCompat

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED) {
            if (NearlyApiClient.getSessionCookie() != null) {
                try {
                    val serviceIntent = Intent(context, NearlySafetyService::class.java)
                    ContextCompat.startForegroundService(context, serviceIntent)
                } catch (_: Exception) {
                    // Android 15+ boot foreground restrictions may apply until app is launched once
                }
            }
        }
    }
}
