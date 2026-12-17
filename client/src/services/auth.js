import { api, post } from '@/services/http';

export const fetchDemoUsers = () => api('/auth/demo-usuarios');
export const login = (correo, contrasena) => post('/auth/login', { correo, contrasena });
export const changePassword = (actual, nueva) => post('/auth/cambiar-contrasena', { actual, nueva });
export const forgotPassword = (correo) => post('/auth/olvide-contrasena', { correo });
export const resetPassword = (token, nueva) => post('/auth/restablecer-contrasena', { token, nueva });
export const registerFamily = (payload) => post('/familia/registro', payload);
export const fetchMe = () => api('/me');
