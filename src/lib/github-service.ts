import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { GitHubUpdateInput, GitHubUpdateResult } from '../types/github';

const execFileAsync = promisify(execFile);

function repoPath(input?: string) {
  return input || process.cwd();
}

async function git(args: string[], cwd: string) {
  const { stdout } = await execFileAsync('git', args, { cwd, env: process.env });
  return stdout.trim();
}

export async function runGitHubUpdate(input: GitHubUpdateInput): Promise<GitHubUpdateResult> {
  const cwd = repoPath(input.repoPath);
  const branch = input.branch || await git(['rev-parse', '--abbrev-ref', 'HEAD'], cwd);

  await git(['add', '-A'], cwd);
  try {
    await git(['commit', '-m', input.commitMessage], cwd);
  } catch {}

  const commitSha = await git(['rev-parse', 'HEAD'], cwd);

  let pushed = false;
  if (input.push) {
    await git(['push', 'origin', branch], cwd);
    pushed = true;
  }

  return {
    branch,
    commitSha,
    pushed,
    notifyText: input.notifyText,
  };
}
