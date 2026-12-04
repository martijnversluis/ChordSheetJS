#!/usr/bin/env tsx
import { spawnSync } from 'child_process';

/*
 * Runs the same steps as `unibuild release`, but publishes with `npm publish`
 * instead of `yarn npm publish`, so npm's browser sign-in works for 2FA.
 */

function run(command: string, args: string[]): void {
  console.log(`$ ${command} ${args.join(' ')}`);
  const result = spawnSync(command, args, { stdio: 'inherit' });

  if (result.status !== 0) {
    throw new Error(`Command failed: ${command} ${args.join(' ')}`);
  }
}

function main(): void {
  const [version] = process.argv.slice(2);

  if (!version) {
    console.log('Usage: yarn release <major|minor|patch|version>');
    process.exit(1);
  }

  run('yarn', ['unibuild', 'build']);
  run('yarn', ['unibuild', 'lint']);
  run('yarn', ['unibuild', 'test']);
  run('yarn', ['unibuild', 'build', '--force', '--release']);
  run('yarn', ['unibuild', 'bump', version]);
  run('git', ['push']);
  run('git', ['push', '--tags']);

  // --ignore-scripts: `prepare` would rebuild lib/ without --release
  run('npm', ['publish', '--ignore-scripts']);
}

try {
  main();
} catch (error: unknown) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
