Set-Location $PSScriptRoot
node --env-file=.env.local --import tsx src/bot/index.ts
