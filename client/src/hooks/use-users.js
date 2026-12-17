import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RQ_USERS } from '@/constants/react-query';
import { createUser, deactivateUser, fetchUsers, resetUserPassword } from '@/services/users';

export const useUsers = () => useQuery({ queryKey: [RQ_USERS], queryFn: fetchUsers });

function useUsersMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn, onSuccess: () => queryClient.invalidateQueries({ queryKey: [RQ_USERS] }) });
}

export const useCreateUser = () => useUsersMutation(createUser);
export const useResetUserPassword = () => useUsersMutation(resetUserPassword);
export const useDeactivateUser = () => useUsersMutation(deactivateUser);
