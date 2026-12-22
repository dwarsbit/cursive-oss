# Releasing

Cursive is developed in the Scholarkit repository (`apps/cursive`) and
mirrored to dwarsbit/cursive-oss, where the installers are built and
published. A release takes two workflows:

- **Cursive release** in Scholarkit
  (`.github/workflows/cursive-release.yml` at its root) sets the version,
  commits it and mirrors the commit to dwarsbit/cursive-oss with the tag
  `vX.Y.Z`.
- **Release** in dwarsbit/cursive-oss (`.github/workflows/release.yml`
  here) runs on that tag, started by the mirror: it builds the installers
  and publishes the GitHub release.

It releases the version of the `## X.Y.Z (unreleased)` heading in
[CHANGELOG.md](../CHANGELOG.md).

1. Keep the next version's changes under a `## X.Y.Z (unreleased)` heading
   at the top of the changelog. Every pull request that changes, adds or
   fixes something adds its line there; start the heading if there is
   none yet.
2. Run `pnpm ci:local` on Scholarkit's `main` on your computer, or
   **CI** from the Actions tab: neither runs by itself. Once it is green, and CI on dwarsbit/cursive-oss's `main` is
   green for the same files (the Mirror workflow starts it after a
   merge), run **Cursive release** from the Actions tab of Scholarkit,
   on `main`. It takes no input.
   Releasing several apps takes one CI run: run their releases one after
   another, as a release commit needs no CI run of its own.

**Cursive release** requires exactly one unreleased heading and a numeric
version (Windows installers take no pre-releases). It sets the version in
`package.json`, `tauri.conf.json`, `Cargo.toml` and `Cargo.lock`, dates
the changelog heading, commits "Release Cursive vX.Y.Z" to Scholarkit's
`main` with the tag `cursive-vX.Y.Z`, and mirrors it. If the mirror
fails, it deletes the tag and reverts the commit, so the changelog
heading is unreleased again: fix the cause and run it again.

**Release** then builds for macOS (Apple Silicon and Intel), Linux and
Windows and attaches the installers to a draft GitHub release, with the
changelog section as notes. Once every build has succeeded, it publishes
the release as the latest one. If a build fails, the draft and the tag
stay: re-run the failed jobs. A fix that needs a code change goes out as
the next version.

Each build also makes the files the installed apps update from, signed
with the updater key, and the release gets a `latest.json` that lists
them. The Scholarkit server reads that file to tell the apps about the
new version. **Release** stops at the start when the updater key is
missing: the `TAURI_SIGNING_PRIVATE_KEY` and
`TAURI_SIGNING_PRIVATE_KEY_PASSWORD` secrets in dwarsbit/cursive-oss, and the public
key in `src-tauri/tauri.conf.json`. See
[the updates package](../packages/updates/README.md).

The macOS builds are signed and notarized once the six `APPLE_*` secrets
are set in dwarsbit/cursive-oss, and the Windows build is signed with Azure
Artifact Signing once the six `AZURE_*` secrets are set there. Until then
each is unsigned. Both take the same values as in dwarsbit/polemic-oss;
[Polemic’s signing guide](https://github.com/dwarsbit/polemic-oss/blob/main/docs/signing.md) explains them. To
check the Windows secrets without releasing, run **Windows signing check**
from the Actions tab: it signs a test file and shows the signing tool's
error if that fails.

The browser build is not part of a release: Scholarkit's **Cursive web
image** workflow pushes it to `ghcr.io/dwarsbit/scholarkit-cursive-web`
when you run it or Promote does, and the services serve that image at
`/cursive`.

The builds report errors to Sentry once the `SENTRY_DSN` variable is set in
dwarsbit/cursive-oss, and send their source maps there once the `SENTRY_AUTH_TOKEN`
secret and the `SENTRY_ORG` and `SENTRY_PROJECT` variables are set too.
Without them a release sends no reports; builds from a fork never do.

## The phone apps

The same **Release** run builds the iPhone and Android apps of that version
(`.github/workflows/phone.yml`) and uploads them to TestFlight and Google
Play's internal testing. The desktop release doesn't wait for them, and
they aren't attached to the GitHub release: people get them from the
stores. **Test build** builds them too, without uploading, and keeps them
as downloads on the run's page for 7 days.

Each store takes a build number only once, and the number comes from the
version (0.14.0 becomes 14000 on Android). A fix to a phone build always
ships as the next Cursive version. When a build never reached the store,
run **Phone builds** from the Actions tab with uploading on, and pick the
version's tag.

Until these secrets are set in dwarsbit/cursive-oss, the phone jobs only
build (the iPhone one for the Simulator) and upload nothing.

| Secret                                                                      | What                                                                                                                                                                                                                                                                   |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `APPLE_API_ISSUER`, `APPLE_API_KEY`, `APPLE_API_KEY_P8`                     | App Store Connect API key (Users and Access, Integrations, Team keys, App Manager role): Issuer ID, Key ID and the `.p8` file's text. The build gets its provisioning profiles with it and `altool` uploads with it                                                    |
| `APPLE_DISTRIBUTION_CERTIFICATE`, `APPLE_DISTRIBUTION_CERTIFICATE_PASSWORD` | The Apple Distribution certificate with its key, exported from Xcode as a `.p12` file: the file in base64, and its password. All phone apps use the same one; it's valid for a year. Replace it before then: the build makes new provisioning profiles for the new one |
| `APPLE_DEVELOPMENT_TEAM`                                                    | The Team ID of the Dwarsbit developer account                                                                                                                                                                                                                          |
| `ANDROID_KEY_BASE64`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`           | The upload key: `base64 -i upload.jks`, its alias and password. The build writes `src-tauri/gen/android/keystore.properties` from them                                                                                                                                 |
| `PLAY_SERVICE_ACCOUNT_JSON`                                                 | A Google Cloud service account's JSON key, added in Play Console with release rights for Cursive                                                                                                                                                                       |

`scripts/play/upload-keys.mjs` in Scholarkit makes the upload key and stores its three secrets; docs/google-play.md there covers it, the products and the store page. docs/app-store.md covers the same for Apple: the certificate, the products and the store page.

Google wants the first build of a new app uploaded by hand: take the
`.aab` from the run's downloads and upload it in Play Console under
Testing, Internal testing. While the app is a draft, Play only takes draft
releases; set the repository variable `PLAY_RELEASE_STATUS` to `completed`
once it is published.

Before you submit a version for review, open **Admin → Store review** on
the account pages. It has two accounts, both with samples for every app:
one on Free for Apple, one on Pro for Google. Choose **Reset account**
on the one you need, and paste its password, shown once, with **Copy
review notes** into App Store Connect (App Review Information) or Play
Console (App access). The four apps share the accounts, so reset once
and paste the same password in each app you submit. The store listings
link to [Delete your
account](https://scholarkit.app/docs/cursive/reference/delete-your-account/)
for Google's account deletion question.

## The iPhone project

`src-tauri/gen/apple` was made with `pnpm tauri ios init` and is kept in Git. Change it in its
`project.yml`, never in Xcode, and run `xcodegen generate` there afterwards (`brew install xcodegen`;
make the empty folders `assets` and `Externals` first in a fresh clone).

- iPhone only, iOS 16 or later, upright. The keys of `src-tauri/Info.ios.plist` are also under
  `info.properties`, or `xcodegen generate` drops them.
- `Sources/cursive/QuickAction.mm` opens **Quick note** from the app's icon (touch and hold).
- `cursive_iOS/PrivacyInfo.xcprivacy` is Apple's privacy manifest, the same as the answers in App
  Store Connect.

The icons come from `assets/phone-icon.json`: run `pnpm icons:phone` after changing them.
