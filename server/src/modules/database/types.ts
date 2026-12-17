export interface Usuario {
  IdU: number;
  IdC: number | null;
  IdPA: number | null;
  IdExterno: string | null;
  Perfil: string;
  Correo: string;
  Nombre: string | null;
  ContrasenaHash: string | null;
  FechaAlta: string;
  FechaBaja: string | null;
}

export interface Centro {
  IdC: number;
  CodigoCentro: string;
  Nombre: string;
  Descripcion: string | null;
  Localidad: string | null;
  Provincia: string | null;
  FechaAlta: string;
  FechaBaja: string | null;
}

export interface PersAutorizado {
  IdPA: number;
  IdC: number;
  NIF: string | null;
  Nombre: string;
  Apellido1: string | null;
  Apellido2: string | null;
  FechaAlta: string;
  FechaBaja: string | null;
}

export interface Grupo {
  IdGr: number;
  IdC: number;
  CursoEscolar: string;
  Curso: string;
  Etiqueta: string;
}

export interface Individuo {
  IdI: number;
  IdC: number;
  IdGr: number | null;
  FechaBaja: string | null;
}

export interface Matricula {
  IdM: number;
  IdI: number;
  IdC: number;
  IdGr: number;
  FechaAlta: string;
  FechaBaja: string | null;
}

export interface VinculoFamilia {
  IdV: number;
  IdI: number;
  IdU: number | null;
  CodigoHash: string;
  FechaAlta: string;
}

export interface Actividad {
  IdA: number;
  Clave: string;
  Nombre: string;
  Descripcion: string | null;
  Unidad: string | null;
  ValorMin: number | null;
  ValorMax: number | null;
  AlertaMin: number | null;
  AlertaMax: number | null;
  Derivada: number;
  MejorSiMayor: number;
  Nivel: 'basico' | 'avanzado';
  FechaAlta: string;
  FechaBaja: string | null;
}

export interface Registro {
  IdR: number;
  IdI: number;
  IdA: number;
  IdPA: number;
  Lectura: number;
  FechaLectura: string;
  FechaAlta: string;
  FechaMod: string | null;
  EdadAnios: number | null;
  SexoReferencia: string | null;
  FueraDeRango: number;
  IdCliente: string;
  Valida: number;
  Observacion: string | null;
}

export interface ReferenciaVersion {
  IdRef: number;
  Nombre: string;
  Fuente: string | null;
  Version: string;
  FechaCarga: string;
  Activa: number;
}

export interface ResultadoCalculo {
  Z: number | null;
  Percentil: number | null;
}

export interface AsignacionGrupo {
  IdPA: number;
  IdGr: number;
  FechaAlta: string;
}

export interface Proyecto {
  IdP: number;
  Nombre: string;
  Descripcion: string | null;
  FechaInicio: string;
  FechaFin: string | null;
  FechaAlta: string;
  FechaBaja: string | null;
}

export interface ProyectoCentro {
  IdP: number;
  IdC: number;
  FechaAlta: string;
}

export interface ProyectoInvestigador {
  IdP: number;
  IdU: number;
  Rol: string;
  FechaAlta: string;
}

export type SqlValue = string | number | bigint | null;
