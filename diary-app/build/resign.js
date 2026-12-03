// 설치 파일을 만들기 직전(electron-builder 의 afterSign)에 Mac 앱을 '늘 같은 서명'으로 다시 서명한다.
//
// 왜: 기본 서명(ad-hoc, identity "-")은 빌드마다 앱의 신원이 달라진다. macOS 키체인은 "이 신원의 앱만 허용"으로
//     기억하므로, 업데이트할 때마다 다른 앱으로 보고 암호 창을 다시 띄운다.
//     직접 만든 인증서 하나로 서명하면 신원이 "앱 id + 이 인증서"로 고정돼서, "항상 허용"을 한 번만 누르면 된다.
// 인증서는 빌드 서버의 비밀 값(MAC_SIGN_P12)에만 있고, 워크플로가 임시 키체인에 넣은 뒤 MAC_SIGN_IDENTITY 로 이름을 넘긴다.
// 비밀 값이 없거나(내 컴퓨터에서 만들 때 등) 서명에 실패하면 전처럼 ad-hoc 서명으로 둔다 → 설치 파일은 언제나 만들어짐.
'use strict';
const { execFileSync } = require('child_process');
const path = require('path');

const sign = (app, identity, extra = []) => execFileSync('/usr/bin/codesign', ['--force', '--deep', '--sign', identity, ...extra, app], { stdio: 'inherit' });

module.exports = async function resign(context) {
  if (context.electronPlatformName !== 'darwin') return;
  const identity = process.env.MAC_SIGN_IDENTITY;
  if (!identity) return;
  const app = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`);
  const keychain = process.env.MAC_SIGN_KEYCHAIN ? ['--keychain', process.env.MAC_SIGN_KEYCHAIN] : [];
  try {
    sign(app, identity, keychain);
    console.log(`[resign] ${path.basename(context.appOutDir)}: "${identity}" 로 서명함`);
  } catch (e) {
    console.log(`[resign] "${identity}" 서명 실패 → ad-hoc 서명으로 되돌림: ${e.message}`);
    sign(app, '-'); // 반쯤 바뀐 서명으로 남으면 Apple 칩 Mac 에서 앱이 안 켜짐
  }
};
