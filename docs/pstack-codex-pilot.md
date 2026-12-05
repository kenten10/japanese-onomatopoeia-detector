# Codex でコミュニティ版 pstack を試す

対象は `kenten10/japanese-onomatopoeia-detector` の `dot/pstack-bugfix-pilot`。既存の `$pstack-bugfix` は比較用のローカル試作で、ここで使うのは `michael-denyer/pstack-claude` の実プラグイン `pstack@pstack-claude`。

## セットアップ（個人専用環境だけ）

このリポジトリのチェックアウトを開いたターミナルで実行する。通常の Codex に登録しないよう、設定とプラグインの保存場所を別にする。既存の認証ファイルはコピーせず、ログインが必要な場合は個人アカウントを使う。業務と混在する環境では実行しない。

```sh
export CODEX_HOME="$HOME/.codex-onomatopoeia-pstack"
mkdir -p "$CODEX_HOME"
codex plugin marketplace add michael-denyer/pstack-claude --ref v0.9.176
codex plugin add pstack@pstack-claude --disable hooks
codex plugin list --disable hooks
codex --disable hooks --sandbox workspace-write
```

次回も同じ `CODEX_HOME` を指定して起動する。フックは承認せず、通常の Codex や他のリポジトリまで導入範囲を広げない。

## 最初に試すこと

`/skills` で `$pstack:tdd` が表示されるか確認する。バグを一つ指定して `$pstack:tdd` を明示的に呼び、最初は「修正前に想定どおり失敗する最小の回帰テストを作り、結果を見せて止まって。コミット、push、PR、マージはしないで」と依頼する。再現を確認したら、最小修正と同じテストの再実行を試す。

検証時は v0.9.176（`73c70134789c5a8825e85b7f7ac27728ab8d13a7`）を隔離した Codex 環境にインストールし、検証ブランチで `$pstack:tdd` と `$pstack:poteto-mode` が読み込まれたことを確認した。モデルを動かしたバグ修正は未実施。

- [コミュニティ版リリース](https://github.com/michael-denyer/pstack-claude/releases/tag/v0.9.176)
- [Codex CLI のプラグイン設定](https://learn.chatgpt.com/docs/cli/reference)
