https://github.com/Hao105/UCOM_Rubbish/issues/6

## Problem Statement

目前側邊欄（`app.ts` 的 `navGroups`）是寫死在前端程式碼裡的。要調整選單結構、名稱、順序或某個角色能看到的項目，都需要改程式碼並重新部署。系統管理員無法自行維護選單，也無法依角色控制每個選單項目的可見性；現在只能在「系統管理」群組上用 `Admin` 角色隱藏整組。

## Solution

把選單改成資料庫驅動：

- 登入的使用者看到的側邊欄，只顯示他所屬角色被授權的選單項目。
- 系統管理員可以在「Menu editor」維護選單樹（群組、項目、中英文名稱、路由、圖示、排序、啟用狀態）。
- 系統管理員可以在「Menu authorization」為每個角色勾選可見的選單項目。
- 第一次上線時，目前寫死的選單會被搬進資料表，並全部授權給 `Admin`，確保系統不會因為沒有授權而沒有任何人看得到選單。

## User Stories

1. As a 一般使用者, I want 側邊欄只顯示我有權限看到的選單, so that 我不會看到用不到或不能用的功能。
2. As a 一般使用者, I want 側邊欄的文字依格式顯示「中文 English」, so that 我能看懂每個選單名稱。
3. As a 系統管理員, I want 在 Menu editor 新增選單群組, so that 我能建立新的功能分類。
4. As a 系統管理員, I want 在 Menu editor 新增選單項目並指定上層群組, so that 項目能掛在正確的群組底下。
5. As a 系統管理員, I want 在 Menu editor 編輯項目的英文名稱與繁體中文名稱, so that 選單能正確顯示兩種語言。
6. As a 系統管理員, I want 在 Menu editor 設定項目的路由（route）, so that 點選後能導向正確的頁面。
7. As a 系統管理員, I want 在 Menu editor 設定項目的圖示（icon）, so that 選單的視覺一致且易辨識。
8. As a 系統管理員, I want 在 Menu editor 用 `SortOrder` 調整同一層項目的順序, so that 選單的排列符合我的期望。
9. As a 系統管理員, I want 停用某個選單項目而不刪除它, so that 需要時可以再啟用，且保留原有的授權設定。
10. As a 系統管理員, I want 刪除沒有子項目的選單項目, so that 不再需要的項目可以移除。
11. As a 系統管理員, I want 在 Menu editor 看到上層群組的下拉選單，且不能把項目設成自己的子項目, so that 不會產生循環的階層。
12. As a 系統管理員, I want Menu editor 在儲存前驗證路由不重複, so that 同一個頁面不會對應到兩個選單項目。
13. As a 系統管理員, I want 在 Menu authorization 選擇一個角色，然後勾選它能看到的選單項目, so that 我能快速設定每個角色的可見範圍。
14. As a 系統管理員, I want 在 Menu authorization 看到使用者同時屬於多個角色時的效果是聯集, so that 我知道使用者實際會看到什麼。
15. As a 系統管理員, I want 群組只有在至少有一個可見子項目時才顯示, so that 不會出現空的群組標題。
16. As a 系統管理員, I want 第一次部署後，Admin 角色自動擁有所有既有選單項目的授權, so that 上線後我不會被鎖在系統外。
17. As a 系統管理員, I want 選單變更會被記錄在稽核紀錄中（RowAudit）, so that 我能追蹤誰改了什麼。
18. As a 一般使用者, I want 沒有任何可見選單的情況下仍能正常進入系統（看到空的側邊欄或提示）, so that 我不會因為選單為空而卡住。
19. As a 系統管理員, I want 非 Admin 使用者無法呼叫選單編輯與授權的 API, so that 即使有人繞過前端也不能修改選單。
20. As a 一般使用者, I want 權限變更後，重新登入就能看到新的選單, so that 我能取得最新的權限。

## Implementation Decisions

- **資料表（新增）**：一張自我參照的 `MenuItem`。欄位概念包括：`pkid`（識別碼）、`ParentId`（上層項目，群組與項目用同一張表，頂層的 `ParentId` 為空）、`LabelEn`、`LabelZh`、`Route`（群組可為空）、`Icon`、`SortOrder`、`IsActive`，以及 Lab06 的稽核欄位規範。
- **角色授權（新增）**：一張 `RoleMenuItem`，記錄 `RoleId`（對應既有的 `AppRole.RoleId`，字串）與 `MenuItemId`，兩者組成唯一組合。
- **解析規則**：使用者的選單 = 其所有角色被授權項目的**聯集**。只有 `IsActive = 1` 的項目會被列入。群組只有在至少有一個可見子項目時才顯示。
- **API 合約**：
  - `GET /api/menu/me`：只要求登入。依 JWT 的 `role` claim 回傳可見的選單樹。
  - Menu editor 的 CRUD：僅 `Admin`。
  - 角色授權的讀取與更新（每個角色的 `MenuItemId` 清單）：僅 `Admin`。
- **權限**：後端以 `[Authorize(Roles = "Admin")]` 保護 Menu editor 與 Menu authorization 的所有 API。選單只控制可見性，路由與 API 仍由既有的角色控制把關。
- **前端**：
  - 側邊欄不再使用寫死的 `navGroups`，改由 `/api/menu/me` 的結果產生。
  - 選單於登入或 app 載入時取得一次。變更生效的時機為使用者下次登入（JWT 24 小時內的角色 claim 不會即時更新）。
  - Menu editor 為平面清單，含上層下拉與 `SortOrder` 欄位，不做樹狀或拖放。
  - Menu authorization 為每個角色一份項目勾選清單。
- **Seed**：一支 SQL 腳本，把目前寫死的側邊欄（群組與項目、中英文名稱、路由、圖示、順序）寫入 `MenuItem`，並把所有項目授權給 `Admin` 角色。腳本需可重複執行而不產生重複資料。
- **稽核**：`MenuItem` 與 `RoleMenuItem` 的所有 Insert、Update、Delete 都以 `IRowAuditWriter` 在同一個交易中寫入 RowAudit。
- **刪除規則**：`MenuItem` 以 `IsActive` 停用為主；刪除只允許沒有子項目的項目，有子項目時回傳 `409`。
- **既有的側邊欄**：遷移完成後，`app.ts` 的 `navGroups` 會被移除。

## Testing Decisions

- **測試原則**：只測試外部行為（HTTP 回應、可見的選單結果），不測試內部實作細節。
- **後端 seam（唯一的主要 seam）**：`CMS.API.Tests` 中以 `WebApplicationFactory<Program>` 啟動的 test host，搭配 in-memory fakes（例如 `FakeMenuRepository`）。
  - 驗證 `GET /api/menu/me`：不同角色組合得到的聯集、停用項目不出現、空群組不出現、未登入回 `401`。
  - 驗證 Menu editor 與 Menu authorization 的 API：非 Admin 得到 `403`（必須經過 test host，確認 `[Authorize]` 真的被執行）、`409` 的刪除保護。
  - 驗證解析規則的純函式（聯集、群組過濾）可以獨立測試。
  - **不使用 Moq**，依 `CLAUDE.md` 的規定使用 fakes。
  - 不寫以真實資料庫為對象的 repository 測試；SQL 的正確性由 seed 腳本在本機資料庫驗證。
- **前端測試**：Angular 的 Karma/Jasmine 單元測試，針對側邊欄元件，以 stub 提供選單資料，驗證只渲染回傳的項目與群組，並保留「中文 English」的顯示格式。
- **Prior art**：既有的 `FakeAppRoleRepository`、`FakeFeaturedPromoItemRepository` 與 `FeaturedPromoItemsApiTests`（test host 與 `403` 檢查的寫法）；`app.spec.ts` 中對 Admin 群組可見性的測試；`provideRowAuditStub()`（RowAudit badge 的 stub）。

## Out of Scope

- 拖放排序。
- 使用者層級的選單覆寫（只做角色層級的授權）。
- 選單即時推送更新（變更後需要重新登入才生效）。
- 多層以上的樹狀編輯器（第一版只支援群組加項目兩層，即使資料模型支援更深層）。
- 修正既有 `AppRolesController`、`PublishStatusesController` 缺少 `[Authorize]` 的問題（另案處理）。
- 選單項目的權限對應到頁面內的按鈕或欄位（只控制側邊欄）。

## Further Notes

- 設計依據：本規格是由已確認的設計決定（過濾位置、資料表結構、多語系欄位、seed、後端權限、UX、停用機制、更新時機）綜合而來。
- 角色 claim 與選單結果都依賴 JWT（24 小時有效）；若將來要即時生效，需要改為在每次請求時查詢授權，或縮短 token 有效期。
- 規格檔（`spec/menu/menu.spec.md`）是本 issue 內容的快照，GitHub issue 是唯一真相來源。
