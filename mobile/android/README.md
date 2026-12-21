# NEARLY Safety – Android App (`mobile/android`)

This native Android (Kotlin) app wraps the live NEARLY Netlify web platform (`https://shiny-cocada-bdc7f7.netlify.app`) **without changing any web functions**, while adding native Android safety capabilities:

- **Screen-Off / Background Volume-Up SOS**: Persistent Foreground Service (`NearlySafetyService`) using Android `MediaSessionCompat` + `VolumeProviderCompat` so holding or pressing **Volume Up 3 times within 2.5 seconds** triggers Emergency SOS directly to `/api/emergency/trigger` even when the screen is OFF or the app is in the background.
- **In-App Volume-Up Hold SOS**: Holding **Volume Up for 1.5s** while the app is open also triggers Emergency SOS immediately.
- **Background Emergency Alarm**: Polls `/api/sync` in the background and rings the Android Alarm-stream siren + high-priority Full-Screen Notification when a connected contact triggers SOS.
- **Background GPS Updates**: Periodically sends fresh GPS coordinates when location permission is granted.

## How to Download the Ready-to-Install APK (No Android Studio Needed)

1. Open your GitHub repository: `https://github.com/pyae782003-blip/SOS`
2. Click the **Actions** tab → click the latest **Build NEARLY Android APK** workflow run.
3. Scroll down to **Artifacts** and download **`NEARLY-Safety-APK`** (`NEARLY-Safety.apk`).
4. Transfer or download the APK onto your Android phone and install it (allow *Install unknown apps* if prompted).
5. Open **NEARLY Safety**, sign in once, and grant **Location** and **Notifications** permissions — background screen-off Volume-Up SOS will activate automatically!
