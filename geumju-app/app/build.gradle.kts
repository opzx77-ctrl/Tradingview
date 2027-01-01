plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "app.malgeum"
    compileSdk = 36

    defaultConfig {
        applicationId = "app.malgeum"
        minSdk = 28 // 병 찾기 라이브러리의 최소 조건 (Android 9)
        targetSdk = 36
        versionCode = 3
        versionName = "1.2"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        // 실제 폰은 ARM만 필요하다. x86_64 에뮬레이터에서 돌릴 때는 -Pemulator 를 붙인다.
        ndk { abiFilters += if (project.hasProperty("emulator")) listOf("x86_64") else listOf("arm64-v8a", "armeabi-v7a") }
    }

    signingConfigs {
        // 어느 PC에서 빌드해도 덮어쓰기 설치가 되도록 시험용 키를 저장소에 고정해 둔다.
        // Play 스토어에 올릴 때는 반드시 별도의 비공개 키를 쓴다.
        getByName("debug") {
            storeFile = file("debug.keystore")
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
        }
        // Play 스토어용. 비밀번호는 파일에 적지 않고 '출시파일-만들기.bat'이 환경 변수로 넘긴다.
        create("upload") {
            System.getenv("MALGEUM_KEY_FILE")?.let { storeFile = file(it) }
            storePassword = System.getenv("MALGEUM_KEY_PASSWORD")
            keyAlias = "upload"
            keyPassword = System.getenv("MALGEUM_KEY_PASSWORD")
        }
    }

    buildTypes {
        // 키가 없으면 서명하지 않은 파일이 나온다. 그 파일은 Play에 올릴 수 없다.
        release { if (System.getenv("MALGEUM_KEY_FILE") != null) signingConfig = signingConfigs.getByName("upload") }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlin { compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) } }
    buildFeatures { compose = true }
    androidResources { noCompress += "tflite" }
    packaging { jniLibs.useLegacyPackaging = true }
    testOptions { unitTests { isIncludeAndroidResources = true; all { it.maxParallelForks = 2 } } }
}

dependencies {
    implementation(platform("androidx.compose:compose-bom:2025.10.01"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.activity:activity-compose:1.11.0")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.9.4")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.9.4")
    implementation("androidx.exifinterface:exifinterface:1.4.1")
    // 병 찾기와 글자 읽기. 모두 폰 안에서만 돈다.
    implementation("com.google.mediapipe:tasks-vision:1.4.0")
    implementation("com.google.mlkit:text-recognition-korean:16.0.1")

    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.16.1")
    testImplementation("androidx.compose.ui:ui-test-junit4")
    debugImplementation("androidx.compose.ui:ui-test-manifest")
    testImplementation("androidx.test.ext:junit:1.3.0")
    androidTestImplementation("androidx.test.ext:junit:1.3.0")
    androidTestImplementation("androidx.test:runner:1.7.0")
}
