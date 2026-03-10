import { SlackReplyTarget, SlackTaskMessage } from '../types/slack';

export function deriveSlackReplyTarget(input: SlackTaskMessage): SlackReplyTarget {
  return {
    channelId: input.channelId,
    threadTs: input.threadTs,
    replyBroadcast: false,
  };
}
