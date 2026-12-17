# Claude Code transcript format (as read by the usage reporter)

The usage reporter (`tools/claude-usage-reporter`) reads token counts from Claude Code's transcript files. The field names are kept in `tools/claude-usage-reporter/src/transcript-format.js`, and the field names here were checked against real transcripts in December 2026. If a Claude Code release changes the format, update that file and this one.

## Where the files are

- Main file: `~/.claude/projects/<project>/<session>.jsonl`. The hook receives its path as `transcript_path`.
- Subagent files: `~/.claude/projects/<project>/<session>/subagents/**/*.jsonl`. Some runs write into nested folders, so the reporter reads them recursively. Subagent messages are not in the main file.

A session that never wrote a transcript has no files, and the reporter sends nothing for it.

## Fields the reporter reads

Each line is a JSON object. Lines without `message.usage` are ignored.

| Path | Meaning |
|---|---|
| `timestamp` | UTC instant (ISO 8601). The usage date is the date in Taipei (UTC+8). |
| `message.id` | Id of the API message. Every line written for one message repeats it. |
| `message.model` | Model id. The model `<synthetic>` is skipped, because Claude Code writes those messages itself without calling a model. |
| `message.usage.input_tokens` | Uncached input tokens. |
| `message.usage.cache_creation_input_tokens` | Cache writes, both durations together. Used only when there is no `cache_creation` split. |
| `message.usage.cache_creation.ephemeral_5m_input_tokens` | 5-minute cache writes. |
| `message.usage.cache_creation.ephemeral_1h_input_tokens` | 1-hour cache writes. |
| `message.usage.cache_read_input_tokens` | Cache reads. |
| `message.usage.output_tokens` | Output tokens. |
| `message.usage.iterations` | One entry per model call. Entries with `type: "message"` are the message's own model. |

## Rules that follow from the format

- **Count each message once.** One message is written as several lines (one per content block), and each line repeats the same usage. The reporter keeps the last line for each `message.id`, across the main file and the subagent files. A line with no id counts on its own.
- **Cache writes may be split.** When `cache_creation` is present, the 5-minute and 1-hour counts come from it. Without it, `cache_creation_input_tokens` is treated as 5-minute writes, the API default.
- **Counters may be zero.** Some Claude Code versions wrote all four counters as zero, while `iterations` kept the real figures. When all four counters are zero or missing, the reporter adds up the `message` entries of `iterations` instead. A message that really used nothing has no such entries, so nothing is added.

## Sample (invented values)

Two lines for one message, which count once, and one `<synthetic>` line, which is skipped. The real lines carry more fields (content, request ids and so on), which the reporter ignores.

```jsonl
{"timestamp":"2026-12-01T01:00:00.000Z","message":{"id":"msg_example_1","model":"example-model-1","usage":{"input_tokens":10,"cache_creation_input_tokens":300,"cache_creation":{"ephemeral_5m_input_tokens":200,"ephemeral_1h_input_tokens":100},"cache_read_input_tokens":1000,"output_tokens":50}}}
{"timestamp":"2026-12-01T01:00:01.000Z","message":{"id":"msg_example_1","model":"example-model-1","usage":{"input_tokens":10,"cache_creation_input_tokens":300,"cache_creation":{"ephemeral_5m_input_tokens":200,"ephemeral_1h_input_tokens":100},"cache_read_input_tokens":1000,"output_tokens":50}}}
{"timestamp":"2026-12-01T01:00:05.000Z","message":{"id":"msg_example_2","model":"<synthetic>","usage":{"input_tokens":0,"cache_creation_input_tokens":0,"cache_read_input_tokens":0,"output_tokens":0}}}
```

Read together, these lines give one counted message on 2026-12-01 (Taipei date), with 10 input, 200 5-minute and 100 1-hour cache-write, 1000 cache-read and 50 output tokens.
