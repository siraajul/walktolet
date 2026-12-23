const { withAppBuildGradle } = require('expo/config-plugins');

/**
 * Teaches the generated Android project to sign release builds with the
 * project keystore.
 *
 * This lives in a config plugin rather than as an edit to
 * `android/app/build.gradle` because that file is generated: `expo prebuild`
 * rewrites it from a template and silently drops anything hand-added. It did
 * exactly that once here, taking the signing block with it — and a release
 * build that quietly falls back to debug signing is worse than one that fails,
 * because testers only discover it when the update refuses to install.
 *
 * Credentials stay in `android/keystore.properties`, which is gitignored. When
 * that file is absent — a fresh clone, CI without secrets — release builds fall
 * back to debug signing, which is fine for a local smoke test and useless for
 * distribution, which is the honest outcome.
 */

const LOADER = `
// Look inside the project first, then outside it. \`expo prebuild\` deletes and
// regenerates android/, taking anything in it with it — which is how the
// original release keystore was lost. The home-directory copy is the one that
// survives, so that is where the real credentials live.
def keystorePropertiesFile = rootProject.file("keystore.properties")
if (!keystorePropertiesFile.exists()) {
    keystorePropertiesFile = new File(System.getProperty("user.home"), "keys/walktolet/keystore.properties")
}
def keystoreProperties = new Properties()
if (keystorePropertiesFile.exists()) {
    keystoreProperties.load(new FileInputStream(keystorePropertiesFile))
}
`;

const RELEASE_SIGNING_CONFIG = `
        release {
            if (keystoreProperties['RELEASE_STORE_FILE']) {
                storeFile file(keystoreProperties['RELEASE_STORE_FILE'])
                storePassword keystoreProperties['RELEASE_STORE_PASSWORD']
                keyAlias keystoreProperties['RELEASE_KEY_ALIAS']
                keyPassword keystoreProperties['RELEASE_KEY_PASSWORD']
            }
        }`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (gradleConfig) => {
    let contents = gradleConfig.modResults.contents;

    // Applying twice would duplicate the block and fail to configure.
    if (contents.includes('keystorePropertiesFile')) return gradleConfig;

    contents = contents.replace(/^android \{/m, `${LOADER}\nandroid {`);

    contents = contents.replace(
      /(signingConfigs \{[\s\S]*?keyPassword 'android'\n        \})/,
      `$1${RELEASE_SIGNING_CONFIG}`
    );

    // Only the release buildType, so the debug block keeps its own config.
    contents = contents.replace(
      /(release \{\n(?:\s*\/\/[^\n]*\n)*)(\s*)signingConfig signingConfigs\.debug/,
      `$1$2signingConfig keystoreProperties['RELEASE_STORE_FILE']\n$2    ? signingConfigs.release\n$2    : signingConfigs.debug`
    );

    if (!contents.includes('signingConfigs.release')) {
      throw new Error(
        '[with-release-signing] Could not patch build.gradle — the template changed. ' +
          'Release builds would be debug-signed, so this fails loudly instead.'
      );
    }

    gradleConfig.modResults.contents = contents;
    return gradleConfig;
  });
};
