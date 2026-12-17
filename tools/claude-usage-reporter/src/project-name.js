// Pure: the project name is the last path segment of the given root.
// The caller supplies the git repository root if there is one, otherwise the
// current working directory. Accepts both "/" and "\" separators.
export function projectName(projectRoot) {
  const segments = projectRoot.split(/[\\/]+/).filter((s) => s !== '');
  return segments[segments.length - 1] ?? '';
}
