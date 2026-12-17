import { useQuery } from '@tanstack/react-query';
import { RQ_DEMO_USERS } from '@/constants/react-query';
import { fetchDemoUsers } from '@/services/auth';

// En producción sin modo demo la API responde 404: no se reintenta y la pantalla muestra solo el formulario.
export const useDemoUsers = () =>
  useQuery({ queryKey: [RQ_DEMO_USERS], queryFn: fetchDemoUsers, retry: false, staleTime: Number.POSITIVE_INFINITY });
