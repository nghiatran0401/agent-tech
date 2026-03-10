export interface SlackTaskMessage {
  text: string;
  userId?: string;
  channelId?: string;
  threadTs?: string;
  botName?: 'alice' | 'bob';
}

export interface SlackReplyTarget {
  channelId?: string;
  threadTs?: string;
  replyBroadcast?: boolean;
}

export interface SlackTaskResponse {
  reply: string;
  taskId?: string;
  taskRef?: string;
  status?: string;
  assignedAgent?: string;
  created: boolean;
  replyTarget?: SlackReplyTarget;
  planning?: {
    projectMode?: string;
    scheduled?: boolean;
  };
}

export interface SlackMessagePostResult {
  ok?: boolean;
  error?: string;
  ts?: string;
  channel?: string;
}
