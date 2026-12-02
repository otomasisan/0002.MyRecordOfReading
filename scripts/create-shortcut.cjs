// デスクトップとスタートメニューに「読書記録」のショートカットを作る（Windows）。
//   node scripts/create-shortcut.cjs           作成（同名があれば上書き）
//   node scripts/create-shortcut.cjs --remove  削除
//
// ショートカットは node_modules にある Electron 本体を、このフォルダを引数にして直接起動する。
// npm start と違ってビルドをしないので、すぐ開く。git pull で更新したら npm run build を一度実行する。
//
// インストーラー（electron-builder など）を使わないのは、Windows 11 のスマートアプリコントロールが
// 署名のないインストーラーや、アイコンを書き換えた実行ファイルを止めるため。
// npm start で動いている Electron 本体をそのまま使えば、同じ条件で起動できる。
'use strict';

const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const NAME = '読書記録';
const root = path.resolve(__dirname, '..');
const remove = process.argv.includes('--remove');

if (process.platform !== 'win32') {
  console.log('ショートカットの作成はWindowsでのみ使えます。');
  process.exit(0);
}

let electronExe;
try {
  electronExe = require('electron'); // Node から読むと実行ファイルのパスが返る
} catch {
  console.error('Electron が見つかりません。先に npm install を実行してください。');
  process.exit(1);
}

if (!remove && !fs.existsSync(path.join(root, 'dist', 'index.html'))) {
  console.error('ビルド結果がありません。npm run shortcut で実行してください（ビルドしてから作成します）。');
  process.exit(1);
}

// パスに日本語や空白があっても崩れないよう、値は環境変数で PowerShell に渡す。
const script = `
$ErrorActionPreference = 'Stop'
$dirs = @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))
foreach ($d in $dirs) {
  $lnk = Join-Path $d ($env:RL_NAME + '.lnk')
  if ($env:RL_REMOVE -eq '1') {
    if (Test-Path -LiteralPath $lnk) { Remove-Item -LiteralPath $lnk; Write-Output ('削除: ' + $lnk) }
    continue
  }
  $s = (New-Object -ComObject WScript.Shell).CreateShortcut($lnk)
  $s.TargetPath = $env:RL_EXE
  $s.Arguments = '"' + $env:RL_ROOT + '"'
  $s.WorkingDirectory = $env:RL_ROOT
  $s.IconLocation = $env:RL_ICON + ',0'
  $s.Description = '読んだ本と読書時間の記録'
  $s.Save()
  Write-Output ('作成: ' + $lnk)
}
`;

try {
  const out = execFileSync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command',
      // 出力を UTF-8 にして日本語のパスを文字化けさせない
      `[Console]::OutputEncoding = [Text.Encoding]::UTF8; ${script}`],
    {
      encoding: 'utf8',
      env: {
        ...process.env,
        RL_NAME: NAME,
        RL_EXE: electronExe,
        RL_ROOT: root,
        RL_ICON: path.join(root, 'build', 'icon.ico'),
        RL_REMOVE: remove ? '1' : '0',
      },
    },
  );
  process.stdout.write(out);
  if (!remove) console.log('デスクトップかスタートメニューの「読書記録」から起動できます。');
} catch (e) {
  console.error('ショートカットを作れませんでした。');
  console.error(e.stderr || e.message);
  process.exit(1);
}
