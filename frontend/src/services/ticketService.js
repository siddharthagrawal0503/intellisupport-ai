import api from "./api";

export async function fetchTickets() {
  const { data } = await api.get("/api/tickets");
  return data;
}

export async function updateTicketStatus(ticketId, status) {
  const { data } = await api.patch(`/api/tickets/${ticketId}`, { status });
  return data;
}