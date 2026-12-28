// APKを作る（Gradle不要）: node android/build.mjs
// 必要な道具は環境変数で指定できる: JDK, BUILD_TOOLS, PLATFORM_JAR, KEY_DIR（gatagoto.jks と pass.txt を置く場所。無ければ新しく作る）
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { randomBytes } from 'node:crypto';
const R = path.resolve(import.meta.dirname, '..'), P = (...a) => path.join(R, ...a), tp = P('.tools-path'), dl = path.join(fs.existsSync(tp) ? fs.readFileSync(tp, 'utf8').trim() : P('_tools'), 'dl'); // 道具の置き場所は .tools-path に書いて変えられる
const JDK = process.env.JDK || path.join(dl, 'jdk/jdk-17.0.21.1+2'), BT = process.env.BUILD_TOOLS || path.join(dl, 'bt/android-15'), JAR = process.env.PLATFORM_JAR || path.join(dl, 'pf/android-35/android.jar'), KEY = process.env.KEY_DIR || P('_keys');
const x = process.platform === 'win32' ? '.exe' : '', java = path.join(JDK, 'bin/java' + x), env = { ...process.env, JAVA_HOME: JDK }, run = (c, a, o = {}) => execFileSync(c, a, { stdio: ['ignore', 'pipe', 'inherit'], env, ...o }).toString();
const B = P('android/build'); fs.rmSync(B, { recursive: true, force: true }); fs.mkdirSync(path.join(B, 'assets'), { recursive: true }); fs.mkdirSync(path.join(B, 'cls')); fs.mkdirSync(P('dist'), { recursive: true });
fs.cpSync(P('web'), path.join(B, 'assets/web'), { recursive: true, filter: f => !/sw\.js$/.test(f) });
run(path.join(BT, 'aapt2' + x), ['compile', '--dir', P('android/res'), '-o', path.join(B, 'res.zip')]);
run(path.join(BT, 'aapt2' + x), ['link', '-o', path.join(B, 'a.apk'), '-I', JAR, '--manifest', P('android/AndroidManifest.xml'), '--java', path.join(B, 'gen'), path.join(B, 'res.zip')]);
const src = d => fs.readdirSync(d, { recursive: true }).filter(f => f.endsWith('.java')).map(f => path.join(d, f));
run(path.join(JDK, 'bin/javac' + x), ['-encoding', 'UTF-8', '-source', '11', '-target', '11', '-Xlint:-options', '-classpath', [JAR, path.join(BT, 'core-lambda-stubs.jar')].join(path.delimiter), '-d', path.join(B, 'cls'), ...src(P('android/src'))]);
const cls = fs.readdirSync(path.join(B, 'cls'), { recursive: true }).filter(f => f.endsWith('.class')).map(f => path.join(B, 'cls', f));
run(java, ['-cp', path.join(BT, 'lib/d8.jar'), 'com.android.tools.r8.D8', '--release', '--min-api', '24', '--lib', JAR, '--output', B, ...cls]);
run(path.join(JDK, 'bin/jar' + x), ['uf', path.join(B, 'a.apk'), '-C', B, 'classes.dex', '-C', B, 'assets']); // aapt2 の -A は Windows だとファイル名が「\\」区切りになり、Androidで読めない
run(path.join(BT, 'zipalign' + x), ['-f', '-p', '4', path.join(B, 'a.apk'), path.join(B, 'b.apk')]);
const ks = path.join(KEY, 'gatagoto.jks'), pw = path.join(KEY, 'pass.txt');
if (!fs.existsSync(ks)) { fs.mkdirSync(KEY, { recursive: true }); fs.writeFileSync(pw, randomBytes(18).toString('base64url')); run(path.join(JDK, 'bin/keytool' + x), ['-genkeypair', '-keystore', ks, '-storetype', 'PKCS12', '-alias', 'gatagoto', '-keyalg', 'RSA', '-keysize', '3072', '-validity', '18250', '-dname', 'CN=Gatagoto Shokai', '-storepass:file', pw]); console.log('署名鍵を新しく作りました: ' + KEY); }
const out = P('dist/gatagoto-shokai.apk'), sg = path.join(BT, 'lib/apksigner.jar');
run(java, ['-jar', sg, 'sign', '--ks', ks, '--ks-key-alias', 'gatagoto', '--ks-pass', 'file:' + pw, '--out', out, path.join(B, 'b.apk')]);
console.log(run(java, ['-jar', sg, 'verify', '--verbose', '--print-certs', out]).split('\n').filter(l => /Verified|SHA-256 digest/.test(l)).join('\n'));
run(path.join(BT, 'zipalign' + x), ['-c', '-p', '4', out]); console.log('zipalign OK'); console.log(run(path.join(BT, 'aapt2' + x), ['dump', 'badging', out]).split('\n').filter(l => /^(package|minSdk|targetSdk|launchable|uses-permission|application-label:)/.test(l)).join('\n')); console.log((fs.statSync(out).size / 1048576).toFixed(2) + 'MB');
{ // Androidが読める名前（「/」区切り）で、ゲーム本体が全部入っているか
  const d = fs.readFileSync(out), e = d.lastIndexOf('PK\x05\x06', undefined, 'latin1'), names = new Set(); let o = d.readUInt32LE(e + 16);
  for (let i = d.readUInt16LE(e + 10); i > 0; i--) { const n = d.readUInt16LE(o + 28); names.add(d.toString('utf8', o + 46, o + 46 + n)); o += 46 + n + d.readUInt16LE(o + 30) + d.readUInt16LE(o + 32); }
  const want = fs.readdirSync(path.join(B, 'assets'), { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => path.relative(B, path.join(f.parentPath, f.name)).split(path.sep).join('/')), miss = want.filter(f => !names.has(f));
  if (miss.length || [...names].some(n => n.includes('\\'))) throw Error('APKの中のファイル名がおかしい: ' + (miss[0] || '「\\」区切り')); console.log('ゲーム本体 ' + want.length + 'ファイル OK');
}
