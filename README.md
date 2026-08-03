# パチンコシミュレーター（東京喰種版・放置ver）

公開URL: https://wwi195.github.io/pachinko-simulator-ghoul-idle/

`pachinko-simulator-ghoul`（手打ちタイプ）のスペック・抽選ロジックをそのまま流用し、
「所持金が自動で増減する様子を見続ける」新フォーマットにしたバージョン。

- ロジックの正: `logic.js`（`pachinko-simulator-ghoul` から無改造で移植）
- 放置フォーマット固有のロジック: `idle-engine.js`（`node --test` でユニットテスト済み）
- ゲームループ・描画: `script.js`

## ローカルでの動作確認

`index.html` をブラウザで直接開くだけで動作する（ビルド不要）。

## テスト

```bash
npm test
```

## 設計書・実装計画

- `docs/simulator-design.md`（仕組みの全体解説。ブログ記事などの題材用）
- `docs/superpowers/specs/2026-08-02-ghoul-idle-format-design.md`
- `docs/superpowers/plans/2026-08-02-ghoul-idle-format.md`

## スコープ外（今回未実施）

- `pachinko-simulator-ghoul`（既存の手打ちタイプ）側の変更
