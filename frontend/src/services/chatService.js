import api from "./api";

export async function sendChatMessage(message, conversationId = null) {
  const { data } = await api.post("/api/chat", {
    message,
    conversation_id: conversationId,
  });
  return data;
}

export async function fetchConversations() {
  const { data } = await api.get("/api/chat/history");
  return data;
}

export async function fetchConversation(conversationId) {
  const { data } = await api.get(`/api/chat/history/${conversationId}`);
  return data;
}