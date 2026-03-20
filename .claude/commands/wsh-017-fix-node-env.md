# WSH-017: Fix NODE_ENV Development in EnvironmentPlugin

Category: Bundle
Estimated Impact: +20-50 pts
VRT Risk: Low
Affects: TBT

## Problem

`client/webpack.config.js` の73行目:
```javascript
NODE_ENV: "development",
```
`mode: "production"` にもかかわらず、EnvironmentPluginが `NODE_ENV` を `"development"` に設定。
Reactの開発モード警告・追加チェックが有効になり、TBTが増加。

## Changes

### File: `client/webpack.config.js`
- Line 73: `NODE_ENV: "development"` → `NODE_ENV: "production"`

## Rollback
```bash
git checkout -- application/client/webpack.config.js
```
