import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getTickets, createTicket, updateTicket } from '../api';

export function useTickets(filters = {}) {
  const qc = useQueryClient();

  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ['tickets', filters],
    queryFn: () => getTickets(filters),
  });

  const moveTicket = useMutation({
    mutationFn: ({ id, status }) => updateTicket(id, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tickets'] }),
  });

  const createTicketMut = useMutation({
    mutationFn: (data) => createTicket(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tickets'] }),
  });

  return { tickets, isLoading, moveTicket, createTicketMut };
}
