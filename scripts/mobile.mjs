import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const mode = process.argv[2] || 'prepare';
for (const file of ['.env.mobile', '.env.production.local', '.env.production', '.env.local']) {
  const path = join(root, file);
  if (existsSync(path)) config({ path, override: false, quiet: true });
}

const required = [
  'NEXT_PUBLIC_API_KEY',
  'NEXT_PUBLIC_AUTH_DOMAIN',
  'NEXT_PUBLIC_PROJECT_ID',
  'NEXT_PUBLIC_APP_ID',
  'NEXT_PUBLIC_API_ORIGIN',
];
const missing = required.filter((key) => !process.env[key]?.trim());
if (missing.length) {
  console.error(
    `Mobile build configuration is incomplete. Add ${missing.join(', ')} to .env.mobile (or the build environment).`,
  );
  process.exit(1);
}
const apiOrigin = process.env.NEXT_PUBLIC_API_ORIGIN.trim().replace(/\/$/, '');
if (!/^https:\/\//.test(apiOrigin) || /^https:\/\/(localhost|127\.)/.test(apiOrigin)) {
  console.error('NEXT_PUBLIC_API_ORIGIN must be the public HTTPS address of the FinKeep API server.');
  process.exit(1);
}
process.env.NEXT_PUBLIC_API_ORIGIN = apiOrigin;

function run(command, args, options = {}) {
  let executable = command;
  let finalArgs = args;
  if (process.platform === 'win32' && /\.(cmd|bat)$/i.test(command)) {
    executable = process.env.ComSpec || 'cmd.exe';
    finalArgs = ['/d', '/s', '/c', command, ...args];
  }
  const result = spawnSync(executable, finalArgs, { cwd: root, stdio: 'inherit', env: process.env, ...options });
  if (result.error || result.status !== 0) {
    console.error(`\nStep failed: ${command} ${args.join(' ')}`);
    process.exit(result.status || 1);
  }
}
function has(command, args = ['-version']) {
  const result = spawnSync(command, args, { cwd: root, stdio: 'ignore', env: process.env });
  return !result.error && result.status === 0;
}

const commandName = (name) => (process.platform === 'win32' ? `${name}.cmd` : name);
run(commandName('npm'), ['run', 'build:mobile']);
run(commandName('npx'), ['cap', 'sync']);
if (mode === 'prepare') {
  console.log('\nWeb assets are ready in android/ and ios/. Use mobile:android, or mobile:ios on macOS.');
  process.exit(0);
}

if (mode === 'android') {
  const javaHome = process.env.JAVA_HOME;
  const java = javaHome ? join(javaHome, 'bin', process.platform === 'win32' ? 'java.exe' : 'java') : 'java';
  if (!has(java)) {
    console.error('Android builds require JDK 17 or newer. Install it and set JAVA_HOME.');
    process.exit(1);
  }
  const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  if (!sdk && !existsSync(join(root, 'android', 'local.properties'))) {
    console.error('Install Android SDK 35 (platforms;android-35 and build-tools), then set ANDROID_HOME to its location.');
    process.exit(1);
  }
  const properties = join(root, 'android', 'keystore.properties');
  const keyfile = join(root, 'android', 'app', 'release.keystore');
  if (!existsSync(properties) || !existsSync(keyfile)) {
    const keytool = javaHome
      ? join(javaHome, 'bin', process.platform === 'win32' ? 'keytool.exe' : 'keytool')
      : 'keytool';
    const password = randomBytes(24).toString('base64url');
    mkdirSync(join(root, 'android', 'app'), { recursive: true });
    run(keytool, [
      '-genkeypair', '-v', '-keystore', keyfile, '-alias', 'finkeep',
      '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000',
      '-storepass', password, '-keypass', password,
      '-dname', 'CN=FinKeep, OU=Mobile, O=FinKeep, C=US',
    ]);
    writeFileSync(
      properties,
      `storeFile=app/release.keystore\nstorePassword=${password}\nkeyAlias=finkeep\nkeyPassword=${password}\n`,
    );
    console.log('\nGenerated a local release signing key. Back up android/app/release.keystore and android/keystore.properties securely; losing them prevents app updates.');
  }
  run(process.platform === 'win32' ? 'gradlew.bat' : './gradlew', ['assembleRelease', 'bundleRelease'], {
    cwd: join(root, 'android'),
  });
  const outputs = join(root, 'mobile-artifacts');
  mkdirSync(outputs, { recursive: true });
  const version = readFileSync(join(root, 'android', 'app', 'build.gradle'), 'utf8').match(/versionName\s+"([^"]+)"/)?.[1] || '1.1.0';
  const apk = join(root, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
  const aab = join(root, 'android', 'app', 'build', 'outputs', 'bundle', 'release', 'app-release.aab');
  if (!existsSync(apk)) {
    console.error('Gradle finished without producing app-release.apk.');
    process.exit(1);
  }
  copyFileSync(apk, join(outputs, `FinKeep-${version}.apk`));
  if (existsSync(aab)) copyFileSync(aab, join(outputs, `FinKeep-${version}.aab`));
  console.log(`\nAndroid artifacts saved to mobile-artifacts/FinKeep-${version}.apk and .aab`);
  process.exit(0);
}

if (mode === 'ios') {
  if (process.platform !== 'darwin') {
    console.error('iOS builds require macOS with Xcode. The iOS project is synchronized in ios/ and ready to build there.');
    process.exit(1);
  }
  if (!process.env.IOS_TEAM_ID) {
    console.error('Set IOS_TEAM_ID to your Apple Developer Team ID for signing.');
    process.exit(1);
  }
  if (!has('xcodebuild', ['-version'])) {
    console.error('Install Xcode and its command line tools.');
    process.exit(1);
  }
  const outputs = join(root, 'mobile-artifacts');
  mkdirSync(outputs, { recursive: true });
  const archive = join(outputs, 'FinKeep.xcarchive');
  run('xcodebuild', [
    '-workspace', 'ios/App/App.xcworkspace', '-scheme', 'App', '-configuration', 'Release',
    '-destination', 'generic/platform=iOS', '-archivePath', archive,
    `DEVELOPMENT_TEAM=${process.env.IOS_TEAM_ID}`, '-allowProvisioningUpdates', 'archive',
  ]);
  const options = join(outputs, 'ExportOptions.plist');
  writeFileSync(options, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>method</key><string>${process.env.IOS_EXPORT_METHOD || 'app-store-connect'}</string>
<key>teamID</key><string>${process.env.IOS_TEAM_ID}</string>
<key>destination</key><string>export</string>
<key>signingStyle</key><string>automatic</string>
<key>stripSwiftSymbols</key><true/>
</dict></plist>\n`);
  run('xcodebuild', [
    '-exportArchive', '-archivePath', archive, '-exportPath', join(outputs, 'ios'),
    '-optionsPlist', options, '-allowProvisioningUpdates',
  ]);
  console.log('\niOS IPA exported to mobile-artifacts/ios/. Upload it with Apple Transporter or Xcode Organizer.');
  process.exit(0);
}

console.error(`Unknown mode "${mode}". Use prepare, android or ios.`);
process.exit(1);
