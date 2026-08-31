# 音紋 (otomon) 設計メモ

音を数学的な模様に変換するWebアプリ。マイクの音をリアルタイム解析し、
4つの数学モードで描画する。模様は飾りではなく、すべて実際の数式と実測値から導く。

## コンセプト

- 音の「見た目」をでっち上げない。表示中の模様を決めている数式とパラメータを画面に正直に表示する。
- 同じ声・同じ楽器なら同じ模様になる(パラメータは特徴量から決定的に導く)。

## 4モード

| モード | 数式 | 音→パラメータ |
|---|---|---|
| クラドニ図形 | u(x,y) = cos(nπx)cos(mπy) − cos(mπx)cos(nπy)。粒子は\|u\|の小さい所(節線)に集まる | 基本周波数→(m,n)次数、RMS→粒子の揺れ |
| リサージュ | x=sin(a·t+δ), y=sin(b·t) | スペクトル上位2ピークの周波数比→整数比a:b、位相差→δ |
| バラ曲線 | r = Σ hᵢ·cos(kᵢθ) (倍音ごとに重ねる) | 倍音次数→kᵢ、倍音振幅→hᵢ |
| 位相織り | (x(t), x(t−τ)) 時間遅れ埋め込み | 波形そのもの。τ=ピッチ周期/4 |

## アーキテクチャ

- `src/lib/` 純粋関数のみ(DOM/Web Audio非依存、Vitest対象)
  - `features.js` — スペクトル・波形→特徴量(ピーク抽出、自己相関ピッチ、スペクトル重心、RMS)
  - `smooth.js` — EMA平滑化+ヒステリシス(整数パラメータが微動で暴れない)
  - `palette.js` — スペクトル重心→色相、RMS→明度
  - `patterns/chladni.js` — 節線関数と粒子シミュレーション1step
  - `patterns/lissajous.js` — 周波数比→整数比丸め、点列生成
  - `patterns/rose.js` — 倍音→花弁レイヤー、点列生成
  - `patterns/phase.js` — 波形+τ→軌道点列
- `src/render/` — Canvas2D描画。libの返す点列/粒子配列を描くだけ
- `src/audio.js` — getUserMedia + AnalyserNode(FFT 2048)
- `src/main.js` — 配線・UI(モード切替/一時停止/PNG保存/数式表示)

## 検証

- Vitest: 合成スペクトル・合成正弦波を入れて特徴量とパターン生成の性質を検証
- ヘッドレス: `window.__app.feedFrame({spectrum, waveform, sampleRate})` でマイク無しに駆動、
  `window.__app.step()` でrAF停止環境でも1フレーム進める

## 動作環境

- Vite + 素のJS + Canvas2D、port 5700 (strictPort)
- マイク許可が無い/拒否時はデモ音(合成信号)で動くフォールバック
