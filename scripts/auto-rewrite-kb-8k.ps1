<#
.SYNOPSIS
  自动逐模块调用本地 AI CLI（默认 gemini，可选 claude / codex），按 docs/KB-8000-SPEC.md
  把全站 18 个模块（131 篇）补写至每篇 ~8000 字「小学零基础完全自学版」。
  自带断点续跑、JSON 完整性与 slug 防丢失校验、失败自动回滚重试、每模块自动质检并推送 GitHub 自动部署。

.USAGE
  cd C:\Users\10268\WorkBuddy\2026-11-20-18-42-32\cpp-quest
  # 1) 推荐先试跑 1 篇验证效果：
  powershell -ExecutionPolicy Bypass -File .\scripts\auto-rewrite-kb-8k.ps1 -OnlyModule "10-stl.json" -OnlySlug "stl-vector"
  # 2) 满意后一口气跑完全部 18 个模块（自动跳过已达标篇目）：
  powershell -ExecutionPolicy Bypass -File .\scripts\auto-rewrite-kb-8k.ps1
  # 3) 如本机用的是 claude 或 codex，可切换 -Cli 参数：
  powershell -ExecutionPolicy Bypass -File .\scripts\auto-rewrite-kb-8k.ps1 -Cli claude
#>
param(
  [string]$OnlyModule = "",
  [string]$OnlySlug = "",
  [int]$MinCharsPerArticle = 7000,
  [ValidateSet("gemini", "claude", "codex")]
  [string]$Cli = "gemini",
  [int]$MaxRetries = 2,
  [switch]$NoPush
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $RepoRoot

$SpecPath = Join-Path $RepoRoot "docs\KB-8000-SPEC.md"
if (-not (Test-Path $SpecPath)) { throw "缺少规范文件: $SpecPath" }
if (-not (Get-Command $Cli -ErrorAction SilentlyContinue)) {
  throw "未找到命令行工具 '$Cli'。请先安装它，或用 -Cli gemini / -Cli claude / -Cli codex 指定你本机已装好的 CLI。"
}
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw "未找到 node，请确认 Node.js 已加入 PATH。"
}

function Get-ArticleLength([string]$FilePath, [string]$Slug) {
  $js = @"
const fs = require('fs');
const d = JSON.parse(fs.readFileSync(process.argv[1], 'utf8'));
const p = (d.points || []).find(x => x.slug === process.argv[2]);
if (!p) { console.log(-1); process.exit(0); }
const exLen = (p.examples || []).reduce((s, e) => s + ((e.q||'').length + (e.a||'').length), 0);
const noteLen = Array.isArray(p.notes)
  ? p.notes.reduce((s, n) => s + (typeof n === 'string' ? n.length : JSON.stringify(n).length), 0)
  : (typeof p.notes === 'string' ? p.notes.length : 0);
const pitLen = Array.isArray(p.pitfalls)
  ? p.pitfalls.reduce((s, x) => s + (typeof x === 'string' ? x.length : JSON.stringify(x).length), 0)
  : (typeof p.pitfalls === 'string' ? p.pitfalls.length : 0);
const total = (p.storyMd||'').length + (p.conceptMd||'').length + (p.codeSample||'').length + pitLen + exLen + noteLen;
console.log(total);
"@
  return [int](node -e $js $FilePath $Slug)
}

function Test-ModuleIntegrity([string]$FilePath, [string[]]$ExpectedSlugs) {
  $expectedJson = ($ExpectedSlugs | ConvertTo-Json -Compress)
  $js = @"
const fs = require('fs');
const d = JSON.parse(fs.readFileSync(process.argv[1], 'utf8'));
const expected = JSON.parse(process.argv[2]);
const actual = (d.points || []).map(x => x.slug);
if (actual.length !== expected.length) {
  console.error('Point count mismatch:', actual.length, 'vs', expected.length);
  process.exit(1);
}
for (const s of expected) {
  if (!actual.includes(s)) {
    console.error('Missing slug:', s);
    process.exit(1);
  }
}
console.log('OK');
"@
  $out = node -e $js $FilePath $expectedJson 2>&1
  return ($LASTEXITCODE -eq 0)
}

$ModFiles = Get-ChildItem "content\knowledge\modules\*.json" | Sort-Object Name
if ($OnlyModule -ne "") {
  $ModFiles = $ModFiles | Where-Object { $_.Name -eq $OnlyModule }
}
if (-not $ModFiles) { throw "未匹配到模块文件: $OnlyModule" }

$TotalUpdated = 0

foreach ($mf in $ModFiles) {
  Write-Host "`n============================================================" -ForegroundColor Cyan
  Write-Host "开始处理模块: $($mf.Name)" -ForegroundColor Cyan
  Write-Host "============================================================" -ForegroundColor Cyan

  $json = Get-Content $mf.FullName -Raw -Encoding UTF8 | ConvertFrom-Json
  $allSlugs = @($json.points | ForEach-Object { $_.slug })
  $targetSlugs = if ($OnlySlug -ne "") { @($allSlugs | Where-Object { $_ -eq $OnlySlug }) } else { $allSlugs }
  $moduleChanged = $false

  foreach ($slug in $targetSlugs) {
    $curLen = Get-ArticleLength $mf.FullName $slug
    if ($curLen -ge $MinCharsPerArticle) {
      Write-Host "  [跳过] $slug 已达标 ($curLen 字 >= $MinCharsPerArticle)" -ForegroundColor DarkGray
      continue
    }

    $bakPath = "$($mf.FullName).bak"
    Copy-Item $mf.FullName $bakPath -Force

    $prompt = @"
请严格阅读 docs/KB-8000-SPEC.md，将 $($mf.FullName) 中 slug 为 "$slug" 的这一篇知识点完全补写为「小学 3-6 年级零基础完全自学版」。
硬性要求：
1. 必须保留原有的 slug、orderIndex、relatedLevelSlugs 以及 storyMd 里原有的 /img/knowledge/*.svg 配图。
2. 全篇（storyMd + conceptMd + codeSample + pitfalls + examples 4 题 + notes）有效内容达到 8000 字左右（不少于 $MinCharsPerArticle 字），绝不注水，严格包含：英文词直译、3 个 3 行微实验、掀开盖子原理与旁白、4 列速查表、4 道由浅入深经典例题（均带虚线题目卡、逐行注释 C++ 代码、纸笔手推分镜表、复杂度体检）、横向选型对比表、4 个错码 vs 对码翻车现场、4 阶带思路提示的爬楼梯自测题。
3. 只能修改 $($mf.FullName) 中 slug 为 "$slug" 的这一条，绝对不要删改同文件里的其他文章，且保证 JSON 语法完全合法（UTF-8 无 BOM）。
"@

    $succeeded = $false
    for ($attempt = 1; $attempt -le $MaxRetries; $attempt++) {
      Write-Host "  [补写中] $($mf.Name) -> $slug (当前 $curLen 字，第 $attempt/$MaxRetries 次)..." -ForegroundColor Yellow
      try {
        switch ($Cli) {
          "gemini" { & gemini -y -p $prompt }
          "claude" { & claude --dangerously-skip-permissions -p $prompt }
          "codex"  { & codex exec --full-auto $prompt }
        }
      } catch {
        Write-Host "  [警告] CLI 调用异常: $_" -ForegroundColor Red
      }

      if (Test-ModuleIntegrity $mf.FullName $allSlugs) {
        $newLen = Get-ArticleLength $mf.FullName $slug
        Write-Host "  [校验通过] $slug : $curLen -> $newLen 字" -ForegroundColor Green
        $succeeded = $true
        $moduleChanged = $true
        $TotalUpdated++
        break
      } else {
        Write-Host "  [回滚] JSON 校验或 slug 完整性失败，正在从备份恢复..." -ForegroundColor Red
        Copy-Item $bakPath $mf.FullName -Force
      }
    }

    if (Test-Path $bakPath) { Remove-Item $bakPath -Force }
    if (-not $succeeded) {
      Write-Host "  [跳过失败项] $slug 连续 $MaxRetries 次未通过校验，已恢复原文件并继续下一篇。" -ForegroundColor Red
    }
  }

  if ($moduleChanged -and -not $NoPush) {
    Write-Host "`n[质检与部署] 模块 $($mf.Name) 有更新，运行 npm run audit:hig..." -ForegroundColor Green
    npm run audit:hig
    if ($LASTEXITCODE -ne 0) { throw "audit:hig 失败，已暂停推送！" }

    powershell -ExecutionPolicy Bypass -File .\scripts\auto-sync-github.ps1
    Write-Host "[已推送上线] $($mf.Name) 已同步 GitHub，Actions 将自动部署到服务器。" -ForegroundColor Green
  }
}

Write-Host "`n全部目标模块处理完成！本次共更新 $TotalUpdated 篇。" -ForegroundColor Cyan
