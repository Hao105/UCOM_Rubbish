https://github.com/Hao105/UCOM_Rubbish/issues/33

## Problem Statement

使用系統預設密碼的帳號（新建的使用者、或管理員以「Reset Password to Default」重設的使用者）可以正常登入並使用整個系統。預設密碼是公開的，等於沒有密碼。系統目前沒有任何機制強迫這些使用者自己設定一組密碼。

## Solution

使用預設密碼登入的使用者，必須先變更密碼才算登入：

- 登入時若密碼等於預設密碼，API 仍回 200，但 `mustChangePassword: true`，並發出一張**受限 token**（`pwd_change_required` claim，效期 15 分鐘）。
- 受限 token 只能用於變更密碼（`POST api/Auth/change-password`）。其他所有端點，包括選單、課程、使用者管理，都回 **403**。
- 前端在這個狀態下只會顯示「變更密碼」頁面，沒有側邊欄，其他路由都轉址到該頁。
- 變更成功後，API 回傳一張正常 token，使用者不需要重新登入。

強制執行在伺服器端（全域 authorization policy），轉址只是 UX。

## User Stories

1. 使用預設密碼登入的使用者，登入後只看到「變更密碼」頁，沒有側邊欄。
2. 同一位使用者在變更密碼前，手動輸入其他頁面網址，會被轉回「變更密碼」頁。
3. 同一位使用者在變更密碼前，用登入拿到的 token 直接呼叫任何 API，得到 403。
4. 使用者輸入與預設密碼相同的新密碼，會被拒絕。
5. 使用者輸入與目前密碼相同的新密碼，會被拒絕。
6. 使用者設定符合規則的新密碼後，直接進入首頁，側邊欄依角色呈現（Part A）。
7. 之後以新密碼登入，行為與以前相同，沒有強制變更。
8. 管理員執行「Reset Password to Default」後，該使用者下次登入會被強制變更密碼。

## Implementation Decisions

- **偵測方式：登入時比對。** 登入成功後，若輸入的密碼通過 `PasswordHasher.Matches` 比對 `appConfig.defaultPassword` 的雜湊，即判定為預設密碼。不新增欄位、不需要回填腳本。管理員重設與 seed 出來的使用者自動涵蓋。
- **登入回應：** `LoginResponse` 新增 `MustChangePassword`（bool）。`false` 時的 token 與現在相同。`true` 時 token 只含 `sub`、`userId`、`userName`、`pwd_change_required=true`，效期 15 分鐘，不含 `role` claims。
- **全域 policy：** `DefaultPolicy` 與 `FallbackPolicy` 都加入 `NoPendingPasswordChangeRequirement`。token 含 `pwd_change_required` 時，只有標記了 `[AllowPendingPasswordChange]` 的端點會通過；其他端點失敗（403）。`[Authorize(Roles=…)]` 使用 `DefaultPolicy`，所以管理端點同樣受限。
- **變更密碼：** 成功後回 `200` 與新的 `LoginResponse`（正常 token），不再回 `204`。前端以新 token 取代舊 token。
- **新密碼規則（所有使用者，不只強制變更的使用者）：** 依序檢查：目前密碼正確 → 符合 `PasswordPolicy` → 與確認欄位相同 → 不等於目前密碼 → 不等於預設密碼。後兩者分別回 400 與訊息。
- **前端：** 新路由 `change-password`（在 `authGuard` 之下）。`authGuard` 在 `passwordChangePending` 時把所有其他路由轉到 `/change-password`。`app.html` 的側邊欄條件改為「已登入且非待變更密碼」。
- **已發出的 token：** 管理員重設後，已登入的舊 token（正常 claims）在到期前仍然有效。新規則在下一次登入時生效。這是已知限制，見 Out of Scope。

## Testing Decisions

- **API（xUnit，test host，`WebApplicationFactory<Program>`，共用同一個 `FakeAuthRepository`）：**
  - 預設密碼登入回 200、`MustChangePassword = true`，token 含 `pwd_change_required`。
  - 非預設密碼登入回 `MustChangePassword = false`，token 不含該 claim。
  - 受限 token 呼叫 `GET api/menu/me` 得到 403，呼叫 `change-password` 得到 200 並回傳正常 token。
  - 正常 token 呼叫 `GET api/menu/me` 得到 200。
  - 新密碼等於預設密碼、等於目前密碼，各回 400。
  - 管理員重設後，該使用者登入得到 `MustChangePassword = true`。
- **Angular（Karma/Jasmine）：** `authGuard` 在 `passwordChangePending` 時轉址到 `/change-password`，且 `/change-password` 本身放行。
- 不碰真實資料庫。不以瀏覽器 E2E 取代上述測試；實機驗證是獨立步驟。

## Out of Scope

- 到期政策、密碼歷史、帳號鎖定。
- 立即撤銷已發出的正常 token（管理員重設後，舊 token 最多在 24 小時內仍有效；需要立即撤銷時另開規格，例如比對 `PasswordUpdatedTime` 與 token 的 `iat`）。
- 登出端點（現在也沒有；受限 token 15 分鐘後失效）。
- 資料庫欄位或回填腳本（偵測採用登入時比對，見 Implementation Decisions）。

## Further Notes

- 規格的 issue 是唯一真相來源；本檔案是快照。
- 密碼政策前後端需同步：`PasswordPolicy.cs` ↔ `password-policy.ts`；本次新增的兩條規則只在 API 比對，前端的 change-password 頁面會把 API 的 400 訊息顯示出來。
