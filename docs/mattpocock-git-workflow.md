# mattpocock skills 與 git 協作流程

從想法到上線，每個 skill 做什麼，以及當下 git 和 GitHub 會有什麼變化。
依據 mattpocock-skills 1.3.2。分支名稱以 `feat/x` 為例。

## 總表

| 階段 | 指令 | git 變化 | GitHub 變化 |
|---|---|---|---|
| 0. 設定（每個 repo 一次） | `/setup-matt-pocock-skills` | 新增 `docs/agents/*.md` | 無 |
| 1. 問清楚 | `/grill-with-docs` | 可能新增 `GLOSSARY.md`、`docs/adr/` | 無 |
| 2. 寫規格 | `/to-spec` | 新增 `spec/**/*.md`（本專案規定） | 新增規格 issue |
| 3. 拆 ticket | `/to-tickets` | 無 | 新增 ticket issue 與阻擋關係 |
| 4. 實作 | `/implement-spec` 或 `/implement` | 分支、worktree、commit、merge | 無 |
| 5. 審查 | `/code-review` | 修正用的 commit | 無 |
| 6. 上線 | 請 Claude push 並開 PR | push、合併 PR | 新增 PR，關閉 issue |
| 7. 回顧 | `/retro` | 無，只提出建議 | 無 |

`/grill-me` 和 `/grill-with-docs` 的問答相同，但不會留下文件。在專案裡工作時用 `/grill-with-docs`。

## 圖 1：階段

```mermaid
flowchart TD
    A["1. /grill-with-docs<br/>問清楚需求"] --> Q{"一個 session<br/>做得完嗎？"}
    Q -->|"做得完"| I1["/implement<br/>直接實作"]
    Q -->|"做不完"| B["2. /to-spec<br/>寫規格"]
    B --> C["3. /to-tickets<br/>拆 ticket"]
    C --> D1["4a. /implement<br/>一次做一張，中間 /clear"]
    C --> D2["4b. /implement-spec<br/>一次做完，平行進行"]
    I1 --> E["5. /code-review"]
    D1 --> E
    D2 --> E
    E --> F["6. push 與 PR"]
    F --> G["7. /retro"]
```

`/implement` 和 `/implement-spec` 會自己呼叫 `tdd` 與 `code-review`，不用另外輸入。

其他入口：

- 別人回報的 issue：先用 `/triage`，再用 `/implement`。
- 難查的 bug：用 `/diagnosing-bugs`。
- 大到看不清楚範圍：先用 `/wayfinder`，再接 `/to-spec`。

## 圖 2：分支與 commit

以 `/implement-spec` 為例，每張 ticket 有自己的分支，完成後合併回整合分支。

```mermaid
gitGraph
    commit id: "起點"
    branch feat/x
    commit id: "規格檔"
    branch feat/x-t1
    commit id: "ticket 1"
    checkout feat/x
    branch feat/x-t2
    commit id: "ticket 2"
    checkout feat/x
    merge feat/x-t1
    merge feat/x-t2
    branch feat/x-review
    commit id: "審查修正"
    checkout feat/x
    merge feat/x-review
    checkout main
    merge feat/x id: "PR 合併"
```

圖中的 `main` 代表 PR 的目標分支。本專案通常先合併到 `develop`，再由 `develop` 開 PR 到 `main`。

兩種實作方式的 git 差別：

| | `/implement` | `/implement-spec` |
|---|---|---|
| 分支 | 直接 commit 在目前的分支 | 一個整合分支，每張 ticket 一個分支 |
| worktree | 不開 | 每張 ticket 一個 |
| 同時進行 | 一次一張 | 沒被阻擋的 ticket 平行進行 |
| 審查 | 每次實作後 | 全部合併後做一次 |

## 圖 3：worktree 的生命週期

worktree 是同一個 repo 的另一個工作資料夾，讓多張 ticket 同時進行而不互相干擾。

```mermaid
flowchart LR
    A["建立<br/>worktree 與分支"] --> B["tdd<br/>測試與程式"]
    B --> C["commit"]
    C --> D["併入整合分支<br/>的最新版本"]
    D --> E["測試通過"]
    E --> F["合併回<br/>整合分支"]
    F --> G["刪除<br/>worktree"]
```

| 步驟 | 指令 |
|---|---|
| 建立 | `git worktree add -b feat/x-t1 ../wt-t1 feat/x` |
| 併入最新版本（在 worktree 內） | `git merge feat/x` |
| 合併回去（在整合分支） | `git merge feat/x-t1` |
| 刪除 worktree | `git worktree remove ../wt-t1` |
| 刪除已合併的分支 | `git branch -d feat/x-t1` |

刪除 worktree 不會刪除分支和 commit。

## 圖 4：issue 與 ticket 的狀態

```mermaid
stateDiagram-v2
    state "OPEN，被阻擋" as Blocked
    state "OPEN，可以開始" as Ready
    state "OPEN，已合併到整合分支" as Merged
    state "CLOSED" as Closed
    [*] --> Blocked: 前面還有 ticket
    [*] --> Ready: 沒有阻擋
    Blocked --> Ready: 前面的 ticket 完成
    Ready --> Merged: 實作並合併
    Merged --> Closed: 審查完成或 PR 合併
```

- 規格 issue 是父 issue，ticket 是它的子 issue。
- 標籤：規格用 `spec` 加 `ready-for-agent`，ticket 用 `ready-for-agent`。
- commit 和本機合併不會改變 issue 狀態，所以程式寫完後 issue 仍可能是 OPEN。
- PR 內文寫 `Closes #編號`，只有合併到預設分支（`main`）時才會自動關閉 issue。合併到 `develop` 時要手動關閉。

## 圖 5：本機與 GitHub

```mermaid
sequenceDiagram
    actor U as 你
    participant L as 本機 git
    participant G as GitHub
    U->>G: /to-spec：規格 issue
    U->>G: /to-tickets：ticket issue
    U->>L: /implement-spec：分支、commit、merge
    Note over L,G: push 之前，GitHub 看不到任何程式碼
    U->>L: 同意 push
    L->>G: git push -u origin feat/x
    U->>G: 開 PR
    U->>G: 合併 PR，關閉 issue
    G->>L: git pull
```

issue 在第 2、3 階段就會出現在 GitHub，程式碼要到 push 之後才會出現。

## 需要你做的事

| 時機 | 你要做什麼 |
|---|---|
| grill | 回答每一輪問題 |
| to-spec | 確認測試的位置（seam） |
| to-tickets | 確認拆分方式，同意後才建立 issue |
| push、PR、合併 | 明確同意 |

大部分流程指令（`/to-spec`、`/to-tickets`、`/implement`、`/implement-spec`、`/retro`）只能由你輸入，Claude 不能自行啟動。

## 注意事項

- 階段 1 到 3 留在同一個 session，拆完 ticket 再 `/clear`。
- 開始前先 `git fetch`，並從遠端的最新版本切分支：`git switch -c feat/x --no-track origin/develop`。
- 先 commit 規格檔，再開始實作。worktree 只看得到已經 commit 的內容。
- `/retro` 要在 `/clear` 之前、同一個 session 裡執行。
- 忘記該用哪個指令時，輸入 `/ask-matt`。

## Commit trailer

Every commit made with Claude Code ends with one line:

```
Co-Authored-By: Claude Haiku 5.5 <noreply@anthropic.com>
```

CI checks each non-merge commit in a pull request for a line matching `Co-Authored-By: Claude .* <noreply@anthropic.com>`. Older commits that use another model name still pass, so history is never rewritten to change the name. Merge commits are exempt because git creates them without trailers.
