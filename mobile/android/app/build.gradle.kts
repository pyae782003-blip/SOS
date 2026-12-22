plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "app.nearly.safety"
    compileSdk = 35

    defaultConfig {
        applicationId = "app.nearly.safety"
        minSdk = 26
        targetSdk = 35
        versionCode = 2
        versionName = "1.0.1"

        val configuredBaseUrl = (project.findProperty("NEARLY_BASE_URL") as String?)
            ?.takeIf { it.isNotBlank() }
            ?: "https://shiny-cocada-bdc7f7.netlify.app"
        buildConfigField("String", "NEARLY_BASE_URL", "\"$configuredBaseUrl\"")
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        buildConfig = true
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.media:media:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
}
