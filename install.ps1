param(
  [ValidateSet('agents', 'pi', 'gemini', 'claude')]
  [string]$Target = 'agents',
  [switch]$Global,
  [string]$ProjectDir = '.'
)

$ErrorActionPreference = 'Stop'
$script_dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$skills_src = Join-Path $script_dir 'skills'

if (-not (Test-Path $skills_src)) {
  throw "skills directory not found: $skills_src"
}

switch ($Target) {
  'agents' {
    $dest = if ($Global) { Join-Path $HOME '.agents\skills' } else { Join-Path $ProjectDir '.agents\skills' }
  }
  'pi' {
    $dest = if ($Global) { Join-Path $HOME '.pi\agent\skills' } else { Join-Path $ProjectDir '.pi\skills' }
  }
  'gemini' {
    $dest = if ($Global) { Join-Path $HOME '.gemini\config\skills' } else { Join-Path $ProjectDir '.agents\skills' }
  }
  'claude' {
    $dest = if ($Global) { Join-Path $HOME '.claude\skills' } else { Join-Path $ProjectDir '.claude\skills' }
  }
}

New-Item -ItemType Directory -Force -Path $dest | Out-Null
Copy-Item -Recurse -Force (Join-Path $skills_src '*') $dest

Write-Host "Installed skills successfully."
Write-Host "Target: $Target"
Write-Host "Destination: $(Resolve-Path $dest)"
