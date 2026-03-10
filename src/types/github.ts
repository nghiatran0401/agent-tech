export interface GitHubUpdateInput {
  repoPath?: string;
  branch?: string;
  commitMessage: string;
  notifyText?: string;
  push?: boolean;
}

export interface GitHubUpdateResult {
  branch: string;
  commitSha?: string;
  pushed: boolean;
  notifyText?: string;
}
