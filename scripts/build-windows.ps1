# Run from Windows x64 with a .NET SDK and the .NET Framework 4.8 targeting pack.
$ErrorActionPreference='Stop'
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
  node build.mjs --windows
  if ($LASTEXITCODE -ne 0) {throw 'Scene build failed'}
  $project='platforms/windows/FourSeasonsTrain.csproj'
  dotnet restore $project --locked-mode --source https://api.nuget.org/v3/index.json
  if ($LASTEXITCODE -ne 0) {throw 'WebView2 restore failed'}
  dotnet build $project --configuration Release --no-restore --nologo
  if ($LASTEXITCODE -ne 0) {throw 'Windows build failed'}
  Copy-Item -LiteralPath 'platforms/windows/install.ps1' -Destination 'out/windows/install.ps1'
  Copy-Item -LiteralPath 'docs/WINDOWS.md' -Destination 'out/windows/README.md'
  Write-Output (Resolve-Path -LiteralPath 'out/windows/FourSeasonsTrain.exe').Path
} finally {
  Pop-Location
}
