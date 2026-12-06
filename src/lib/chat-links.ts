export function chatConversationId(params: Pick<URLSearchParams, 'get'>) {
  const id = params.get('conversationid');
  return id && /^[a-zA-Z0-9_-]{1,128}$/.test(id) ? id : '';
}

export function liveChatPath(id?: string) {
  return id ? `/live-chat?conversationid=${encodeURIComponent(id)}` : '/live-chat';
}
