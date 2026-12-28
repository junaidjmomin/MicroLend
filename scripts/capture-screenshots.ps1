param(
    [string]$Chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$private = Join-Path (Split-Path -Parent $repo) 'MicroLend-private-notes'
$profile = Join-Path $private ('chrome-preview-' + [guid]::NewGuid().ToString('N'))
$output = Join-Path $repo 'docs\screenshots'
if (-not (Test-Path -LiteralPath $Chrome)) { throw "Chrome not found: $Chrome" }
$response = Invoke-WebRequest 'http://localhost:3000' -UseBasicParsing
if ($response.StatusCode -ne 200 -or $response.Content -notmatch 'MICROLEND') {
    throw 'Start the MicroLend frontend on localhost:3000 before capturing screenshots.'
}
New-Item -ItemType Directory -Path $profile, $output -Force | Out-Null

$captures = @(
    @{ Name = 'home-desktop.png'; Route = '/'; Size = '1440,1000' },
    @{ Name = 'request-disconnected.png'; Route = '/borrow/request'; Size = '1440,1000' },
    @{ Name = 'home-mobile.png'; Route = '/'; Size = '390,844' }
)
foreach ($capture in $captures) {
    $target = Join-Path $output $capture.Name
    $arguments = @(
        '--headless=new', '--disable-gpu', '--no-first-run',
        '--no-default-browser-check', '--disable-background-networking',
        '--disable-extensions', '--hide-scrollbars', '--mute-audio',
        "--user-data-dir=`"$profile`"", "--window-size=$($capture.Size)",
        '--virtual-time-budget=8000', "--screenshot=`"$target`"",
        "http://localhost:3000$($capture.Route)"
    )
    $process = Start-Process -FilePath $Chrome -ArgumentList $arguments -WindowStyle Hidden -PassThru
    if (-not $process.WaitForExit(60000)) {
        Stop-Process -Id $process.Id -ErrorAction SilentlyContinue
        throw "Chrome timed out capturing $($capture.Name)"
    }
    if ($process.ExitCode -ne 0 -or -not (Test-Path -LiteralPath $target)) {
        throw "Capture failed: $($capture.Name)"
    }
    Write-Output "Captured $($capture.Name)"
}
