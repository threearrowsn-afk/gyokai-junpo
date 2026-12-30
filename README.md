# 魚貝旬報

大阪市中央卸売市場 本場の公式日報・月報から、魚介類の相場と旬を見て、注文文を作る個人用アプリ。

## パソコンで使う

```powershell
powershell -ExecutionPolicy Bypass -File tools\serve.ps1
```

`http://localhost:8787` を開く。「最新データに更新」で公式サイトから未取得分（過去14日以内）を取り込む。
14日より長く空いたときは、`tools\update.ps1 -LookbackDays 60` のように日数を増やす。

## iPhoneで使う（GitHub Pages）

1. GitHubで公開リポジトリを作り、このフォルダーの中身を `main` ブランチに入れる。
2. リポジトリの Settings → Pages → Source を「GitHub Actions」にする。
3. Actions の「市場データ更新と公開」を Run workflow で実行する。
4. 表示されたURLをiPhoneのSafariで開き、共有 →「ホーム画面に追加」。

以後は毎日6回、自動で更新する。すぐに更新したいときは、もう一度 Run workflow を実行し、終わってからアプリの「最新データに更新」を押す。

アプリを直したときは、変更したファイルを `bundle.zip` という名前でまとめてリポジトリの一番上に入れると、自動で展開される（`.github` は含めない）。

公開リポジトリとGitHub Pagesは無料枠で使える。URLを知っている人は誰でも相場画面を開けるが、
購入記録・伝票の写真・設定は各自の端末の中だけに保存され、公開されない。

## 構成

| 場所 | 内容 |
|---|---|
| `tools/update.ps1` | 取得、蓄積、画面用データの作成 |
| `tools/enrich.ps1` | 学名の照合、写真と利用条件の取得（図鑑を変えたときだけ実行） |
| `store/` | 取得した公式データ。`sources.tsv` に取得元URLと取得時刻 |
| `app/data/fish.txt` | 図鑑。1行1種で追加できる |
| `app/` | アプリ本体 |

`.ps1` を編集したら、BOM付きUTF-8で保存する（Windows PowerShell 5.1で日本語が壊れるため）。

## 出典

- 大阪市中央卸売市場 市況情報（日報・月報）を加工して作成
- 株式会社大水 卸売予定数量
- 学名：Wikidata、GBIF。写真：Wikimedia Commons（作者と利用条件は各魚の画面に表示）
