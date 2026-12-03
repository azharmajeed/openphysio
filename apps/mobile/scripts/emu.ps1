# Emulator + Metro in one step, so UI tasks and `pnpm e2e` start from a known state.
#   pwsh/powershell -File scripts\emu.ps1          start or attach, serve the dev client, wait for the bundle
#   ... -Clean                                      also clear Metro's transform cache (cold start)
#   ... -Stop                                       stop Metro and our adb server; the emulator only if this script started it
# EMULATOR ONLY: private adb server on 5038 and `-e`, so the phone and other sessions' adb are never touched.
param([switch]$Stop, [switch]$Clean, [int]$MetroPort = 8082, [int]$TimeoutSec = 900)
$ErrorActionPreference = "Stop"
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { "$env:LOCALAPPDATA\Android\Sdk" }
$adb = "$sdk\platform-tools\adb.exe"
$env:ANDROID_ADB_SERVER_PORT = "5038"
$mobile = Split-Path $PSScriptRoot -Parent
$log = "$env:TEMP\openphysio-metro.log"
$marker = "$env:TEMP\openphysio-emu-started"

function Stop-Metro {
  Get-NetTCPConnection -LocalPort $MetroPort -State Listen -ErrorAction SilentlyContinue |
    ForEach-Object { taskkill /PID $_.OwningProcess /F /T | Out-Null }
}

if ($Stop) {
  Stop-Metro
  if (Test-Path $marker) { & $adb -e emu kill | Out-Null; Remove-Item $marker }
  & $adb kill-server
  return
}

& $adb start-server | Out-Null
if (-not (& $adb devices | Select-String "emulator-\d+\s+device")) {
  Start-Process "$sdk\emulator\emulator.exe" -ArgumentList "-avd", "openphysio_pixel", "-no-snapshot-save", "-no-audio" -WindowStyle Minimized
  New-Item $marker -Force | Out-Null
  & $adb -e wait-for-device
}
while ((& $adb -e shell getprop sys.boot_completed).Trim() -ne "1") { Start-Sleep 2 }

# A stale Metro (often another worktree's) answers on the port but serves the wrong bundle.
Stop-Metro
$t0 = Get-Date
Remove-Item $log -ErrorAction SilentlyContinue
$cmdArgs = "/c npx expo start --dev-client --port $MetroPort" + $(if ($Clean) { " -c" } else { "" }) + " > `"$log`" 2>&1"
$env:CI = "1"; $env:EXPO_NO_TELEMETRY = "1"
Start-Process cmd -ArgumentList $cmdArgs -WorkingDirectory $mobile -WindowStyle Hidden
function Wait-Log($pattern) {
  while (-not ((Test-Path $log) -and (Select-String -Path $log -Pattern $pattern -Quiet))) {
    if (((Get-Date) - $t0).TotalSeconds -gt $TimeoutSec) { throw "timeout waiting for '$pattern', see $log" }
    Start-Sleep 2
  }
}
Wait-Log "Waiting on http"

# 10.0.2.2 is the host as seen from the emulator; adb reverse is not used because Maestro drops it on every launchApp.
# The first connection sometimes fails (emulator network warming up), so open the dev client up to 3 times.
foreach ($try in 1..3) {
  & $adb -e shell am force-stop com.openphysio.app
  & $adb -e shell am start -a android.intent.action.VIEW -d "openphysio://expo-development-client/?url=http%3A%2F%2F10.0.2.2%3A$MetroPort" com.openphysio.app | Out-Null
  $until = (Get-Date).AddSeconds(150)
  while ((Get-Date) -lt $until -and -not (Select-String -Path $log -Pattern "Bundled" -Quiet)) { Start-Sleep 2 }
  if (Select-String -Path $log -Pattern "Bundled" -Quiet) { break }
  if ($try -eq 3) { throw "dev client never loaded the bundle, see $log" }
}
Start-Sleep 5  # first render after the bundle is parsed
"first screen after {0:N0}s (Metro log: {1})" -f ((Get-Date) - $t0).TotalSeconds, $log
