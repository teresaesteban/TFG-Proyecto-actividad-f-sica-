import { api, post } from '@/services/http';

export const fetchUsers = () => api('/usuarios');
export const createUser = (payload) => post('/usuarios', payload);
export const resetUserPassword = (idU) => post(`/usuarios/${idU}/restablecer-contrasena`);
export const deactivateUser = (idU) => post(`/usuarios/${idU}/baja`);
