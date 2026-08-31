export const vetPk = (vetId) => `VET#${vetId}`;
export const vetSk = (vetId) => `VET#${vetId}`;
export const userSk = (usuarioId) => `USER#${usuarioId}`;
export const duenioSk = (duenioId) => `DUENIO#${duenioId}`;
export const pacienteSk = (pacienteId) => `PACIENTE#${pacienteId}`;
// Nota: la fecha queda como atributo propio (no en la SK) porque casi todos los accesos
// son "traer una historia puntual por pacienteId+historiaId" (sin conocer su fecha de antemano);
// el listado ordenado por fecha se resuelve ordenando en memoria el resultado del Query (dataset
// acotado por paciente, igual criterio que la busqueda por substring).
export const historiaSk = (pacienteId, historiaId) => `PACIENTE#${pacienteId}#HISTORIA#${historiaId}`;
export const historiaSkPrefix = (pacienteId) => `PACIENTE#${pacienteId}#HISTORIA#`;
export const historiaItemSk = (historiaId, itemId) => `HISTORIA#${historiaId}#ITEM#${itemId}`;
export const historiaItemSkPrefix = (historiaId) => `HISTORIA#${historiaId}#ITEM#`;
export const alertaSk = (pacienteId, alertaId) => `PACIENTE#${pacienteId}#ALERTA#${alertaId}`;
export const alertaSkPrefix = (pacienteId) => `PACIENTE#${pacienteId}#ALERTA#`;
export const catalogoSk = (tipo, itemId) => `CATALOGO#${tipo}#${itemId}`;
export const catalogoSkPrefix = (tipo) => (tipo ? `CATALOGO#${tipo}#` : `CATALOGO#`);
export const recordatorioSk = (pacienteId, itemId) => `PACIENTE#${pacienteId}#RECORDATORIO#${itemId}`;
export const recordatorioSkPrefix = (pacienteId) => `PACIENTE#${pacienteId}#RECORDATORIO#`;
export const adjuntoSk = (adjuntoId) => `ADJUNTO#${adjuntoId}`;

export const tokenPk = (tokenHash) => `TOKEN#${tokenHash}`;
export const tokenSk = (tokenHash) => `TOKEN#${tokenHash}`;
export const vetEmailPk = (email) => `VETEMAIL#${email.toLowerCase()}`;
export const userEmailPk = (email) => `USEREMAIL#${email.toLowerCase()}`;

export const idGsiPk = (id) => `ID#${id}`;
export const emailGsiPk = (email) => `EMAIL#${email.toLowerCase()}`;
export const historiaGsiPk = (historiaId) => `HISTORIA#${historiaId}`;
export const pacienteAnalisisGsiPk = (pacienteId) => `PACIENTE#${pacienteId}#ANALISIS`;
export const pacienteItemGsiPk = (pacienteId, itemId) => `PACIENTE#${pacienteId}#ITEM#${itemId}`;
export const fechaGsiSk = (fecha, historiaId) => `FECHA#${fecha}#${historiaId}`;
export const vetDuenioGsiPk = (vetId, duenioId) => `VET#${vetId}#DUENIO#${duenioId}`;
