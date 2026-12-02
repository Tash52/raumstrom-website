// Dev only: in a git worktree, node_modules is a symlink to the main checkout. Vite resolves
// module paths to their realpath, which then lies outside the worktree's workspace root and
// is answered with 403 (server.fs.allow). This helper widens the allow list by exactly that
// one directory, and only when the realpath really lies outside the project root.
import { realpathSync } from 'node:fs';
import { isAbsolute, join, relative } from 'node:path';

/** @param {string} parent @param {string} child */
function liegtIn(parent, child) {
  const rel = relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

/**
 * Returns the full `server.fs.allow` list for a worktree with symlinked node_modules,
 * or null if nothing needs to change (main checkout, no node_modules).
 * Setting `fs.allow` replaces Vite's default (searchForWorkspaceRoot, which is the project root
 * here: no workspaces), so the project root is kept explicitly. Vite still adds its client dir.
 * @param {string} projectRoot absolute path of the project root
 * @returns {string[] | null}
 */
export function worktreeFsAllow(projectRoot) {
  let echterRoot;
  let echteModule;
  try {
    echterRoot = realpathSync(projectRoot);
    echteModule = realpathSync(join(projectRoot, 'node_modules'));
  } catch {
    return null;
  }
  if (liegtIn(echterRoot, echteModule)) return null;
  return [echterRoot, echteModule];
}
