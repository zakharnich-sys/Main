param()
$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
    $PSNativeCommandUseErrorActionPreference = $true
    node src/cli.mjs --help
    foreach ($fixture in @('minimal', 'flat', 'deep')) {
        node src/cli.mjs --vfs "$PWD/examples/$fixture" --script "$PWD/demos/stage-3.vsh"
    }
    $PSNativeCommandUseErrorActionPreference = $false
    node src/cli.mjs --vfs examples/missing --script demos/stage-3.vsh
    if ($LASTEXITCODE -ne 1) { throw 'Expected a missing VFS error' }
    node src/cli.mjs --vfs examples/minimal/sample.txt
    if ($LASTEXITCODE -ne 1) { throw 'Expected an invalid VFS error' }
} finally {
    Pop-Location
}
