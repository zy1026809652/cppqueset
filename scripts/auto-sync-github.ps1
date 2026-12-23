# CppQuest -> GitHub auto sync (Windows Task Scheduler friendly)
# Detects local changes, creates a commit, and pushes to origin/<branch>.
# Silent when no origin remote is configured or nothing changed.
# All messages are ASCII to avoid PowerShell 5.1 encoding issues.

param(
  [string]$RepoDir = (Split-Path -Parent $PSScriptRoot),
  [string]$Branch = 'main',
  [int]$Retries = 3
)

# Keep Continue: PowerShell 5.1 turns native git stderr into a terminating
# error under Stop, which would abort sync on harmless progress output.
$ErrorActionPreference = 'Continue'
$gitDir = Join-Path $RepoDir '.git'
$logFile = Join-Path $gitDir 'auto-sync.log'
$lockFile = Join-Path $gitDir 'auto-sync.lock'

function Write-Log([string]$msg) {
  $line = ('[{0}] {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $msg)
  try { Add-Content -Path $logFile -Value $line -Encoding UTF8 } catch { }
}

function Resolve-Git {
  $cmd = Get-Command git -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $candidates = @(
    'C:\Program Files\Git\cmd\git.exe',
    "$env:LOCALAPPDATA\Programs\Git\cmd\git.exe",
    "$env:USERPROFILE\.workbuddy\binaries\PortableGit\versions\1.3.0\cmd\git.exe"
  )
  $wbRoot = 'C:\Program Files\WorkBuddy\versions'
  if (Test-Path $wbRoot) {
    $found = Get-ChildItem -Path $wbRoot -Filter git.exe -Recurse -ErrorAction SilentlyContinue |
      Where-Object { $_.FullName -match 'PortableGit[\\/](cmd|mingw64[\\/]bin)[\\/]git\.exe$' } |
      Select-Object -First 1
    if ($found) { $candidates = @($found.FullName) + $candidates }
  }
  foreach ($c in $candidates) { if (Test-Path $c) { return $c } }
  return $null
}

function Invoke-Sync([string]$gitBin) {
  if (-not $gitBin) { Write-Log 'error: git.exe not found'; return 1 }
  if (-not (Test-Path $gitDir)) { return 0 }
  if (Test-Path (Join-Path $gitDir 'index.lock')) {
    Write-Log 'skip: another git process holds index.lock'
    return 0
  }
  $remotes = @(& $gitBin -C $RepoDir remote 2>$null)
  if ($remotes -notcontains 'origin') {
    return 0
  }
  $status = @(& $gitBin -C $RepoDir status --porcelain 2>$null)
  if ($status.Count -eq 0) { return 0 }

  & $gitBin -C $RepoDir add -A 2>$null
  $staged = @(& $gitBin -C $RepoDir diff --cached --name-only 2>$null)
  if ($staged.Count -eq 0) { return 0 }

  $stamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
  $msg = ('auto: sync {0} ({1} files)' -f $stamp, $staged.Count)
  & $gitBin -C $RepoDir commit -q -m $msg 2>$null
  if ($LASTEXITCODE -ne 0) {
    Write-Log 'warn: commit failed (check git user.name / user.email)'
    return 1
  }

  for ($i = 1; $i -le $Retries; $i++) {
    $pullOut = (& $gitBin -C $RepoDir pull --rebase --autostash origin $Branch 2>&1 | Out-String).Trim()
    if ($LASTEXITCODE -ne 0) {
      & $gitBin -C $RepoDir rebase --abort 2>$null
      Write-Log ('warn: pull --rebase failed: ' + (($pullOut -split "`n" | Select-Object -Last 1).Trim()))
    }
    $pushOut = (& $gitBin -C $RepoDir push origin $Branch 2>&1 | Out-String).Trim()
    if ($LASTEXITCODE -eq 0) {
      Write-Log ('pushed: {0} ({1} files)' -f $stamp, $staged.Count)
      return 0
    }
    $reason = ($pushOut -split "`n" | Select-Object -Last 1).Trim()
    Write-Log ('warn: push attempt {0}/{1} failed: {2}' -f $i, $Retries, $reason)
    if ($i -lt $Retries) { Start-Sleep -Seconds (3 * $i) }
  }
  Write-Log 'error: push failed; local commit kept for next run'
  return 1
}

$code = 0
try {
  if (Test-Path $lockFile) { exit 0 }
  Set-Content -Path $lockFile -Value $PID -Encoding ASCII
  $keyFile = Join-Path $env:USERPROFILE '.ssh\cppquest_github'
  if (Test-Path $keyFile) {
    $env:GIT_SSH_COMMAND = ('ssh -i "' + $keyFile + '" -o StrictHostKeyChecking=accept-new -o BatchMode=yes')
  }
  $gitBin = Resolve-Git
  $code = Invoke-Sync $gitBin
} catch {
  Write-Log ('exception: ' + $_.Exception.Message)
  $code = 1
} finally {
  if (Test-Path $lockFile) { Remove-Item $lockFile -Force -ErrorAction SilentlyContinue }
  if (Test-Path $logFile) {
    $lines = @(Get-Content $logFile -ErrorAction SilentlyContinue)
    if ($lines.Count -gt 200) { $lines[-199..-1] | Set-Content $logFile -Encoding UTF8 }
  }
}
exit $code
