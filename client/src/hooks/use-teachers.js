import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RQ_TEACHERS } from '@/constants/react-query';
import { assignTeacherGroups, createTeacher, deactivateTeacher, fetchTeachers, resetTeacherPassword } from '@/services/teachers';

export const useTeachers = () => useQuery({ queryKey: [RQ_TEACHERS], queryFn: fetchTeachers });

export function useCreateTeacher() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: createTeacher, onSuccess: () => queryClient.invalidateQueries({ queryKey: [RQ_TEACHERS] }) });
}

export function useDeactivateTeacher() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ idPA, traspasarA }) => deactivateTeacher(idPA, traspasarA),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [RQ_TEACHERS] }),
  });
}

export function useAssignTeacherGroups() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ idPA, grupos }) => assignTeacherGroups(idPA, grupos),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [RQ_TEACHERS] }),
  });
}

export const useResetTeacherPassword = () => useMutation({ mutationFn: resetTeacherPassword });
