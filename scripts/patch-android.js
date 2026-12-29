#!/usr/bin/env node
/**
 * Applies FitQuest's build settings to the Capacitor-generated Android project.
 *
 * 1. Stable release signing + version (the key in signing/ makes every build an update of the last).
 * 2. A small native text-to-speech plugin (NativeTts): Android WebView has no Web Speech API,
 *    so the in-app voice needs a bridge to Android's TextToSpeech engine.
 * 3. The <queries> entry Android 11+ needs before an app may bind to the TTS service.
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const gradlePath = path.join(root, 'android', 'app', 'build.gradle');

if (!fs.existsSync(gradlePath)) {
  console.error('android/app/build.gradle not found — run `npx cap add android` first.');
  process.exit(1);
}

const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const versionName = pkg.version;
const versionCode = Number(process.env.VERSION_CODE || '1');
if (!Number.isInteger(versionCode) || versionCode < 1) {
  console.error('VERSION_CODE must be a positive integer, got: ' + process.env.VERSION_CODE);
  process.exit(1);
}

const keystore = process.env.FITQUEST_KEYSTORE || path.join(root, 'signing', 'fitquest.p12');
if (!fs.existsSync(keystore)) {
  console.error('Signing keystore not found: ' + keystore);
  console.error('A build without it would get a throwaway debug key and break in-place updates.');
  process.exit(1);
}

/* ---------- 1. signing + version ---------- */
const existing = fs.readFileSync(gradlePath, 'utf8');
if (existing.includes('FitQuest: stable release signing')) {
  console.log('build.gradle already patched, skipping.');
} else {
  const block = `

// --- FitQuest: stable release signing (appended by scripts/patch-android.js) ---
android {
    defaultConfig {
        versionCode ${versionCode}
        versionName "${versionName}"
    }
    signingConfigs {
        release {
            storeType "PKCS12"
            storeFile file(System.getenv("FITQUEST_KEYSTORE") ?: "../../signing/fitquest.p12")
            storePassword System.getenv("FITQUEST_STORE_PASSWORD") ?: "fitquest"
            keyAlias System.getenv("FITQUEST_KEY_ALIAS") ?: "fitquest"
            keyPassword System.getenv("FITQUEST_KEY_PASSWORD") ?: "fitquest"
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.release
        }
    }
}
`;
  fs.appendFileSync(gradlePath, block);
  console.log('Patched build.gradle — versionCode ' + versionCode + ', versionName ' + versionName + ', signed with ' + path.relative(root, keystore));
}

/* ---------- 2. native text-to-speech plugin ---------- */
const appId = JSON.parse(fs.readFileSync(path.join(root, 'capacitor.config.json'), 'utf8')).appId;
const javaDir = path.join(root, 'android', 'app', 'src', 'main', 'java', ...appId.split('.'));
if (!fs.existsSync(javaDir)) {
  console.error('Java source folder not found: ' + javaDir);
  process.exit(1);
}

const NATIVE_TTS_JAVA = `package ${appId};

import android.speech.tts.TextToSpeech;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Locale;

/**
 * NativeTts — reads FitQuest text aloud with Android's built-in TextToSpeech engine.
 * Added by scripts/patch-android.js because the Android WebView has no Web Speech API.
 * JS side: window.Capacitor.Plugins.NativeTts.speak({ text, rate }) / .stop()
 */
@CapacitorPlugin(name = "NativeTts")
public class NativeTts extends Plugin {

    private TextToSpeech tts;
    private boolean ready = false;
    private boolean failed = false;
    private String pendingText = null;
    private float pendingRate = 1f;

    @Override
    public void load() {
        try {
            tts = new TextToSpeech(getContext(), new TextToSpeech.OnInitListener() {
                @Override
                public void onInit(int status) {
                    if (status == TextToSpeech.SUCCESS) {
                        ready = true;
                        try {
                            int res = tts.setLanguage(Locale.getDefault());
                            if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
                                tts.setLanguage(Locale.ENGLISH);
                            }
                        } catch (Exception e) {
                            // keep the default voice
                        }
                        if (pendingText != null) {
                            String t = pendingText;
                            float r = pendingRate;
                            pendingText = null;
                            speakNow(t, r);
                        }
                    } else {
                        failed = true;
                    }
                }
            });
        } catch (Exception e) {
            failed = true;
        }
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getData().optString("text", "");
        double rate = call.getData().optDouble("rate", 1.0);
        if (text.trim().isEmpty()) {
            call.resolve();
            return;
        }
        if (failed || tts == null) {
            call.reject("no_tts_engine");
            return;
        }
        if (!ready) {
            pendingText = text;
            pendingRate = (float) rate;
            call.resolve();
            return;
        }
        speakNow(text, (float) rate);
        call.resolve();
    }

    private void speakNow(String text, float rate) {
        try {
            float r = Math.max(0.5f, Math.min(2.0f, rate));
            tts.setSpeechRate(r);
            tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "fitquest-" + System.currentTimeMillis());
        } catch (Exception e) {
            // ignore a failed utterance
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (tts != null) {
            try {
                tts.stop();
            } catch (Exception e) {
                // ignore
            }
        }
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        if (tts != null) {
            try {
                tts.stop();
                tts.shutdown();
            } catch (Exception e) {
                // ignore
            }
            tts = null;
        }
        super.handleOnDestroy();
    }
}
`;
fs.writeFileSync(path.join(javaDir, 'NativeTts.java'), NATIVE_TTS_JAVA);
console.log('Wrote NativeTts.java in ' + path.relative(root, javaDir));

/* register the plugin in MainActivity (Java or Kotlin) */
const mainCandidates = ['MainActivity.java', 'MainActivity.kt']
  .map((f) => path.join(javaDir, f))
  .filter((f) => fs.existsSync(f));
if (!mainCandidates.length) {
  console.error('MainActivity not found in ' + javaDir);
  process.exit(1);
}
const mainPath = mainCandidates[0];
let main = fs.readFileSync(mainPath, 'utf8');
if (main.includes('NativeTts')) {
  console.log('MainActivity already registers NativeTts.');
} else if (mainPath.endsWith('.java')) {
  main = main.replace(/super\.onCreate\(savedInstanceState\);/, 'registerPlugin(NativeTts.class);\n        super.onCreate(savedInstanceState);');
  fs.writeFileSync(mainPath, main);
  console.log('MainActivity.java now registers NativeTts.');
} else {
  main = main.replace(/super\.onCreate\(savedInstanceState\)/, 'registerPlugin(NativeTts::class.java)\n        super.onCreate(savedInstanceState)');
  fs.writeFileSync(mainPath, main);
  console.log('MainActivity.kt now registers NativeTts.');
}

/* ---------- 3. manifest: let Android 11+ bind the TTS service ---------- */
const manifestPath = path.join(root, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
let manifest = fs.readFileSync(manifestPath, 'utf8');
if (!manifest.includes('TTS_SERVICE')) {
  manifest = manifest.replace(
    /<application/,
    '<queries>\n        <intent>\n            <action android:name="android.intent.action.TTS_SERVICE" />\n        </intent>\n    </queries>\n\n    <application'
  );
  fs.writeFileSync(manifestPath, manifest);
  console.log('AndroidManifest.xml now declares the TTS service query.');
} else {
  console.log('AndroidManifest.xml already declares the TTS service query.');
}
