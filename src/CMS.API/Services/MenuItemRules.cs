using CMS.API.Models;

namespace CMS.API.Services;

/// <summary>
/// Menu editor rules. The menu is two levels: top-level groups (no route) hold leaves (with a route).
/// Returns the first rule violation as a message, or null when the request is valid.
/// </summary>
public static class MenuItemRules
{
    public const string ParentNotFoundMessage = "上層群組不存在。";

    public static string? Validate(MenuItemRequest request, IReadOnlyCollection<MenuItem> all)
    {
        if (string.IsNullOrWhiteSpace(request.LabelEn) || string.IsNullOrWhiteSpace(request.LabelZh))
            return "英文與繁體中文名稱為必填。";

        if (request.Route is not null && !request.Route.StartsWith('/'))
            return "路由必須以 / 開頭。";

        if (request.ParentId is null)
        {
            // Top-level items are groups: they carry no route.
            return request.Route is not null ? "頂層群組不能設定路由。" : null;
        }

        if (request.ParentId == request.Pkid)
            return "上層項目不能是自己。";

        var parent = all.FirstOrDefault(p => p.Pkid == request.ParentId);
        if (parent is null)
            return ParentNotFoundMessage;
        if (parent.ParentId is not null || parent.Route is not null)
            return "只能放在頂層群組底下。";

        if (request.Route is null)
            return "放在群組底下的項目必須設定路由。";

        if (request.Pkid != 0 && all.Any(c => c.ParentId == request.Pkid))
            return "有子項目的群組不能移到其他群組底下。";

        return null;
    }
}
