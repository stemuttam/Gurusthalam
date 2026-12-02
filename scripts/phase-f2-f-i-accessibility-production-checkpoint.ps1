
[CmdletBinding()]
param(
    [Parameter()]
    [ValidateNotNullOrEmpty()]
    [string]$ExpectedCommit = '1914e48b7acdc3257ff2332b4b59c1d6b0eabf6b',

    [Parameter()]
    [ValidateNotNullOrEmpty()]
    [string]$ExpectedBranch = 'main'
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

# ---------------------------------------------------------------------------
# F2-F-I — Accessibility Production Checkpoint
#
# Purpose:
#   Verify the previously completed F2-F-H automated qualification baseline,
#   its exact Git commit, remote branch alignment, committed file manifest,
#   qualification transcript, and tracked working-tree cleanliness.
#
# Safety:
#   - Does not modify application source files.
#   - Does not stage, commit, or push changes.
#   - Does not delete or modify untracked files.
#   - Does not claim browser or screen-reader qualification.
# ---------------------------------------------------------------------------

$script:FailureCount = 0
$script:PassCount = 0

# ---------------------------------------------------------------------------
# Helper: execute Git and capture output safely.
# ---------------------------------------------------------------------------

function Invoke-GitCapture {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [string[]]$Arguments
    )

    $output = @(& git @Arguments 2>&1)
    $exitCode = $LASTEXITCODE

    $outputText = (
        $output |
            ForEach-Object { $_.ToString() }
    ) -join [Environment]::NewLine

    if ($exitCode -ne 0) {
        throw (
            "Git command failed (exit code $exitCode): git " +
            ($Arguments -join ' ') +
            [Environment]::NewLine +
            $outputText
        )
    }

    return $outputText.Trim()
}

# ---------------------------------------------------------------------------
# Helper: execute one checkpoint assertion.
# ---------------------------------------------------------------------------

function Invoke-CheckpointAssertion {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [string]$Name,

        [Parameter(Mandatory)]
        [scriptblock]$Check
    )

    Write-Host ''
    Write-Host "CHECK: $Name" -ForegroundColor Cyan

    try {
        & $Check

        $script:PassCount++

        Write-Host "PASS: $Name" -ForegroundColor Green
    }
    catch {
        $script:FailureCount++

        Write-Host "FAIL: $Name" -ForegroundColor Red
        Write-Host $_.Exception.Message -ForegroundColor Red
    }
}

# ---------------------------------------------------------------------------
# Resolve repository root.
# ---------------------------------------------------------------------------

$originalLocation = Get-Location
$transcriptStarted = $false
$repositoryRoot = $null
$transcriptPath = $null

try {
    $repositoryRoot = Invoke-GitCapture -Arguments @(
        'rev-parse',
        '--show-toplevel'
    )

    if ([string]::IsNullOrWhiteSpace($repositoryRoot)) {
        throw 'Git did not return a repository root.'
    }

    Set-Location -LiteralPath $repositoryRoot

    # -----------------------------------------------------------------------
    # Create a local qualification transcript.
    # The tmp directory is intentionally not committed.
    # -----------------------------------------------------------------------

    $tmpDirectory = Join-Path $repositoryRoot 'tmp'

    if (-not (Test-Path -LiteralPath $tmpDirectory -PathType Container)) {
        New-Item -ItemType Directory -Path $tmpDirectory -Force |
            Out-Null
    }

    $timestamp = Get-Date -Format 'yyyyMMdd-HHmmss'

    $transcriptPath = Join-Path `
        $tmpDirectory `
        "f2-f-i-accessibility-production-checkpoint-$timestamp.log"

    Start-Transcript -Path $transcriptPath -Force |
        Out-Null

    $transcriptStarted = $true

    Write-Host '============================================================'
    Write-Host 'GURUSTHALAM — F2-F-I ACCESSIBILITY PRODUCTION CHECKPOINT'
    Write-Host '============================================================'
    Write-Host "Repository:      $repositoryRoot"
    Write-Host "Expected branch: $ExpectedBranch"
    Write-Host "Expected commit: $ExpectedCommit"
    Write-Host "Transcript:      $transcriptPath"
    Write-Host "Started:         $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss zzz')"
    Write-Host '============================================================'

    # -----------------------------------------------------------------------
    # 1. Verify the current branch.
    # -----------------------------------------------------------------------

    Invoke-CheckpointAssertion `
        -Name 'Current branch verification' `
        -Check {
            $branch = Invoke-GitCapture -Arguments @(
                'branch',
                '--show-current'
            )

            if ($branch -ne $ExpectedBranch) {
                throw "Expected branch '$ExpectedBranch'; found '$branch'."
            }

            Write-Host "Current branch: $branch"
        }

    # -----------------------------------------------------------------------
    # 2. Verify the exact F2-F-H baseline commit.
    # -----------------------------------------------------------------------

    Invoke-CheckpointAssertion `
        -Name 'F2-F-H baseline commit verification' `
        -Check {
            $head = Invoke-GitCapture -Arguments @(
                'rev-parse',
                'HEAD'
            )

            if ($head -ne $ExpectedCommit) {
                throw (
                    "Expected HEAD '$ExpectedCommit'; found '$head'. " +
                    'The F2-F-H baseline is not the current HEAD.'
                )
            }

            Write-Host "HEAD: $head"
        }

    # -----------------------------------------------------------------------
    # 3. Verify the commit subject.
    # -----------------------------------------------------------------------

    Invoke-CheckpointAssertion `
        -Name 'F2-F-H commit message verification' `
        -Check {
            $subject = Invoke-GitCapture -Arguments @(
                'show',
                '-s',
                '--format=%s',
                'HEAD'
            )

            $expectedSubject = 'test(ui): complete F2-F-H accessibility qualification'

            if ($subject -ne $expectedSubject) {
                throw (
                    "Unexpected commit subject. Expected '$expectedSubject'; " +
                    "found '$subject'."
                )
            }

            Write-Host "Commit subject: $subject"
        }

    # -----------------------------------------------------------------------
    # 4. Verify the exact committed file manifest.
    # -----------------------------------------------------------------------

    Invoke-CheckpointAssertion `
        -Name 'Exact F2-F-H checkpoint file manifest verification' `
        -Check {
            $expectedFiles = @(
                'libs/design-system/src/components/components.css'
                'libs/design-system/src/components/interactions.css'
                'libs/design-system/src/components/popover.css'
                'libs/ui/docs/accessibility/F2-F-H-final-accessibility-qualification.md'
                'scripts/phase-f2-f-h-accessibility-qualification.ps1'
            ) | Sort-Object

            # IMPORTANT:
            # Invoke-GitCapture is defined in this script. Keep this call
            # inside the script rather than executing it as a standalone
            # command in another PowerShell session.

            $commitFileOutput = Invoke-GitCapture -Arguments @(
                'diff-tree',
                '--no-commit-id',
                '--name-only',
                '-r',
                'HEAD'
            )

            $actualFiles = @(
                $commitFileOutput -split '\r?\n' |
                    Where-Object {
                        -not [string]::IsNullOrWhiteSpace($_)
                    } |
                    Sort-Object
            )

            $difference = @(
                Compare-Object `
                    -ReferenceObject $expectedFiles `
                    -DifferenceObject $actualFiles
            )

            if ($difference.Count -gt 0) {
                $expectedDisplay = $expectedFiles -join [Environment]::NewLine
                $actualDisplay = $actualFiles -join [Environment]::NewLine

                throw (
                    "The committed file manifest does not match the expected " +
                    "five files.`nEXPECTED:`n$expectedDisplay`nACTUAL:`n$actualDisplay"
                )
            }

            Write-Host 'Verified committed files:'

            foreach ($file in $actualFiles) {
                Write-Host "  $file"
            }
        }

    # -----------------------------------------------------------------------
    # 5. Verify local origin/main alignment.
    # -----------------------------------------------------------------------

    Invoke-CheckpointAssertion `
        -Name 'Local origin/main reference verification' `
        -Check {
            $remoteTrackingCommit = Invoke-GitCapture -Arguments @(
                'rev-parse',
                'refs/remotes/origin/main'
            )

            if ($remoteTrackingCommit -ne $ExpectedCommit) {
                throw (
                    "Local origin/main points to '$remoteTrackingCommit', " +
                    "not expected commit '$ExpectedCommit'."
                )
            }

            Write-Host "origin/main: $remoteTrackingCommit"
        }

    # -----------------------------------------------------------------------
    # 6. Verify the live remote main branch.
    # -----------------------------------------------------------------------

    Invoke-CheckpointAssertion `
        -Name 'Live GitHub origin/main verification' `
        -Check {
            $remoteOutput = Invoke-GitCapture -Arguments @(
                'ls-remote',
                '--heads',
                'origin',
                "refs/heads/$ExpectedBranch"
            )

            if ([string]::IsNullOrWhiteSpace($remoteOutput)) {
                throw "The remote branch origin/$ExpectedBranch was not found."
            }

            $remoteParts = $remoteOutput -split '\s+'

            if ($remoteParts.Count -lt 2) {
                throw "Unexpected git ls-remote output: $remoteOutput"
            }

            $remoteCommit = $remoteParts[0]
            $remoteRef = $remoteParts[1]

            if ($remoteRef -ne "refs/heads/$ExpectedBranch") {
                throw "Unexpected remote reference: $remoteRef"
            }

            if ($remoteCommit -ne $ExpectedCommit) {
                throw (
                    "GitHub origin/$ExpectedBranch points to '$remoteCommit'; " +
                    "expected '$ExpectedCommit'."
                )
            }

            Write-Host "Live origin/${ExpectedBranch}: $remoteCommit"
        }

    # -----------------------------------------------------------------------
    # 7. Verify the latest F2-F-H automated qualification transcript.
    # -----------------------------------------------------------------------

    Invoke-CheckpointAssertion `
        -Name 'F2-F-H automated qualification transcript verification' `
        -Check {
            $qualificationDirectory = Join-Path `
                $repositoryRoot `
                'tmp'

            $qualificationLogs = @(
                Get-ChildItem `
                    -LiteralPath $qualificationDirectory `
                    -File `
                    -Filter 'f2-f-h-accessibility-qualification-*.log' |
                    Sort-Object -Property LastWriteTime -Descending
            )

            if ($qualificationLogs.Count -eq 0) {
                throw (
                    'No F2-F-H qualification transcript was found in the tmp ' +
                    'directory. Restore the original qualification log before ' +
                    'running this checkpoint. Do not create a fabricated log.'
                )
            }

            $qualificationLog = $qualificationLogs[0]

            $logContent = Get-Content `
                -LiteralPath $qualificationLog.FullName `
                -Raw

            if ([string]::IsNullOrWhiteSpace($logContent)) {
                throw "The F2-F-H transcript is empty: $($qualificationLog.FullName)"
            }

            $requiredMarkers = @(
                'PASS: Fresh uncached UI regression tests'
                'PASS: Fresh uncached UI typecheck'
                'PASS: Fresh uncached UI lint'
                'PASS: Fresh uncached UI build'
                'PASS: Prettier formatting verification'
                'PASS: Unstaged Git whitespace verification'
                'PASS: Staged Git whitespace verification'
                'F2-F-H AUTOMATED QUALIFICATION: PASSED'
            )

            $missingMarkers = @(
                foreach ($marker in $requiredMarkers) {
                    if (-not $logContent.Contains($marker)) {
                        $marker
                    }
                }
            )

            if ($missingMarkers.Count -gt 0) {
                throw (
                    "The F2-F-H transcript is missing required evidence markers:`n" +
                    ($missingMarkers -join [Environment]::NewLine)
                )
            }

            Write-Host "Verified transcript: $($qualificationLog.FullName)"
            Write-Host "Transcript last modified: $($qualificationLog.LastWriteTime)"
            Write-Host 'All required F2-F-H automated qualification markers were found.'
        }

    # -----------------------------------------------------------------------
    # 8. Verify tracked working-tree cleanliness.
    # -----------------------------------------------------------------------

    Invoke-CheckpointAssertion `
        -Name 'Tracked working-tree cleanliness verification' `
        -Check {
            $trackedStatus = Invoke-GitCapture -Arguments @(
                'status',
                '--porcelain',
                '--untracked-files=no'
            )

            if (-not [string]::IsNullOrWhiteSpace($trackedStatus)) {
                throw (
                    "Tracked files have staged or unstaged changes:`n" +
                    $trackedStatus
                )
            }

            Write-Host 'No staged or unstaged tracked-file changes detected.'
        }

    # -----------------------------------------------------------------------
    # 9. Report untracked files without changing them.
    # -----------------------------------------------------------------------

    Write-Host ''
    Write-Host 'UNTRACKED FILE REPORT' -ForegroundColor Cyan

    $untrackedOutput = Invoke-GitCapture -Arguments @(
        'ls-files',
        '--others',
        '--exclude-standard'
    )

    if ([string]::IsNullOrWhiteSpace($untrackedOutput)) {
        Write-Host 'No untracked files detected.'
    }
    else {
        Write-Host 'Untracked files are preserved and were not modified:'

        foreach ($file in ($untrackedOutput -split '\r?\n')) {
            if (-not [string]::IsNullOrWhiteSpace($file)) {
                Write-Host "  $file" -ForegroundColor Yellow
            }
        }
    }

    # -----------------------------------------------------------------------
    # 10. Final checkpoint result.
    # -----------------------------------------------------------------------

    Write-Host ''
    Write-Host '============================================================'
    Write-Host 'F2-F-I AUTOMATED CHECKPOINT VERIFICATION SUMMARY'
    Write-Host '============================================================'
    Write-Host "Passed checks: $script:PassCount"
    Write-Host "Failed checks: $script:FailureCount"
    Write-Host "Expected commit: $ExpectedCommit"
    Write-Host "Expected branch: $ExpectedBranch"
    Write-Host '============================================================'

    if ($script:FailureCount -gt 0) {
        Write-Host `
            'F2-F-I AUTOMATED CHECKPOINT VERIFICATION: FAILED' `
            -ForegroundColor Red

        throw (
            "The checkpoint has $script:FailureCount failed verification(s). " +
            'Review the failures above before proceeding.'
        )
    }

    Write-Host `
        'F2-F-I AUTOMATED CHECKPOINT VERIFICATION: PASSED' `
        -ForegroundColor Green

    Write-Host ''
    Write-Host 'IMPORTANT QUALIFICATION LIMITATIONS:' -ForegroundColor Yellow
    Write-Host '- This script verifies repository and historical qualification evidence.'
    Write-Host '- It does not execute the F2-F-H test suite again.'
    Write-Host '- It does not perform browser-based accessibility testing.'
    Write-Host '- It does not perform NVDA, VoiceOver, or other screen-reader testing.'
    Write-Host '- It does not certify WCAG 2.2 conformance.'
    Write-Host '- Manual accessibility qualification remains a separate requirement.'

    Write-Host ''
    Write-Host "Checkpoint transcript: $transcriptPath"
}
catch {
    Write-Host ''
    Write-Host 'F2-F-I CHECKPOINT EXECUTION ERROR' -ForegroundColor Red
    Write-Host $_.Exception.Message -ForegroundColor Red

    if ($script:FailureCount -eq 0) {
        $script:FailureCount++
    }

    exit 1
}
finally {
    if ($transcriptStarted) {
        try {
            Stop-Transcript | Out-Null
        }
        catch {
            Write-Warning "Could not stop the transcript cleanly: $($_.Exception.Message)"
        }
    }

    Set-Location -LiteralPath $originalLocation
}
