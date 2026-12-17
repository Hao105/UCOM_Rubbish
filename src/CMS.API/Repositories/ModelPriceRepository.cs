using CMS.API.Data;
using CMS.API.Models;
using Dapper;

namespace CMS.API.Repositories;

public class ModelPriceRepository(IDbConnectionFactory db) : IModelPriceRepository
{
    public async Task<IReadOnlyList<ModelPrice>> GetHistoryAsync(string model)
    {
        using var conn = db.Create();
        var rows = await conn.QueryAsync<ModelPrice>("""
            SELECT Model, EffectiveFrom, LongPrompt,
                   InputUsdPerMTok, CacheWrite5mUsdPerMTok, CacheWrite1hUsdPerMTok,
                   CacheReadUsdPerMTok, OutputUsdPerMTok
            FROM ModelPrice
            WHERE Model = @model
            ORDER BY EffectiveFrom DESC, LongPrompt
            """, new { model });
        return rows.ToList();
    }
}
