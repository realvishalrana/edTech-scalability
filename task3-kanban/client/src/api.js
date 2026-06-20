import axios from 'axios';

const api = axios.create({ baseURL: 'http://localhost:5000/api' });

export const getTickets = (filters = {}) =>
  api.get('/tickets', { params: filters }).then(r => r.data);
export const createTicket = (data) => api.post('/tickets', data).then(r => r.data);
export const updateTicket = (id, data) => api.patch(`/tickets/${id}`, data).then(r => r.data);
export const deleteTicket = (id) => api.delete(`/tickets/${id}`);
export const getTicket = (id) => api.get(`/tickets/${id}`).then(r => r.data);
export const getComments = (id) => api.get(`/tickets/${id}/comments`).then(r => r.data);
export const addComment = (id, data) => api.post(`/tickets/${id}/comments`, data).then(r => r.data);
