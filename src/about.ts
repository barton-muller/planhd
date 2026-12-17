// Versions shown in Settings. Web content is this bundle. The shell is the Android or Mac app around it, which reports the commit it was
// built from over its own bridge (it loads the live site and grants the page no Tauri permissions).
import { shellBuild } from './android';

export const webVersion = `v${__VERSION__} (build ${__BUILD__})`;
export const shellVersion = async (none = 'none (running in a browser)'): Promise<string> => {
  const b = await shellBuild();
  return b ? `build ${b}` : none;
};
