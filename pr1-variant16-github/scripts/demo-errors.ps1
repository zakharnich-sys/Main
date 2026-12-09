param()
$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
    $PSNativeCommandUseErrorActionPreference = $true
    node src/cli.mjs --help
    node src/cli.mjs --vfs "$PWD/examples/minimal" --script "$PWD/demos/stage-2.vsh"
    $PSNativeCommandUseErrorActionPreference = $false
    node src/cli.mjs --unknown
    if ($LASTEXITCODE -ne 1) { throw 'Expected an invalid option error' }
    node src/cli.mjs --vfs examples/minimal --script demos/absent.vsh
    if ($LASTEXITCODE -ne 1) { throw 'Expected a missing script error' }
} finally {
    Pop-Location
}
