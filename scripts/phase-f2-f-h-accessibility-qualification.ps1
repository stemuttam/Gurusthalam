
[CmdletBinding()]
param()

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

function Invoke-QualificationStep {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [string]$Name,

        [Parameter(Mandatory)]
        [scriptblock]$Command
    )

    Write-Host ''
    Write-Host ('=' * 78) -ForegroundColor DarkGray
    Write-Host "F2-F-H | $Name" -ForegroundColor Cyan
    Write-Host ('=' * 78) -ForegroundColor DarkGray

    & $Command

    $exitCode = $LASTEXITCODE

    if ($null -ne $exitCode -and $exitCode -ne 0) {
        throw "Qualification step '$Name' failed with exit code $exitCode."
    }

    Write-Host "PASS: $Name" -ForegroundColor Green
}

$gitRootOutput = & git rev-parse --show-toplevel 2>$null

if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($gitRootOutput)) {
    throw 'Run this script from inside the Gurusthalam Git repository.'
}

$repositoryRoot = $gitRootOutput.Trim()
Push-Location $repositoryRoot

$transcriptStarted = $false
$qualificationFailed = $false
$timestamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$evidenceDirectory = Join-Path $repositoryRoot 'tmp'
$evidencePath = Join-Path $evidenceDirectory "f2-f-h-accessibility-qualification-$timestamp.log"

try {
    if (-not (Test-Path -LiteralPath $evidenceDirectory)) {
        New-Item -ItemType Directory -Path $evidenceDirectory -Force |
            Out-Null
    }

    Start-Transcript -Path $evidencePath -Force | Out-Null
    $transcriptStarted = $true

    Write-Host 'GURUSTHALAM — F2-F-H FINAL ACCESSIBILITY QUALIFICATION' -ForegroundColor Cyan
    Write-Host "Repository: $repositoryRoot"
    Write-Host "Started:    $(Get-Date -Format o)"
    Write-Host "Evidence:   $evidencePath"

    Invoke-QualificationStep -Name 'Fresh uncached UI regression tests' -Command {
        & pnpm exec nx test @gurusthalam/ui --skip-nx-cache
    }

    Invoke-QualificationStep -Name 'Fresh uncached UI typecheck' -Command {
        & pnpm exec nx typecheck @gurusthalam/ui --skip-nx-cache
    }

    Invoke-QualificationStep -Name 'Fresh uncached UI lint' -Command {
        & pnpm exec nx lint @gurusthalam/ui --skip-nx-cache
    }

    Invoke-QualificationStep -Name 'Fresh uncached UI build' -Command {
        & pnpm exec nx build @gurusthalam/ui --skip-nx-cache
    }

    Invoke-QualificationStep -Name 'Prettier formatting verification' -Command {
        & pnpm exec prettier --check `
            libs/ui/src `
            libs/design-system/src `
            libs/ui/docs/accessibility/F2-F-H-final-accessibility-qualification.md
    }

    Invoke-QualificationStep -Name 'Unstaged Git whitespace verification' -Command {
        & git diff --check
    }

    Invoke-QualificationStep -Name 'Staged Git whitespace verification' -Command {
        & git diff --cached --check
    }

    Write-Host ''
    Write-Host ('=' * 78) -ForegroundColor DarkGray
    Write-Host 'F2-F-H AUTOMATED QUALIFICATION: PASSED' -ForegroundColor Green
    Write-Host ('=' * 78) -ForegroundColor DarkGray

    Write-Host "Commit under test:"
    & git rev-parse HEAD

    if ($LASTEXITCODE -ne 0) {
        throw 'Unable to read the current Git commit.'
    }

    Write-Host ''
    Write-Host 'Working-tree status (inspection only):'
    & git status --short

    if ($LASTEXITCODE -ne 0) {
        throw 'Unable to inspect Git working-tree status.'
    }

    Write-Host ''
    Write-Host 'The script does not stage, commit, push, or modify source files.'
    Write-Host "Transcript: $evidencePath"
}
catch {
    $qualificationFailed = $true
    Write-Host ''
    Write-Host 'F2-F-H AUTOMATED QUALIFICATION: FAILED' -ForegroundColor Red
    Write-Host $_.Exception.Message -ForegroundColor Red
}
finally {
    if ($transcriptStarted) {
        Stop-Transcript | Out-Null
    }

    Pop-Location
}

if ($qualificationFailed) {
    exit 1
}

exit 0
