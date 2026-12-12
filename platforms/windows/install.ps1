# Install to the current user's profile. No elevation or startup task.
$ErrorActionPreference='Stop'
$root=Join-Path $env:LOCALAPPDATA 'FourSeasonsTrain'
$dest=Join-Path $root 'app'
$exe=Join-Path $dest 'FourSeasonsTrain.exe'
$source=Join-Path $PSScriptRoot 'FourSeasonsTrain.exe'
if (!(Test-Path -LiteralPath $source -PathType Leaf)) {throw 'Extract the complete Windows archive before installing.'}
$files=@('FourSeasonsTrain.exe','FourSeasonsTrain.exe.config','Microsoft.Web.WebView2.Core.dll',
         'Microsoft.Web.WebView2.Wpf.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll',
         'runtimes/win-x64/native/WebView2Loader.dll','WebView2-LICENSE.txt','WebView2-NOTICE.txt','LICENSE','README.md')
foreach($file in $files){
    if (!(Test-Path -LiteralPath (Join-Path $PSScriptRoot $file) -PathType Leaf)) {throw "Missing $file"}
}
if(Test-Path -LiteralPath $dest){
    if ((Get-Item -LiteralPath $dest -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) {throw "Not an application folder: $dest"}
    if((Get-ChildItem -LiteralPath $dest -Force) -and !(Test-Path -LiteralPath $exe)){throw "Destination already in use: $dest"}
}
if (Get-Process -Name FourSeasonsTrain -ErrorAction SilentlyContinue) {throw 'Quit Four Seasons Train before installing.'}
$null=New-Item -ItemType Directory -Path $dest -Force
foreach($file in $files) {
    $src=Join-Path $PSScriptRoot $file
    $to=Join-Path $dest $file
    $null=New-Item -ItemType Directory -Path (Split-Path -Parent $to) -Force
    if ($src -ne $to) {Copy-Item -LiteralPath $src -Destination $to}
    if ((Get-FileHash -LiteralPath $src).Hash -ne (Get-FileHash -LiteralPath $to).Hash) {throw "Copy mismatch: $file"}
}
# A v1.2 or earlier local installation does not support the windowless control mode.
$receipt=@{protocol=1;sha256=(Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash}
[IO.File]::WriteAllText((Join-Path $dest 'overlay.json'),($receipt|ConvertTo-Json -Compress))
$programs=[Environment]::GetFolderPath('Programs')
$shortcut=Join-Path $programs 'Four Seasons Train - Codex.lnk'
$shell=New-Object -ComObject WScript.Shell
$link=$shell.CreateShortcut($shortcut)
if ($link.TargetPath -and $link.TargetPath -ne $exe) { throw 'This shortcut is already in use.' }
$link.TargetPath=$exe
$link.WorkingDirectory=$dest
$link.Description='Four Seasons Train for Codex'
$link.IconLocation=$exe+',0'
$link.Save()
Write-Output "Installed $exe"
