# Music Valence/Arousal Annotation Tool

音楽サンプルの Valence（快/不快）と Arousal（活発/落ち着き）を評価するアノテーションツールです。

## セットアップ

### 前提条件
- Python 3.8+
- Node.js 18+
- npm

### インストール

#### 1. Backend のセットアップ

```bash
cd backend

# 仮想環境を作成（オプション）
python -m venv venv
source venv/Scripts/activate  # Windows: venv\Scripts\activate

# 依存パッケージをインストール
pip install -r ../requirements.txt
```

#### 2. Frontend のセットアップ

```bash
cd frontend

# 依存パッケージをインストール
npm install
```

### 音楽ファイルの追加

音楽ファイルは以下のディレクトリ構造に配置します：

```
frontend/public/wav/
├── Q1/
│   ├── Music No.1.wav
│   ├── Music No.2.wav
│   └── ...
└── Q2/
    ├── Music No.16.wav
    ├── Music No.17.wav
    └── ...
```

- **Q1/** ディレクトリ: Music No.1 ～ Music No.15 (最初の15ファイル)
- **Q2/** ディレクトリ: Music No.16 ～ Music No.30 (残りの15ファイル)

**.wav** ファイル名の形式は以下の通りです：
- `Music No.1.wav`
- `Music No.2.wav`
- など

ファイル数を変更したい場合は、`frontend/src/App.jsx` の以下の行を編集してください：

```javascript
const MUSIC_FILES = Array.from({ length: 30 }, (_, index) => `Music No.${index + 1}`);
```

例：60曲の場合
```javascript
const MUSIC_FILES = Array.from({ length: 60 }, (_, index) => `Music No.${index + 1}`);
```

## 起動

### 1. Backend を起動

```bash
cd backend
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

### 2. Frontend を起動（別のターミナル）

```bash
cd frontend
npm run dev
```

3. ブラウザで http://localhost:5173 を開きます

## 使用方法

1. **ユーザーを選択**: 右上の User ドロップダウンからユーザーを選択
2. **音楽を選択**: 右上の Music ドロップダウンから評価対象の音楽を選択
3. **再生**: ▶ ボタンで音楽を再生
4. **評価**: 2つのスライダーで以下を評価
   - **Valence**: 不快（😟）← → 快（😄）
   - **Arousal**: 落ち着く（😴）← → 活発（😲）
5. **保存**: 「保存して次へ →」ボタンで評価を保存し次の音楽へ

## データベース

評価データは自動的に SQLite データベース（`backend/music_va_app.db`）に保存されます。

スキーマ：
- `id`: 自動採番ID
- `user_id`: ユーザーID
- `music_file`: 音楽ファイル名
- `valence`: Valence スコア (1-9)
- `arousal`: Arousal スコア (1-9)
- `created_at`: 作成日時
- `updated_at`: 更新日時

## トラブルシューティング

### "保存に失敗しました" エラー

- FastAPI が起動しているか確認してください
- Backend ターミナルでエラーメッセージを確認

### 音楽が再生されない

- `frontend/public/wav/` ディレクトリに .wav ファイルが正しく配置されているか確認
- ブラウザの開発者ツール（F12）でコンソールエラーを確認

### データが読み込まれない

- データベースファイル（`backend/music_va_app.db`）が正しく作成されているか確認
- Backend を再起動してみてください

## 開発

### Backend

- FastAPI: REST API フレームワーク
- SQLite: データベース

### Frontend

- React 19: UI フレームワーク
- Vite: ビルドツール
- Axios: HTTP クライアント

### ユーザー数と音楽数の変更

`frontend/src/App.jsx` で以下の行を編集します：

```javascript
// ユーザー数の変更（現在は10ユーザー）
const USERS = Array.from({ length: 10 }, (_, index) => `user_${index + 1}`);

// 音楽数の変更（現在は30ファイル）
const MUSIC_FILES = Array.from({ length: 30 }, (_, index) => `Music No.${index + 1}`);
```

## ライセンス

このプロジェクトはオープンソースです。
