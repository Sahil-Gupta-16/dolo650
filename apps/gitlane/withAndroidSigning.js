const { withAppBuildGradle } = require('@expo/config-plugins');

module.exports = (config) => {
  return withAppBuildGradle(config, (config) => {
    let contents = config.modResults.contents;

    // 1. Define the release signing config
    const releaseSigningConfig = `
        release {
            storeFile file('../../gitlane-final.jks')
            storePassword 'secure'
            keyAlias 'gitlane-key'
            keyPassword 'secure'
        }
    `;

    // 2. Inject release credentials into the signingConfigs block
    if (contents.includes('signingConfigs {') && !contents.includes('gitlane-final.jks')) {
      contents = contents.replace('signingConfigs {', `signingConfigs {${releaseSigningConfig}`);
    }

    // 3. Force the release buildType to use 'release' instead of 'debug'
    if (contents.includes('release {')) {
      const parts = contents.split('release {');
      for (let i = 0; i < parts.length; i++) {
        if (parts[i].includes('minifyEnabled') && parts[i].includes('signingConfig signingConfigs.debug')) {
          parts[i] = parts[i].replace('signingConfig signingConfigs.debug', 'signingConfig signingConfigs.release');
        }
      }
      contents = parts.join('release {');
    }

    config.modResults.contents = contents;
    return config;
  });
};