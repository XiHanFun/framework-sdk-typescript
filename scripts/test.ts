/**
 * 测试运行器：本机一次只跑一个测试文件，不提供全量入口
 *
 * @remarks
 * 用法（`pnpm test` 即 `node scripts/test.ts`）：
 * - `pnpm test primitives` 跑 `test/primitives.test.ts`；
 * - `pnpm test plugin -- --test-name-pattern=取消` 名字之后的参数原样交给 `node --test`；
 * - `pnpm test --list` 列出能跑的名字；
 * - `pnpm test --all` 跑全部，只有在 GitHub Actions 里才收。
 *
 * 不写名字、写了几个名字都直接拒绝，一个测试进程也不起。
 * 同时开几个 `pnpm test`，或直接 `node --test` 跑整个 `test/`，与全量是同一回事，不要这样绕开。
 */

import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** 仓库根 */
const root = fileURLToPath(new URL('..', import.meta.url));

/** 测试文件名去掉它就是命令里写的名字 */
const suffix = '.test.ts';

/** 能跑的名字，按字母排序 */
const names = readdirSync(new URL('../test', import.meta.url))
  .filter((file) => file.endsWith(suffix))
  .map((file) => file.slice(0, -suffix.length))
  .sort();

/** 说明为什么不跑、该怎么写，以退出码 2 结束 */
function refuse(reason: string): never {
  console.error(`[test] ✗ ${reason}`);
  console.error('  测试必须分开跑，一次一个：pnpm test <名>，跑完一个再跑下一个');
  console.error(`  可选的名字：${names.join(' ')}`);
  process.exit(2);
}

/** 用 Node 内置的测试运行器跑给定的文件或模式，返回退出码；测试经导出条件 `xihan-source` 直接加载源码 */
function run(pattern: string, options: readonly string[]): number {
  const args = ['--conditions=xihan-source', '--test', ...options, pattern];
  return spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit' }).status ?? 1;
}

const args = process.argv.slice(2).filter((arg) => arg !== '--');
const options = args.filter((arg) => arg.startsWith('-') && arg !== '--all' && arg !== '--list');
const named = args.filter((arg) => !arg.startsWith('-'));

if (args.includes('--list')) {
  console.log(names.join('\n'));
  process.exit(0);
}

if (args.includes('--all')) {
  // 认 GITHUB_ACTIONS 而不是 CI：本机为了关掉交互也常设 CI=true，不能因此放开全量
  if (process.env.GITHUB_ACTIONS !== 'true') {
    refuse('全量测试已禁用，--all 只有 CI 能用');
  }
  process.exit(run(`test/*${suffix}`, options));
}

const [name, ...others] = named;
if (name === undefined) {
  refuse('没写跑哪个测试文件，全量测试已禁用');
}
if (others.length > 0) {
  refuse(`一次只能跑一个，收到 ${named.length} 个：${named.join(' ')}`);
}
if (!names.includes(name)) {
  refuse(`没有这个测试文件：test/${name}${suffix}`);
}
console.log(`[test] 只跑 test/${name}${suffix}`);
process.exit(run(`test/${name}${suffix}`, options));
