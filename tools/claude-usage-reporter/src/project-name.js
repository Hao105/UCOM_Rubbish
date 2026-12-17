const MAX_LENGTH = 200; // TokenUsage.Project; the server rejects a longer or blank name

// Pure: the project name is the last path segment of the given root.
// The caller supplies the git repository root if there is one, otherwise the
// current working directory. Accepts both "/" and "\" separators.
export function projectName(projectRoot) {
  const segments = projectRoot.split(/[\\/]+/).filter((s) => s !== '');
  return (segments.at(-1) ?? 'unknown').slice(0, MAX_LENGTH);
}
