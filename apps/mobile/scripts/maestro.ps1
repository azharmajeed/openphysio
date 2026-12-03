# Runs Maestro (installed under %USERPROFILE%\maestro-cli, JDK 17) against the emulator only.
# usage: maestro.ps1 [-Env THEME=dark] [-Flows welcome-plan.yaml,...]   (default: THEME=light, every flow in .maestro/)
param([string]$Env = "THEME=light", [string[]]$Flows)
$env:ANDROID_ADB_SERVER_PORT = "5038"  # our private adb server, never the default 5037 (phone)
$env:JAVA_HOME = "$env:LOCALAPPDATA\Programs\jdk-17"
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
$mobile = Split-Path $PSScriptRoot -Parent
$shots = "$mobile\.maestro\screenshots"
New-Item -ItemType Directory -Force $shots | Out-Null
$Flows = @($Flows | ForEach-Object { $_ -split "," })  # -File passes a comma list as one string
if (-not $Flows[0]) { $Flows = Get-ChildItem "$mobile\.maestro\*.yaml" | ForEach-Object Name }
Set-Location "$mobile\.maestro"
$extra = if ($Env) { @("-e", $Env) } else { @() }
$maestro = "$env:USERPROFILE\maestro-cli\maestro\bin\maestro.bat"
$fail = 0
foreach ($f in $Flows) {
  foreach ($try in 1, 2, 3) {  # Maestro sometimes exits silently (typing, swipes, taps after a long list): two retries
    & $maestro --device emulator-5554 test --test-output-dir "$shots\run" @extra $f
    if ($LASTEXITCODE -eq 0) { break }
    if ($try -eq 3) { $fail++ }
  }
}
exit $fail
