import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getTicket, updateTicket, deleteTicket, createTicket, addComment } from '../api';

export function useTicketDetail(ticketId) {
  const qc = useQueryClient();

  const { data: ticket, isLoading } = useQuery({
    queryKey: ['ticket', ticketId],
    queryFn: () => getTicket(ticketId),
    enabled: !!ticketId,
  });

  const updateMut = useMutation({
    mutationFn: (data) => updateTicket(ticketId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ticket', ticketId] });
      qc.invalidateQueries({ queryKey: ['tickets'] });
    },
  });

  const deleteMut = useMutation({
    mutationFn: () => deleteTicket(ticketId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tickets'] }),
  });

  const addSubtaskMut = useMutation({
    mutationFn: (title) => createTicket({ title, parentId: ticketId }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ticket', ticketId] });
      qc.invalidateQueries({ queryKey: ['tickets'] });
    },
  });

  const addCommentMut = useMutation({
    mutationFn: ({ body, author }) => addComment(ticketId, { body, author: author || 'anonymous' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ticket', ticketId] }),
  });

  return { ticket, isLoading, updateMut, deleteMut, addSubtaskMut, addCommentMut };
}
