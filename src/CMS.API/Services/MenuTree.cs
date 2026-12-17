using CMS.API.Models;

namespace CMS.API.Services;

/// <summary>
/// Builds the sidebar tree for one user. A leaf is visible when one of the user's roles is granted it;
/// its ancestors are included so the group shows. A leaf under an inactive parent is hidden.
/// Groups with no visible child never appear, because groups enter the tree only as ancestors.
/// </summary>
public static class MenuTree
{
    public static List<MenuNode> Build(IEnumerable<MenuItem> activeItems, IReadOnlySet<int> granted)
    {
        var byId = activeItems.ToDictionary(i => i.Pkid);
        var visible = new HashSet<int>();

        foreach (var leaf in byId.Values.Where(i => i.Route is not null && granted.Contains(i.Pkid)))
        {
            var chain = new List<int> { leaf.Pkid };
            var current = leaf;
            var reachable = true;
            while (current.ParentId is int parentId)
            {
                // A missing parent (inactive) or a cycle in ParentId makes the leaf unreachable.
                if (!byId.TryGetValue(parentId, out var parent) || chain.Contains(parentId))
                {
                    reachable = false;
                    break;
                }
                chain.Add(parentId);
                current = parent;
            }
            if (reachable) visible.UnionWith(chain);
        }

        var visibleItems = byId.Values.Where(i => visible.Contains(i.Pkid)).ToList();
        var childrenOf = visibleItems
            .Where(i => i.ParentId is int)
            .GroupBy(i => i.ParentId!.Value)
            .ToDictionary(g => g.Key, g => g.OrderBy(i => i.SortOrder).ThenBy(i => i.Pkid).ToList());

        return visibleItems
            .Where(i => i.ParentId is null)
            .OrderBy(i => i.SortOrder).ThenBy(i => i.Pkid)
            .Select(i => ToNode(i, childrenOf))
            .ToList();
    }

    private static MenuNode ToNode(MenuItem item, Dictionary<int, List<MenuItem>> childrenOf) => new()
    {
        Pkid = item.Pkid,
        LabelEn = item.LabelEn,
        LabelZh = item.LabelZh,
        Route = item.Route,
        Icon = item.Icon,
        Children = childrenOf.TryGetValue(item.Pkid, out var kids)
            ? kids.Select(k => ToNode(k, childrenOf)).ToList()
            : [],
    };
}
