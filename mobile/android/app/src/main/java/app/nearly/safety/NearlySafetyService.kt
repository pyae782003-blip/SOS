package app.nearly.safety

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.location.Location
import android.location.LocationManager
import android.media.AudioAttributes
import android.media.Ringtone
import android.media.RingtoneManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.support.v4.media.session.MediaSessionCompat
import android.support.v4.media.session.PlaybackStateCompat
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import androidx.media.VolumeProviderCompat
import java.util.concurrent.Executors

/**
 * Persistent foreground safety service that enables:
 * 1) Hardware Volume-Up SOS trigger while the screen is OFF or app is in background
 *    (press/hold Volume Up 3 ticks within 2.5 seconds).
 * 2) Periodic background GPS sharing to NEARLY Netlify backend.
 * 3) High-priority audible Emergency SOS alarm for incoming alerts from connected users.
 */
class NearlySafetyService : Service() {

    companion object {
        const val CHANNEL_PROTECTION = "nearly_protection_channel"
        const val CHANNEL_EMERGENCY = "nearly_emergency_channel"
        const val NOTIF_ID_FOREGROUND = 1001
        const val NOTIF_ID_SOS_SENT = 1002
        const val NOTIF_ID_INCOMING_SOS = 1003
        const val ACTION_SILENCE_ALARM = "app.nearly.safety.SILENCE_ALARM"
        const val ACTION_TRIGGER_SOS = "app.nearly.safety.TRIGGER_SOS"
    }

    private val executor = Executors.newSingleThreadExecutor()
    private val mainHandler = Handler(Looper.getMainLooper())
    private var mediaSession: MediaSessionCompat? = null
    private var activeAlarmRingtone: Ringtone? = null

    private val volumeUpTimestamps = ArrayDeque<Long>()
    private var lastSosTriggeredAt = 0L
    private val seenIncomingAlertIds = mutableSetOf<String>()
    private var pollTickCount = 0

    private val backgroundPollRunnable = object : Runnable {
        override fun run() {
            executor.execute {
                // Check incoming SOS alerts every 25s
                val incoming = NearlyApiClient.fetchActiveIncomingSos()
                if (incoming != null && !seenIncomingAlertIds.contains(incoming.id)) {
                    seenIncomingAlertIds.add(incoming.id)
                    mainHandler.post { showIncomingEmergencyAlarm(incoming) }
                }

                // Update background GPS roughly every 75s (low battery & Netlify data usage)
                pollTickCount++
                if (pollTickCount % 3 == 0) {
                    val loc = getBestLastKnownLocation()
                    if (loc != null) {
                        NearlyApiClient.updateLocation(loc.latitude, loc.longitude, loc.accuracy)
                    }
                }
            }
            mainHandler.postDelayed(this, 25_000L)
        }
    }

    override fun onCreate() {
        super.onCreate()
        createNotificationChannels()
        startForegroundSafely()
        setupScreenOffVolumeUpListener()
        mainHandler.postDelayed(backgroundPollRunnable, 8_000L)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_SILENCE_ALARM -> stopAlarmSound()
            ACTION_TRIGGER_SOS -> triggerSosFromHardware("Android Volume-Up SOS")
        }
        return START_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onDestroy() {
        mainHandler.removeCallbacks(backgroundPollRunnable)
        stopAlarmSound()
        mediaSession?.isActive = false
        mediaSession?.release()
        executor.shutdownNow()
        super.onDestroy()
    }

    private fun startForegroundSafely() {
        val notification = buildForegroundNotification()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val hasLocPerm =
                ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) ==
                    PackageManager.PERMISSION_GRANTED ||
                ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_COARSE_LOCATION) ==
                    PackageManager.PERMISSION_GRANTED

            val serviceType = if (hasLocPerm && Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION or ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
            } else {
                0
            }

            if (serviceType != 0) {
                startForeground(NOTIF_ID_FOREGROUND, notification, serviceType)
            } else {
                startForeground(NOTIF_ID_FOREGROUND, notification)
            }
        } else {
            startForeground(NOTIF_ID_FOREGROUND, notification)
        }
    }

    /**
     * Registers an active MediaSessionCompat with a custom VolumeProviderCompat so Android
     * routes hardware Volume Up events to this service even when the phone screen is OFF/locked.
     */
    private fun setupScreenOffVolumeUpListener() {
        val session = MediaSessionCompat(this, "NearlyVolumeSosSession")
        session.setPlaybackState(
            PlaybackStateCompat.Builder()
                .setState(PlaybackStateCompat.STATE_PLAYING, 0L, 1.0f)
                .build()
        )

        val volumeProvider = object : VolumeProviderCompat(VOLUME_CONTROL_RELATIVE, 100, 50) {
            override fun onAdjustVolume(direction: Int) {
                if (direction > 0) {
                    onVolumeUpTickDetected()
                }
            }
        }

        session.setPlaybackToRemote(volumeProvider)
        session.isActive = true
        mediaSession = session
    }

    private fun onVolumeUpTickDetected() {
        val now = System.currentTimeMillis()
        // Keep Volume-Up ticks within a 2.5-second window (triggered by holding or pressing Volume Up 3x)
        while (volumeUpTimestamps.isNotEmpty() && now - volumeUpTimestamps.first() > 2_500L) {
            volumeUpTimestamps.removeFirst()
        }
        volumeUpTimestamps.addLast(now)

        if (volumeUpTimestamps.size >= 3 && now - lastSosTriggeredAt > 12_000L) {
            volumeUpTimestamps.clear()
            lastSosTriggeredAt = now
            triggerSosFromHardware("Screen-Off Volume-Up Hardware SOS")
        }
    }

    private fun triggerSosFromHardware(reason: String) {
        vibrateEmergency(longArrayOf(0, 300, 120, 300, 120, 500))
        executor.execute {
            val loc = getBestLastKnownLocation()
            val ok = NearlyApiClient.triggerEmergencySos(
                latitude = loc?.latitude,
                longitude = loc?.longitude,
                note = reason
            )
            mainHandler.post {
                val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                val openIntent = PendingIntent.getActivity(
                    this,
                    20,
                    Intent(this, MainActivity::class.java).apply {
                        putExtra("open_path", "/emergency")
                        flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                    },
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                val notif = NotificationCompat.Builder(this, CHANNEL_EMERGENCY)
                    .setSmallIcon(R.drawable.ic_nearly_pin)
                    .setContentTitle(if (ok) "NEARLY SOS Sent! / SOS ပေးပို့ပြီးပါပြီ" else "NEARLY SOS Failed (Sign In Needed)")
                    .setContentText(
                        if (ok) "Emergency alert & GPS sent to your connected contacts."
                        else "Open NEARLY and sign in to activate Volume-Up SOS."
                    )
                    .setPriority(NotificationCompat.PRIORITY_MAX)
                    .setCategory(NotificationCompat.CATEGORY_ALARM)
                    .setAutoCancel(true)
                    .setContentIntent(openIntent)
                    .build()
                nm.notify(NOTIF_ID_SOS_SENT, notif)
            }
        }
    }

    private fun showIncomingEmergencyAlarm(alert: IncomingSosAlert) {
        playAlarmSound()
        vibrateEmergency(longArrayOf(0, 500, 200, 500, 200, 700))

        val openIntent = PendingIntent.getActivity(
            this,
            30,
            Intent(this, MainActivity::class.java).apply {
                putExtra("open_path", "/emergency")
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            },
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val silenceIntent = PendingIntent.getService(
            this,
            31,
            Intent(this, NearlySafetyService::class.java).apply { action = ACTION_SILENCE_ALARM },
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notif = NotificationCompat.Builder(this, CHANNEL_EMERGENCY)
            .setSmallIcon(R.drawable.ic_nearly_pin)
            .setContentTitle("EMERGENCY ALERT! / အရေးပေါ်သတိပေးချက်!")
            .setContentText("${alert.senderName} • ${alert.placeLabel}")
            .setStyle(
                NotificationCompat.BigTextStyle().bigText(
                    "${alert.senderName} triggered an Emergency SOS!\nLocation: ${alert.placeLabel}" +
                        (if (!alert.message.isNullOrBlank()) "\nNote: ${alert.message}" else "")
                )
            )
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setFullScreenIntent(openIntent, true)
            .setContentIntent(openIntent)
            .addAction(0, "Silence / အသံပိတ်ရန်", silenceIntent)
            .setAutoCancel(true)
            .build()

        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.notify(NOTIF_ID_INCOMING_SOS, notif)
    }

    private fun playAlarmSound() {
        try {
            stopAlarmSound()
            val alarmUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
                ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
            val ringtone = RingtoneManager.getRingtone(applicationContext, alarmUri)
            ringtone.audioAttributes = AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build()
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                ringtone.isLooping = true
            }
            ringtone.play()
            activeAlarmRingtone = ringtone
            // Auto-stop after 25s to avoid infinite battery drain if unattended
            mainHandler.postDelayed({ stopAlarmSound() }, 25_000L)
        } catch (_: Exception) {
            // Ignore audio focus failure
        }
    }

    private fun stopAlarmSound() {
        try {
            activeAlarmRingtone?.stop()
            activeAlarmRingtone = null
        } catch (_: Exception) {
            // Ignore
        }
    }

    private fun vibrateEmergency(pattern: LongArray) {
        try {
            val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val vm = getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager
                vm.defaultVibrator
            } else {
                @Suppress("DEPRECATION")
                getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
            }
            vibrator.vibrate(VibrationEffect.createWaveform(pattern, -1))
        } catch (_: Exception) {
            // Ignore
        }
    }

    private fun getBestLastKnownLocation(): Location? {
        val hasFine = ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.ACCESS_FINE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
        val hasCoarse = ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.ACCESS_COARSE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
        if (!hasFine && !hasCoarse) return null

        val lm = getSystemService(Context.LOCATION_SERVICE) as LocationManager
        val providers = lm.getProviders(true)
        var best: Location? = null
        for (p in providers) {
            try {
                val loc = lm.getLastKnownLocation(p) ?: continue
                if (best == null || loc.accuracy < best.accuracy) {
                    best = loc
                }
            } catch (_: SecurityException) {
                // Ignore
            }
        }
        return best
    }

    private fun buildForegroundNotification(): Notification {
        val openIntent = PendingIntent.getActivity(
            this,
            10,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        return NotificationCompat.Builder(this, CHANNEL_PROTECTION)
            .setSmallIcon(R.drawable.ic_nearly_pin)
            .setContentTitle("NEARLY Safety Active")
            .setContentText("Screen-off Volume Up (hold/3x) SOS & emergency monitor ready")
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setContentIntent(openIntent)
            .build()
    }

    private fun createNotificationChannels() {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        val protectionChannel = NotificationChannel(
            CHANNEL_PROTECTION,
            getString(R.string.service_channel_name),
            NotificationManager.IMPORTANCE_LOW
        )

        val emergencyChannel = NotificationChannel(
            CHANNEL_EMERGENCY,
            getString(R.string.emergency_channel_name),
            NotificationManager.IMPORTANCE_HIGH
        ).apply {
            enableVibration(true)
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
        }

        nm.createNotificationChannel(protectionChannel)
        nm.createNotificationChannel(emergencyChannel)
    }
}
