using CMS.API.Models;

namespace CMS.API.Services;

/// <summary>Only leaves (items with a route) can be granted; a group is visible only through its children.</summary>
public static class MenuAuthorizationRules
{
    /// <summary>Returns the first problem as a message, or null when every id is an existing leaf.</summary>
    public static string? Validate(IReadOnlyCollection<int> menuItemIds, IReadOnlyCollection<MenuItem> all)
    {
        var byId = all.ToDictionary(i => i.Pkid);
        foreach (var id in menuItemIds.Distinct())
        {
            if (!byId.TryGetValue(id, out var item)) return $"選單項目 {id} 不存在。";
            if (item.Route is null) return $"「{item.LabelZh}」是群組，只能授權有路由的項目。";
        }
        return null;
    }
}
