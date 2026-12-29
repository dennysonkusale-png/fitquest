# Android signing key

`fitquest.p12` is the key that signs every FitQuest APK. It is committed on purpose, so that
each CI build has the **same signature** as the last one and Android treats a new APK as an
update of the installed app instead of rejecting it.

| Field | Value |
|---|---|
| File | `fitquest.p12` (PKCS#12) |
| Store password | `fitquest` |
| Key alias | `fitquest` |
| Key password | `fitquest` |
| Type | RSA 2048, self-signed, valid until 2054 |
| SHA-256 cert fingerprint | `B0:FE:7C:C8:4A:B5:EC:AD:ED:7A:53:C0:AB:0D:65:2B:D0:F9:2F:1F:91:D4:AD:4D:AA:C8:43:43:50:72:19:17` |

`fitquest-cert.pem` is the matching public certificate, for verification:

```bash
apksigner verify --print-certs fitquest.apk
# or, without the Android SDK:
keytool -printcert -jarfile fitquest.apk
```

The fingerprint printed there must match the one above. If it ever changes, Android will again
refuse to install over the previous build.

## What this key is and is not

- **Is:** a build key for sideloaded, personal-use APKs. Committing it is what makes in-place
  updates work without a secret store.
- **Is not:** a Play Store upload key. Because the password is public, anyone can produce an APK
  that Android will accept as an update to an installed FitQuest. That is the same trust level as
  any self-signed sideloaded app — only install APKs you got from this repository's releases.
- **If you ever publish to Google Play:** generate a private key, keep it out of the repo, and
  move it into a secret store (GitHub Actions secrets, Play App Signing). Replace
  `signing/fitquest.p12` and the defaults in `scripts/patch-android.js`.

## Overriding it

`scripts/patch-android.js` reads these environment variables if set, so CI can use a private key
instead without touching the committed one:

```
FITQUEST_KEYSTORE        path to the .p12 / .jks
FITQUEST_STORE_PASSWORD
FITQUEST_KEY_ALIAS
FITQUEST_KEY_PASSWORD
```
