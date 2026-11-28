export const QUEUE_NAMES = {
  CHATWOOT_WEBHOOKS: 'chatwoot-webhooks',
  BETF4_WEBHOOKS: 'betf4-webhooks',
  WORKFLOWS: 'workflows',
  CAMPAIGNS: 'campaigns',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];
