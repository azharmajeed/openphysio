# pnpm --filter @openphysio/mobile e2e
# Starts or attaches to the emulator and Metro (scripts/emu.ps1), then runs every Maestro flow in light and
# the first-launch flows again in dark. Screenshots: .maestro/screenshots/run/<timestamp>/**/takeScreenshot.
# Leaves Metro and the emulator running for the next run; scripts/emu.ps1 -Stop ends them.
$ErrorActionPreference = "Stop"
& "$PSScriptRoot\emu.ps1"
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { "$env:LOCALAPPDATA\Android\Sdk" }
$env:ANDROID_ADB_SERVER_PORT = "5038"
$fail = 0
& "$PSScriptRoot\maestro.ps1"; $fail += $LASTEXITCODE
& "$sdk\platform-tools\adb.exe" -e shell cmd uimode night yes
& "$PSScriptRoot\maestro.ps1" -Env THEME=dark -Flows welcome-plan.yaml,welcome-explore.yaml,profile.yaml,short-check-skip.yaml,short-check-yes.yaml,onboarding-stop.yaml,onboarding-clean.yaml; $fail += $LASTEXITCODE
& "$sdk\platform-tools\adb.exe" -e shell cmd uimode night no
exit $fail
