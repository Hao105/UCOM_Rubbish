# CMS

課程與網站內容的後台管理系統。後端是 .NET 9 Web API（Dapper），前端是 Angular 20（PrimeNG 20），資料庫是 SQL Server。

## 先看這些

| 我想要… | 看這份 |
|---|---|
| 把專案跑起來 | [src/README.md](src/README.md) |
| 知道專案的硬性規則 | [CLAUDE.md](CLAUDE.md) |
| 了解 mattpocock skills 怎麼和 git 協作 | [docs/mattpocock-git-workflow.md](docs/mattpocock-git-workflow.md) |
| 新增一個 CRUD 功能 | [docs/crud.md](docs/crud.md) |
| 看某個功能的規格 | [功能規格](#功能規格) |

## 快速開始

需要 .NET 9 SDK、Node.js，以及 `.\SQLEXPRESS` 上的 `CMS` 資料庫。

```powershell
# 後端：http://localhost:5000/swagger
cd src\CMS.API
dotnet run --launch-profile http

# 前端：http://localhost:4200（另開一個終端機，從專案根目錄開始）
cd src\CMS.NG
npm install
npm start
```

JWT 金鑰和預設密碼放在資料庫的 `SysConfig`，不在設定檔裡。詳見 [docs/auth.md](docs/auth.md)。

## 測試

在專案根目錄執行：

```powershell
dotnet test src\CMS.sln

cd src\CMS.NG
npx ng test --watch=false --browsers=ChromeHeadless
```

後端測試不需要資料庫。寫法規範見 [docs/testing.md](docs/testing.md)。

## 開發規範

| 文件 | 內容 |
|---|---|
| [docs/api-conventions.md](docs/api-conventions.md) | 後端 API 的寫法 |
| [docs/ui-conventions.md](docs/ui-conventions.md) | 前端畫面的寫法 |
| [docs/auth.md](docs/auth.md) | 登入、JWT、密碼、角色 |
| [docs/crud.md](docs/crud.md) | 產生 CRUD 功能的做法 |
| [docs/cross-cutting.md](docs/cross-cutting.md) | 異動紀錄（RowAudit）與錯誤處理 |
| [docs/testing.md](docs/testing.md) | 測試規範 |

## 協作流程

| 文件 | 內容 |
|---|---|
| [docs/mattpocock-git-workflow.md](docs/mattpocock-git-workflow.md) | 從想法到上線：每個指令對應的 git 與 GitHub 變化 |
| [docs/agents/issue-tracker.md](docs/agents/issue-tracker.md) | 如何用 GitHub Issues 管理工作 |
| [docs/agents/triage-labels.md](docs/agents/triage-labels.md) | issue 標籤的意思 |
| [docs/agents/domain.md](docs/agents/domain.md) | 詞彙表與架構決策（ADR）的放置方式 |

## 功能規格

新增資料表或功能前，先在 `spec/{子系統}/` 寫規格。

| 子系統 | 規格 |
|---|---|
| 系統管理 | [使用者](spec/admin/AppUser.md)、[上架狀態](spec/admin/PublishStatus.md) |
| 課程 | [課程](spec/course/Course.md)、[課程群組](spec/course/CourseGroup.md)、[熱門課程](spec/course/HotCourse.md)、[原廠](spec/course/Partner.md) |
| 選單 | [動態選單](spec/menu/menu.spec.md) |
| 客製 | [FeaturedPromoItem](spec/custom/FeaturedPromoItem/FeaturedPromoItem.spec.md) |

寫規格時參考：[規格範本](spec/feature-spec.template.md)、[程式產生慣例](spec/code-gen.convention.md)。

## 資料夾

| 路徑 | 內容 |
|---|---|
| `src/CMS.API` | 後端 API |
| `src/CMS.API.Tests` | 後端測試 |
| `src/CMS.NG` | 前端 |
| `database/` | 各子系統的 SQL 腳本 |
| `db/schema/` | 資料庫結構快照 |
| `docs/` | 規範與流程文件 |
| `spec/` | 功能規格 |
